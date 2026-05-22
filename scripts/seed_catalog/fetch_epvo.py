"""
Fetch Kazakhstan universities + bachelor (6B*) programs from EPVO public API
(epvo.kz) and emit two CSVs ready for Liquibase loadData.

Source endpoints (no auth, no CSRF for GET):
  - /api/epvo-app/external/dic/university/list/opened
  - /api/epvo-app/external/s/ohpe-passport/general-info/public/{id}
  - /api/epvo-app/external/s/ohpe-passport/edu-process/public/{id}

Output:
  data/universities.csv   id,name_ru,name_kz,name_en,city,region,epvo_id
  data/programs.csv       id,university_id,program_code,program_name_ru,
                          program_name_kz,program_name_en,degree,duration,
                          languages,accredited,ent_profile

UUIDs are derived deterministically (uuid5 from EPVO id / code), so re-running
the script is idempotent.
"""

from __future__ import annotations

import csv
import json
import re
import socket
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed, wait, FIRST_COMPLETED
from pathlib import Path
from urllib import error, request

# Belt-and-suspenders: urlopen's timeout argument is not always honoured on the
# read side for slow responses. Setting a default socket timeout closes that
# loophole so a single bad connection can't wedge the whole run.
socket.setdefaulttimeout(20)

BASE = "https://epvo.kz/api/epvo-app/external"
OUT_DIR = Path(__file__).parent / "data"
CACHE_DIR = Path(__file__).parent / ".cache"
OUT_DIR.mkdir(exist_ok=True)
CACHE_DIR.mkdir(exist_ok=True)

# Stable namespace so UUIDs persist across reruns.
NS = uuid.UUID("00000000-0000-0000-0000-000000000001")

# --------------------------------------------------------------------------- #
# Mappings
# --------------------------------------------------------------------------- #

# Map EPVO academicDegree.ru -> our short label.
DEGREE_MAP = {
    "Бакалавр": "Бакалавр",
    "Bachelor": "Бакалавр",
}

# Default duration by program code prefix.
def default_duration(code: str) -> str:
    if code.startswith("6B"):
        # Medical bachelor (Лечебное дело) etc — 5 years; cheap heuristic:
        if code.startswith("6B101"):
            return "5 лет"
        return "4 года"
    return "4 года"

