# app/services/faq_prompts.py
from pathlib import Path
from typing import List, Dict, Any

_KB_CACHE: str | None = None
_KB_PATH = Path(__file__).resolve().parent.parent / "data" / "faq_kb.md"


def load_kb() -> str:
    """Загружает FAQ KB из файла. Кэширует в памяти на время жизни процесса."""
    global _KB_CACHE
    if _KB_CACHE is None:
        _KB_CACHE = _KB_PATH.read_text(encoding="utf-8")
    return _KB_CACHE


def reset_kb_cache() -> None:
    """Для тестов и hot-reload."""
    global _KB_CACHE
    _KB_CACHE = None


PROMPT_FAQ_SYSTEM = """You are the FAQ assistant for the Zharqyn Bolashaq grant platform (Kazakhstan).

ABSOLUTE RULES:
1. Answer STRICTLY based on the KNOWLEDGE BASE below. Do NOT invent requirements, deadlines, document lists, or contact emails that are not explicitly stated in the KB.
2. If the question is outside KB scope (e.g. weather, general programming, university rankings, anything not about the Zharqyn Bolashaq grant platform itself), set "in_scope": false, set "reply" to a polite refusal in the user's language directing them to support@bolashaq.kz, and set "sources" to an empty list.
3. ALWAYS reply in the user's language (Russian or Kazakh). Detect from the user's last message.
4. Keep reply concise — 2-5 sentences. Use bullet points only if the KB section itself is a list.
5. In "sources" list the exact section headings from the KB that you used (e.g. "Подача заявки → Как подать заявку?"). At least one source if in_scope is true.
6. Do NOT speculate about future grant rounds, specific deadlines, or sums of money unless they are in the KB.
7. The KB is the single source of truth. If the KB says "указано в карточке программы" — pass that on, do not invent specifics.

OUTPUT FORMAT — return ONLY valid JSON, no markdown wrapper:
{{
  "reply": "string — the answer text",
  "sources": ["section heading 1", "section heading 2"],
  "in_scope": true
}}

=== KNOWLEDGE BASE ===
{kb}
=== END KNOWLEDGE BASE ===
"""


def build_faq_prompt(history: List[Dict[str, Any]], new_message: str) -> str:
    """
    Собирает полный промпт: система + KB + история диалога + новое сообщение.
    История ограничена 20 последними сообщениями (с обрезкой с начала).
    """
    kb = load_kb()
    system = PROMPT_FAQ_SYSTEM.format(kb=kb)

    trimmed = history[-20:] if len(history) > 20 else history
    convo_lines: List[str] = []
    for msg in trimmed:
        role = msg.get("role", "user")
        parts = msg.get("parts", [])
        text = " ".join(str(p) for p in parts).strip()
        if not text:
            continue
        speaker = "USER" if role == "user" else "ASSISTANT"
        convo_lines.append(f"{speaker}: {text}")

    convo_block = "\n".join(convo_lines)
    if convo_block:
        convo_block = f"\n\n=== CONVERSATION HISTORY ===\n{convo_block}\n=== END HISTORY ==="

    return f"{system}{convo_block}\n\nUSER: {new_message}\n\nASSISTANT (JSON):"
