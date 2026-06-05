# Accrual

CAP project with two independent sub-apps:

1. **Accrual** (existing, untouched) — Excel upload → Lump Sum calculation → display
   - URL: `http://localhost:4004/com.bosch.accrual.accrual/index.html`
   - Backend endpoint: `POST /api/recalculate` (in `server.js`)

2. **MappingTables** (NEW) — Master data CRUD for 2 entities
   - URL: `http://localhost:4004/com.bosch.accrual.mappingtables/index.html`
   - OData service: `/odata/v4/mapping/`
   - Entities: `BaseCompanyCode`, `LumpSumMapping` + their `_History` archives

## Quick start

```bash
unzip Accrual.zip
cd Accrual
rm -rf node_modules package-lock.json
npm install --legacy-peer-deps
cds watch
```

Then open one of the two URLs above.

## Mapping Tables features

- **Tile launcher** at root URL → click Company Codes or Lump Sum Mapping
- **Search** across all fields with live filter
- **Add** new rows via dialog (keys editable on add, locked on edit)
- **Edit** rows inline via action button on each row
- **Delete** rows — deleted rows are auto-archived to the corresponding `_History` table
- **History toggle** — switch between Active records and Deleted History views
- **Initial seed data** — 4 company codes + 14 mapping rows loaded from your Excel on startup (in-memory SQLite)

## Files added/changed (everything else untouched)

```
NEW:
  server.js                                      (was local-only, now in zip)
  srv/mapping-service.cds                        (CRUD service)
  srv/mapping-service.js                         (delete -> history hooks)
  db/data/com.bosch.accrual-BaseCompanyCode.csv  (seed data)
  db/data/com.bosch.accrual-LumpSumMapping.csv   (seed data)
  app/MappingTables/                             (new sub-app, 14 files)

CHANGED:
  db/schema.cds                                  (appended 4 entities)
  package.json                                   (added uuid dep)
  app/Accrual/webapp/controller/Main.controller.js   (URL: /accrual/recalculate -> /api/recalculate)

UNCHANGED:
  app/Accrual/webapp/*  (except the URL change above)
  srv/service.cds, srv/service.js
  All other existing files
```

## Mapping table key designs

- **BaseCompanyCode** - composite key (companyCode, SAPSystem). The same code can exist in multiple systems (POE, PHL, etc.).
- **LumpSumMapping** - composite key (operationalDivision, postingCompanyCode, system). Mirrors the structure of the original Lump Sum Mapping Excel.

## What's NOT included (deferred)

- Auth/roles annotations (you said: "skip for now, add when we deploy to BTP")
- Excel upload to mapping tables (Internal_Charging has it via FileUploader; can add later)
- Column personalization / drag-and-drop reorder (Internal_Charging has 2387 lines of generic engine; trimmed to keep this lean)
- Cross-app navigation link from Accrual to MappingTables ("user has no link with mapping tables, it's just there somewhere on different UI")