# ENT profile mapping by 5-char code prefix (6BNNN), falling back to 4-char.
# Built from НЦТ «Перечень профильных предметов ЕНТ» (2024 edition).
ENT_BY_5 = {
    "6B011": "Творческий экзамен",        # Педагогика и психология
    "6B012": "Творческий экзамен",        # Дошкольное обучение
    "6B013": "Творческий экзамен",        # Подготовка учителей без специализации
    "6B014": "Творческий экзамен",        # Подготовка учителей с предметной спец-цией
    "6B015": "Биология-Химия",            # Учителя естественнонаучных предметов
    "6B016": "Физика-Математика",         # Учителя матем/физ/информ
    "6B017": "Иностранный язык-Всемирная история",  # Учителя языков и литературы
    "6B018": "Всемирная история-География",          # Учителя социальных предметов
    "6B019": "Творческий экзамен",        # Спец. педагогика

    "6B021": "Творческий экзамен",        # Искусство (изобр., музыка)
    "6B022": "Творческий экзамен",        # Гуманитарные (история, философия)
    "6B023": "Иностранный язык-Всемирная история",   # Языки

    "6B031": "Всемирная история-География",          # Соц. науки
    "6B032": "Творческий экзамен",        # Журналистика

    "6B041": "Математика-География",      # Бизнес и управление
    "6B042": "Всемирная история-Основы права",        # Право

    "6B051": "Биология-Химия",            # Биологические и смежные науки
    "6B052": "География-Биология",        # Окружающая среда
    "6B053": "Физика-Математика",         # Физические науки
    "6B054": "Математика-Физика",         # Математика и статистика

    "6B061": "Физика-Информатика",        # ИКТ
    "6B062": "Физика-Информатика",        # Телекоммуникации

    "6B071": "Физика-Математика",         # Инженерия и инженерное дело
    "6B072": "Химия-Биология",            # Производственные и обрабатывающие
    "6B073": "Физика-Математика",         # Архитектура и строительство
    "6B074": "Физика-Математика",         # Градостроительство
    "6B075": "Физика-Математика",         # Стандартизация, сертификация
    "6B076": "Физика-Математика",         # Военное дело и оборона

    "6B081": "Биология-Химия",            # Сельское хозяйство и растениеводство
    "6B082": "Биология-Химия",            # Животноводство
    "6B083": "География-Биология",        # Лесное хозяйство
    "6B084": "Биология-Химия",            # Рыбное хозяйство
    "6B085": "Биология-Химия",            # Землеустройство
    "6B086": "Биология-Химия",            # Водные ресурсы и водопользование
    "6B087": "Биология-Химия",            # Ветеринария

    "6B091": "География-Иностранный язык",  # Сфера обслуживания (туризм/гостинич.)
    "6B092": "География-Иностранный язык",  # Социальное обеспечение

    "6B101": "Биология-Химия",            # Здравоохранение (лечебное дело и т.д.)
    "6B102": "Биология-Химия",            # Гигиена и фарм
    "6B103": "География-Иностранный язык",  # Безопасность жизнедеятельности
    "6B104": "Математика-География",      # Транспортные услуги

    "6B111": "География-Иностранный язык",  # Услуги (бытовые, гостинич.)
    "6B112": "Математика-География",      # Гигиена труда и охрана здоровья

    "6B121": "Физика-Математика",         # Транспортные средства

    # Service/maritime occasionally seen
    "6B113": "География-Иностранный язык",
}
ENT_BY_4 = {
    "6B01": "Творческий экзамен",
    "6B02": "Творческий экзамен",
    "6B03": "Всемирная история-География",
    "6B04": "Математика-География",
    "6B05": "Биология-Химия",
    "6B06": "Физика-Информатика",
    "6B07": "Физика-Математика",
    "6B08": "Биология-Химия",
    "6B09": "География-Иностранный язык",
    "6B10": "Биология-Химия",
    "6B11": "География-Иностранный язык",
    "6B12": "Физика-Математика",
}

def ent_profile_for(code: str) -> str | None:
    if not code or not code.startswith("6B"):
        return None
    return ENT_BY_5.get(code[:5]) or ENT_BY_4.get(code[:4])

# --------------------------------------------------------------------------- #
# Region/city extraction from addressRu
# --------------------------------------------------------------------------- #

# Cities of republican significance — for them region == city.
CITY_REPUBLIC = {"Астана", "Алматы", "Шымкент"}
# Historical / alt names that resolve to a city of republican significance.
CITY_ALIAS = {
    "нур-султан":  "Астана",
    "нұр-сұлтан":  "Астана",
    "астана":      "Астана",
    "алматы":      "Алматы",
    "алма-ата":    "Алматы",
    "шымкент":     "Шымкент",
    "чимкент":     "Шымкент",
}

REGION_NORMALIZE = {
    "акмолинская": "Акмолинская область",
    "актюбинская": "Актюбинская область",
    "алматинская": "Алматинская область",
    "атырауская": "Атырауская область",
    "восточно-казахстанская": "Восточно-Казахстанская область",
    "жамбылская": "Жамбылская область",
    "жетысуская": "Жетысуская область",
    "жетісу": "Жетысуская область",
    "западно-казахстанская": "Западно-Казахстанская область",
    "карагандинская": "Карагандинская область",
    "костанайская": "Костанайская область",
    "кызылординская": "Кызылординская область",
    "мангистауская": "Мангистауская область",
    "павлодарская": "Павлодарская область",
    "северо-казахстанская": "Северо-Казахстанская область",
    "туркестанская": "Туркестанская область",
    "улытауская": "Улытауская область",
    "ұлытау": "Улытауская область",
    "абай": "Абайская область",
    "абайская": "Абайская область",
}


