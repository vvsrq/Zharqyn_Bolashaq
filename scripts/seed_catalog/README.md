# Catalog seed: EPVO importer

Fetches the canonical list of Kazakhstan universities and bachelor (6B*)
educational programs from the public EPVO API and emits two CSVs that the
catalog-service Liquibase migration loads.

## What it does

Hits three EPVO endpoints (no auth, no CSRF, JSON):

| Endpoint | Purpose |
|---|---|
| `GET /api/epvo-app/external/dic/university/list/opened` | 156 universities (id, names ru/kz/en) |
| `GET /api/epvo-app/external/s/ohpe-passport/general-info/public/{id}` | address → city/region |
| `GET /api/epvo-app/external/s/ohpe-passport/edu-process/public/{id}` | list of accredited programs (6B/7M/8D) |

Filters to bachelor programs (`6B*` codes), derives `ent_profile` from the code
prefix via НЦТ classifier mapping, and writes:

- `data/universities.csv` — `id,name_ru,name_kz,name_en,city,region,epvo_id`
- `data/programs.csv` — `id,university_id,program_code,program_name_ru,program_name_kz,program_name_en,degree,duration,languages,accredited,ent_profile`

UUIDs are derived deterministically (`uuid5`), so re-running the script
produces stable IDs.

## Run

```bash
cd scripts/seed_catalog
python3 fetch_epvo.py
cp data/*.csv ../../JarqynBolashaq-main/catalog-service/src/main/resources/db/changelog/data/
```

First run takes ~30s (downloads 312 JSON files). Subsequent runs use the
on-disk cache in `.cache/` and finish in seconds. Delete `.cache/` to force a
fresh pull.

## Known limitations

- **`grant_count` and `passing_score` are not populated.** EPVO only stores the
  national group-level grant totals (e.g. all `6B061` programs nationally get
  N grants), not per-university per-program. Per-program passing scores are
  published by Test Center (`testcenter.kz`) after each year's konkurs — out
  of scope for this importer; UI shows them as "≈ прошлый год" if backfilled.
- **2 universities have broken EPVO records (`HTTP 500`).** As of the last
  pull: `KazNMU im. Asfendiyarova` (id=26) and one East-KZ university (id=11).
  They appear in `universities.csv` (from the list endpoint) but with zero
  programs. Admin can add their programs manually via the admin UI.
- **Nazarbayev University (id=1169) lists 0 programs in EPVO** because it's
  an autonomous educational organization with its own registry. Programs need
  to be seeded manually from `nu.edu.kz`.
- **14 small research-only institutes have no published address.** They have
  a hard-coded fallback location in `MANUAL_LOCATION` in `fetch_epvo.py`.

## Stats from last run

- 156 universities
- 4 139 bachelor programs
- All programs have an `ent_profile` mapped
