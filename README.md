# NYC School-Zone Apartment Explorer

Educational prototype for exploring how NYC elementary school zones, public school data, and apartment listings intersect at the address level.

The project started from a practical question:

```text
If an apartment is near a school, is it actually inside that school's official elementary catchment zone?
```

The answer is often no. This app treats school-zone assignment as a data-engineering problem rather than a search-filter guess: it canonicalizes public NYC school data, official elementary zone polygons, kindergarten admissions information, school-quality metrics, and rental-listing snapshots into a small local app.

## What It Shows

- Interactive Leaflet map of official NYC elementary school catchment polygons.
- Clickable school markers and zone outlines.
- Selected-school profile with public school metrics, percentiles, admissions links, and kindergarten admissions matrix.
- Matched apartment listings by school zone using point-in-polygon logic.
- Compound sorting for rentals by bedrooms and rent.
- PS 9 Apartment Ranking Model Lab for visually testing preference curves, step functions, weights, hard requirements, and score composition.
- Canonical data pipeline with raw-source notes, source configs, validation scripts, and wiki documentation.

## Why It Exists

Most apartment-search workflows expose nearby schools, but proximity is not the same as attendance-zone eligibility. This prototype demonstrates:

- geospatial joins between listings and official school-boundary polygons;
- reproducible raw-to-canonical-to-app data flow;
- explainable metric engineering for school percentiles and ranking features;
- product judgment around sensitive housing and education data.

See [docs/school-zone-product-justification.md](docs/school-zone-product-justification.md) and [docs/data-architecture.md](docs/data-architecture.md).

## Data Sources

The project uses public or locally cached research/prototype data sources, including:

- NYC official elementary school-zone boundary data.
- NYCPS school quality, demographic, and performance workbooks.
- MySchools kindergarten admissions JSON cached by DBN.
- NYC/NYS public POI sources for grocery and parks research.
- Static rental-listing snapshots used for prototype matching.

Raw datasets are intentionally not all committed to the public repository. Source manifests and documentation live under [config/sources](config/sources) and [docs](docs).

## Run Locally

Rebuild app data:

```powershell
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' .\scripts\build_mvp_data.py
```

Validate generated outputs:

```powershell
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' .\scripts\validate_mvp_outputs.py
```

Serve the app:

```powershell
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\scripts\serve_app.mjs
```

Open:

```text
http://127.0.0.1:5173
```

Open the ranking sandbox at:

```text
http://127.0.0.1:5173/model-lab.html
```

If port 5173 is in use:

```powershell
$env:PORT='5174'; & 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\scripts\serve_app.mjs
```

## Repository Map

- [app](app) - Leaflet frontend and static app bundle inputs.
- [scripts](scripts) - primary build, validation, and local server scripts.
- [scripts/research](scripts/research) - one-off inspection and analysis utilities kept separate from the main workflow.
- [scripts/ingestion](scripts/ingestion) - prototype provider-ingestion helpers.
- [config/sources](config/sources) - source manifests and ingestion metadata.
- [docs](docs) - methodology, source notes, architecture, backlog, and design decisions.
- [data](data) - generated canonical/features/app outputs, usually regenerated locally.
- [raw](raw) - local raw-source cache, usually excluded from public Git history.

## Fair Housing And Responsible Use

This is an educational and research prototype. It is not a real estate brokerage tool, housing recommendation service, legal opinion, or school-placement guarantee.

Because housing search, school access, family status, neighborhood characteristics, and public-school quality data can interact with fair-housing risk, the project avoids personalized housing advice and should not be used to steer people toward or away from neighborhoods, schools, or properties. See [LEGAL_AND_ETHICS.md](LEGAL_AND_ETHICS.md).

## License

Code and original documentation are released under the MIT License. Third-party datasets remain subject to their own terms, licenses, and source-agency rules.