def parse_address(address_ru: str | None) -> tuple[str | None, str | None]:
    """Returns (city, region). Handles addresses like:
       'область Абай город Семей улица ...'
       'город Алматы улица ...'
       'Карагандинская область г.Караганда ...'
       'Г.НУР-СУЛТАН РАЙОН АЛМАТЫ улица ...'
    """
    if not address_ru:
        return None, None
    s = address_ru.strip()

    # City of republican significance (incl. historical names).
    for alias, canon in CITY_ALIAS.items():
        if re.search(rf"\b{re.escape(alias)}\b", s, re.I):
            return canon, canon

    # region by trigger word "область"
    region = None
    m = re.search(r"([А-ЯЁІӘҒҚҢӨҰҮҺ][а-яёіәғқңөұүһ\-]+(?:\-[А-ЯЁ][а-яё\-]+)?)\s+область", s, re.I)
    if m:
        key = m.group(1).lower()
        region = REGION_NORMALIZE.get(key, m.group(1).capitalize() + " область")
    else:
        m = re.search(r"область\s+([А-ЯЁІӘҒҚҢӨҰҮҺа-яёіәғқңөұүһ\-]+)", s, re.I)
        if m:
            key = m.group(1).lower()
            region = REGION_NORMALIZE.get(key, m.group(1).capitalize() + " область")

    # city
    city = None
    m = re.search(r"(?:город|г\.)\s*([А-ЯЁІӘҒҚҢӨҰҮҺ][а-яёіәғқңөұүһ\-]+)", s, re.I)
    if m:
        city = m.group(1).strip()
    if not city:
        # "г.Караганда" without space
        m = re.search(r"\bг\.([А-ЯЁ][а-яё\-]+)", s)
        if m:
            city = m.group(1)

    return city, region


# Manual fallback when EPVO has no address record (small specialized institutes,
# new branches). Keyed by EPVO id.
MANUAL_LOCATION: dict[int, tuple[str, str]] = {
    1195: ("Астана",     "Астана"),                          # Astana Tech University
    1156: ("Байконур",   "Кызылординская область"),          # "Восход" МАИ
    1191: ("Алматы",     "Алматы"),                          # New York Film Academy KZ
    1185: ("Алматы",     "Алматы"),                          # CityUHK
    1183: ("Алматы",     "Алматы"),                          # Казахская академия питания
     158: ("Кокшетау",   "Акмолинская область"),             # Кокшетауский ун-т Мырзахметова
    1193: ("Астана",     "Астана"),                          # Международный центр травматологии и ортопедии
      48: ("Алматы",     "Алматы"),                          # Международный транспортно-гуманитарный
    1194: ("Алматы",     "Алматы"),                          # Нац. исследовательский ун-т ИИ
    1139: ("Алматы",     "Алматы"),                          # Нац. центр фтизиопульмонологии
    1100: ("Астана",     "Астана"),                          # Нац. центр нейрохирургии
     133: ("Шымкент",    "Шымкент"),                         # Университет МИРАС
    1179: ("Алматы",     "Алматы"),                          # СЗПУ филиал
    1192: ("Астана",     "Астана"),                          # Gazi Üniversitesi филиал
}


# --------------------------------------------------------------------------- #
# Language normalisation
# --------------------------------------------------------------------------- #

LANG_TOKENS = {
    "казахск": "KZ",
    "русск":   "RU",
    "англий":  "EN",
    "kazakh":  "KZ",
    "russian": "RU",
    "english": "EN",
    "ағылшын": "EN",
    "қазақ":   "KZ",
    "орыс":    "RU",
}

def parse_languages(raw_ru: str | None) -> list[str]:
    if not raw_ru:
        return []
    s = raw_ru.lower()
    out: list[str] = []
    for tok, code in LANG_TOKENS.items():
        if tok in s and code not in out:
            out.append(code)
    return out


