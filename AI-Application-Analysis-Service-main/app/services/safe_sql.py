"""
Safe-SQL песочница: LLM пишет произвольный SELECT, мы его парсим и
выполняем только при выполнении всех условий:

  1. ровно один statement
  2. это SELECT (или WITH ... SELECT) — никаких INSERT/UPDATE/DELETE/DDL
  3. в FROM/JOIN только whitelist таблиц (по умолчанию — applications_safe)
  4. нет подозрительных идентификаторов: pg_*, information_schema, COPY, и т.п.
  5. есть LIMIT (если LLM забыла — добавляем сами, не больше HARD_MAX)

Выполнение оборачивается в read-only транзакцию с statement_timeout, чтобы
тяжёлый агрегат не положил БД.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from typing import Any, Iterable

import sqlglot
from sqlglot import expressions as exp
from sqlglot.errors import ParseError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

logger = logging.getLogger(__name__)


DEFAULT_LIMIT = 25
HARD_MAX_LIMIT = 100
STATEMENT_TIMEOUT_MS = 3000

ALLOWED_TABLES = frozenset({"applications_safe"})

# Имена, при появлении которых сразу режем запрос — даже если sqlglot их
# распарсил как «функцию» или «идентификатор».
FORBIDDEN_TOKEN_RE = re.compile(
    r"\b(pg_[a-z_]+|information_schema|pg_catalog|pg_read_file|"
    r"pg_ls_dir|copy|lo_import|lo_export|dblink|do\s|grant\s|revoke\s|"
    r"truncate\s|vacuum\s|analyze\s|set\s+role|set\s+session|reset\s+role)\b",
    re.IGNORECASE,
)


class UnsafeSqlError(ValueError):
    """SQL не прошёл валидацию — LLM можно показать причину и попросить переписать."""


@dataclass
class ValidatedSql:
    sql: str               # финальный SQL после нормализации (LIMIT добавлен при нужде)
    limit: int


def _strip_code_fence(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.lower().startswith("sql"):
            cleaned = cleaned[3:]
        cleaned = cleaned.strip()
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].rstrip()
    return cleaned


def _table_names(tree: exp.Expression) -> Iterable[str]:
    for table in tree.find_all(exp.Table):
        name = table.name
        if name:
            yield name.lower()


def _cte_names(tree: exp.Expression) -> set[str]:
    """Алиасы CTE — это не реальные таблицы, нельзя проверять их через whitelist."""
    names: set[str] = set()
    for cte in tree.find_all(exp.CTE):
        alias = cte.alias_or_name
        if alias:
            names.add(alias.lower())
    return names


def validate_sql(raw_sql: str, allowed_tables: Iterable[str] = ALLOWED_TABLES) -> ValidatedSql:
    """Парсит SQL, проверяет безопасность, при необходимости проставляет LIMIT."""
    sql = _strip_code_fence(raw_sql)
    if not sql:
        raise UnsafeSqlError("пустой SQL")

    if FORBIDDEN_TOKEN_RE.search(sql):
        raise UnsafeSqlError("SQL содержит запрещённые токены (pg_*, information_schema, COPY и т.п.)")

    try:
        statements = sqlglot.parse(sql, read="postgres")
    except ParseError as e:
        raise UnsafeSqlError(f"не удалось распарсить SQL: {e}") from e

    statements = [s for s in statements if s is not None]
    if len(statements) != 1:
        raise UnsafeSqlError("ожидался ровно один SQL-statement")

    tree = statements[0]

    # Обёртка WITH ... SELECT тоже допустима, но «корневой» узел должен быть SELECT.
    root = tree.this if isinstance(tree, exp.With) else tree
    if not isinstance(root, exp.Select):
        raise UnsafeSqlError(f"разрешён только SELECT, получен: {type(root).__name__}")

    # Никаких write-операций даже внутри CTE.
    write_kinds = (exp.Insert, exp.Update, exp.Delete, exp.Merge, exp.Command, exp.Create, exp.Drop, exp.Alter)
    if any(tree.find_all(*write_kinds)):
        raise UnsafeSqlError("в запросе найдены write-операции (INSERT/UPDATE/DELETE/CREATE/...)")

    allowed = {t.lower() for t in allowed_tables}
    cte_names = _cte_names(tree)
    used_tables = set(_table_names(tree)) - cte_names
    bad = used_tables - allowed
    if bad:
        raise UnsafeSqlError(
            f"таблицы вне whitelist: {sorted(bad)}. Разрешены только: {sorted(allowed)}"
        )

    # LIMIT: либо берём существующий и обрезаем, либо ставим свой.
    existing_limit = root.args.get("limit")
    final_limit = DEFAULT_LIMIT
    if existing_limit is not None:
        try:
            requested = int(existing_limit.expression.name)  # type: ignore[attr-defined]
            final_limit = max(1, min(requested, HARD_MAX_LIMIT))
        except (AttributeError, ValueError):
            final_limit = DEFAULT_LIMIT
        root.set("limit", exp.Limit(expression=exp.Literal.number(final_limit)))
    else:
        root.set("limit", exp.Limit(expression=exp.Literal.number(final_limit)))

    rendered = tree.sql(dialect="postgres")
    return ValidatedSql(sql=rendered, limit=final_limit)


async def execute_safe_sql(engine: AsyncEngine, validated: ValidatedSql) -> list[dict[str, Any]]:
    """
    Выполняет валидированный SELECT на ОТДЕЛЬНОМ соединении из engine —
    чтобы read-only флаг и statement_timeout не зацепили транзакцию,
    в которой ChatService потом пишет историю и audit-лог.
    """
    try:
        # engine.begin() явно начинает транзакцию — SET LOCAL без транзакции игнорируется.
        async with engine.begin() as conn:
            await conn.execute(text(f"SET LOCAL statement_timeout = {STATEMENT_TIMEOUT_MS}"))
            await conn.execute(text("SET LOCAL transaction_read_only = TRUE"))
            result = await conn.execute(text(validated.sql))
            rows = [dict(row) for row in result.mappings().all()]
            return rows
    except SQLAlchemyError as e:
        logger.warning(f"safe_sql execution failed: {e}")
        raise


__all__ = [
    "DEFAULT_LIMIT",
    "HARD_MAX_LIMIT",
    "ALLOWED_TABLES",
    "UnsafeSqlError",
    "ValidatedSql",
    "validate_sql",
    "execute_safe_sql",
]
