# Scripts

Primary workflow:

```powershell
python scripts/build_mvp_data.py
python scripts/validate_mvp_outputs.py
node scripts/serve_app.mjs
```

## Main Scripts

- `build_mvp_data.py` - builds canonical school records, school-zone matches, admissions features, percentiles, and frontend data.
- `validate_mvp_outputs.py` - checks generated app-data contracts.
- `serve_app.mjs` - serves the static app locally without requiring npm.
- `build_canonical_listings.mjs` - converts a local listing source into canonical listing records.
- `cache_myschools_kindergarten.py` - caches MySchools kindergarten admissions JSON by DBN.

## Subfolders

- `research/` - exploratory inspection, schema extraction, and one-off analysis utilities.
- `ingestion/` - prototype raw-provider ingestion helpers.