def parse_duration(_study_durations: list[dict] | None, code: str) -> str:
    # EPVO's studyDurations[].trainingCompletionTerm is unreliable (often 2 for
    # everything regardless of actual program length), so we just key off the
    # program code: 6B101* = medical bachelor (5 years), other 6B* = 4 years.
    return default_duration(code)


# --------------------------------------------------------------------------- #
# HTTP with on-disk caching
# --------------------------------------------------------------------------- #

def http_get(url: str, cache_key: str) -> bytes:
    cache_path = CACHE_DIR / cache_key
    if cache_path.exists():
        return cache_path.read_bytes()
    for attempt in range(3):
        try:
            req = request.Request(url, headers={
                "User-Agent": "Mozilla/5.0 (catalog-seeder)",
                "Accept": "application/json",
                "Connection": "close",
            })
            with request.urlopen(req, timeout=15) as r:
                body = r.read()
                cache_path.write_bytes(body)
                return body
        except error.HTTPError as e:
            if e.code in (404, 401, 403, 500):
                # Server records that simply don't exist or are broken.
                return b""
            time.sleep(1 + attempt)
        except (error.URLError, TimeoutError, socket.timeout, OSError):
            time.sleep(1 + attempt)
    sys.stderr.write(f"GIVE UP: {url}\n")
    return b""


# --------------------------------------------------------------------------- #
# Pipeline
# --------------------------------------------------------------------------- #

def fetch_university_list() -> list[dict]:
    body = http_get(f"{BASE}/dic/university/list/opened", "universities_list.json")
    return json.loads(body)


def fetch_passport(epvo_id: int) -> tuple[dict | None, dict | None]:
    g_body = http_get(
        f"{BASE}/s/ohpe-passport/general-info/public/{epvo_id}",
        f"ginfo_{epvo_id}.json",
    )
    e_body = http_get(
        f"{BASE}/s/ohpe-passport/edu-process/public/{epvo_id}",
        f"edup_{epvo_id}.json",
    )
    g = json.loads(g_body) if g_body else None
    e = json.loads(e_body) if e_body else None
    return g, e


def name_strip(s: str | None) -> str:
    """Strip the legal-form prefix from KZ uni names so dropdowns aren't ugly.
       'Некоммерческое акционерное общество "Foo"' -> 'Foo' (with quotes kept)."""
    if not s:
        return ""
    s = s.strip()
    # Remove a leading legal-form chunk that ends right before the first quote
    m = re.match(r'^[^"«]*?(?=["«])', s)
    if m and m.end() > 5:
        rest = s[m.end():]
        # Strip surrounding quotes
        rest = rest.strip('"«»').strip()
        if rest:
            return rest
    return s


def main() -> int:
    universities = fetch_university_list()
    print(f"universities total: {len(universities)}")

    uni_rows: list[dict] = []
    prog_rows: list[dict] = []

    def task(u_dict):
        return u_dict, fetch_passport(u_dict["id"])

    results: list[tuple[dict, tuple[dict | None, dict | None]]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        future_to_uni = {pool.submit(task, u): u for u in universities}
        pending = set(future_to_uni)
        i = 0
        # Per-future deadline so one wedged socket can't stall the whole run.
        per_future_budget = 25.0
        while pending:
            done, pending = wait(pending, timeout=per_future_budget, return_when=FIRST_COMPLETED)
            if not done:
                # Nothing finished in the budget — drop the slowest, log it, move on.
                stuck = next(iter(pending))
                u = future_to_uni[stuck]
                sys.stderr.write(f"DROP STUCK: id={u['id']} {u['nameRu'][:60]}\n")
                stuck.cancel()
                pending.discard(stuck)
                continue
            for fut in done:
                i += 1
                u, (g, e) = fut.result()
                epvo_id = u["id"]
                print(f"[{i:3d}/{len(universities)}] id={epvo_id:<5} {u['nameRu'][:70]}", flush=True)
                results.append((u, (g, e)))

    for u, (g, e) in results:
        epvo_id = u["id"]
        if not g and not e:
            continue

        address = (g or {}).get("address") or {}
        city, region = parse_address(address.get("addressRu"))
        if not region:
            _, region = parse_address(address.get("addressKz"))
        if not city:
            city, _ = parse_address(address.get("addressKz"))
        if not region or not city:
            fb = MANUAL_LOCATION.get(epvo_id)
            if fb:
                city = city or fb[0]
                region = region or fb[1]

        uni_uuid = str(uuid.uuid5(NS, f"university:{epvo_id}"))
        uni_rows.append({
            "id": uni_uuid,
            "name_ru": name_strip(u.get("nameRu")),
            "name_kz": name_strip(u.get("nameKz")),
            "name_en": name_strip(u.get("nameEn")),
            "city":    city or "",
            "region":  region or "",
            "epvo_id": epvo_id,
        })

        programs = (e or {}).get("eduPrograms") or []
        languages_ru = ((e or {}).get("studyLanguages") or {}).get("ru")
        languages    = ",".join(parse_languages(languages_ru)) or "KZ,RU"
        durations    = (e or {}).get("studyDurations") or []

        for p in programs:
            name_ru = (p.get("name") or {}).get("ru", "")
            name_kz = (p.get("name") or {}).get("kz", "")
            name_en = (p.get("name") or {}).get("en", "")
            m = re.match(r"^(\d[BMDА-Я]\d{3,5})\s+(.+)$", name_ru)
            if not m:
                continue
            code = m.group(1).upper().replace("В", "B").replace("Д", "D").replace("М", "M")
            if not code.startswith("6B"):
                continue  # bachelor only per user spec

            deg_ru = (p.get("academicDegree") or {}).get("ru", "Бакалавр")
            degree = DEGREE_MAP.get(deg_ru, deg_ru)

            prog_uuid = str(uuid.uuid5(NS, f"program:{epvo_id}:{code}"))
            prog_rows.append({
                "id": prog_uuid,
                "university_id":   uni_uuid,
                "program_code":    code,
                "program_name_ru": m.group(2).strip(),
                "program_name_kz": re.sub(r"^\S+\s+", "", name_kz).strip() or m.group(2).strip(),
                "program_name_en": re.sub(r"^\S+\s+", "", name_en).strip() or m.group(2).strip(),
                "degree":          degree,
                "duration":        parse_duration(durations, code),
                "languages":       languages,
                "accredited":      "true" if p.get("accredited") else "false",
                "ent_profile":     ent_profile_for(code) or "",
            })

    # Dedupe by id (a few universities may share legal entities)
    uni_rows = list({r["id"]: r for r in uni_rows}.values())
    prog_rows = list({r["id"]: r for r in prog_rows}.values())

    # Sort for deterministic diffs
    uni_rows.sort(key=lambda r: (r["region"], r["city"], r["name_ru"]))
    prog_rows.sort(key=lambda r: (r["university_id"], r["program_code"]))

    uni_csv = OUT_DIR / "universities.csv"
    prog_csv = OUT_DIR / "programs.csv"

    with uni_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["id","name_ru","name_kz","name_en","city","region","epvo_id"])
        w.writeheader(); w.writerows(uni_rows)
    with prog_csv.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=[
            "id","university_id","program_code","program_name_ru","program_name_kz",
            "program_name_en","degree","duration","languages","accredited","ent_profile",
        ])
        w.writeheader(); w.writerows(prog_rows)

    print(f"\nuniversities.csv: {len(uni_rows)} rows -> {uni_csv}")
    print(f"programs.csv:     {len(prog_rows)} rows -> {prog_csv}")
    # Quick stats
    regions = {}
    for r in uni_rows:
        regions[r["region"] or "(unknown)"] = regions.get(r["region"] or "(unknown)", 0) + 1
    print("\nuniversities per region:")
    for r, n in sorted(regions.items(), key=lambda x: -x[1]):
        print(f"  {n:3d}  {r}")
    no_ent = sum(1 for p in prog_rows if not p["ent_profile"])
    print(f"\nprograms without ent_profile: {no_ent}/{len(prog_rows)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
