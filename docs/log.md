# Wiki Log

**Summary**: Append-only record of changes made to the Real Estate LLM Wiki.

**Sources**: None.

**Last updated**: 2026-06-01.

---

## 2026-06-01

- Created initial LLM wiki scaffold from the reference vault at `C:\Users\rache\OneDrive\Documents\Arijeet\llm-wiki-arijeetc`.
- Added starter folders: `raw/`, `templates/`, and `wiki/`.
- Added starter pages: `Welcome.md`, `Claude.md.md`, `wiki/index.md`, and `wiki/log.md`.
- Rewrote `Claude.md.md` for the NYC housing and school-zone project, including the three core data sets, geospatial rules, personal apartment-search use case, and portfolio framing.

## 2026-06-02

- Researched real estate listing data options for the first project data source.
- Added `wiki/real-estate-listing-data.md` with findings on StreetEasy, FirstMover, RentCast, Borough, and third-party StreetEasy APIs.
- Added `wiki/data-architecture.md` to document the raw source, adapter, canonical, feature, and product layers.
- Updated `wiki/index.md` with the new listing-data and architecture pages.
- Downloaded the latest FirstMover listing CSV available on 2026-06-02: `raw/listings/firstmover/2026-03.csv`.
- Added `wiki/firstmover-2026-03-listings.md` with file verification, row counts, geography coverage, useful fields, and limitations.
- Created `outputs/firstmover-listings/firstmover_2026_03_listings_analysis.xlsx` so the listing snapshot can be inspected in Excel.
- Added `config/sources/firstmover-2026-03.json` and `scripts/build_canonical_listings.mjs`.
- Generated canonical listing outputs in `data/canonical/listings/`, including all-listings JSONL, NYC app-eligible JSONL/CSV, manifest, and validation report.
- Added `wiki/canonical-listing-layer.md` to document canonical schema choices, validation rules, row counts, and next steps.
- Researched official NYC school data sources on NYCPS InfoHub and NYC Open Data.
- Added `wiki/nyc-school-data-sources.md` with recommended school-quality, test-result, demographic, survey, attendance, and school-location sources.
- Downloaded 2024-25 and 2023-24 NYCPS elementary/middle School Quality Reports workbooks.
- Downloaded NYCPS demographic snapshot and school-level ELA/Math result workbooks for 2018-2025.
- Added inspection scripts for school-quality and supporting school-data workbooks.
- Added `wiki/school-quality-dashboard-data-coverage.md` to map dashboard screenshot fields to downloadable official data sources.
- Downloaded official NYC Open Data elementary school-zone CSV, GeoJSON, and metadata files for 2024-25.
- Verified that `03M009` P.S. 009 Sarah Anderson matches one elementary school-zone record by DBN.
- Added `wiki/elementary-school-zones-2024-25.md` with schema, join-key notes, Sarah Anderson properties, and raw polygon summary.
- Implemented `scripts/build_mvp_data.py` to generate canonical school records, canonical elementary zones, listing-zone matches, and static app data.
- Implemented `scripts/validate_mvp_outputs.py` for MVP data-contract checks.
- Implemented a plain Leaflet app in `app/` with school selection, zone highlighting, school profile fields, and matched apartment listings.
- Added `scripts/serve_app.mjs` as a no-dependency local static server and added `README.md`.
- Added `wiki/mvp-implementation.md` with current counts and verification notes.
- Added official school point locations to the MVP static app data and validation checks.
- Updated the Leaflet app with hoverable zone outlines, clickable school markers, and school-marker tooltips.
- Added apartment sorting by rent and bedrooms in the MVP app.
- Grouped the school dropdown by borough and ordered schools by district, then school name.
- Added `wiki/product-backlog.md` for school percentiles, dropdown organization, and admissions reliability research.
- Added permanent zone labels, special-zone remarks tooltips, standard zoom styling, and school marker colors that match zone outlines.
- Added school quality Snapshot and Dashboard links to the app selected-school panel.
- Saved Sarah Anderson MySchools kindergarten raw JSON to `raw/schools/myschools/kindergarten/03M009.json`.
- Updated `scripts/build_mvp_data.py` so demographic `Economic Need Index` values of `Above 95%` parse to `0.95`.
- Added `wiki/school-metrics-and-percentiles.md` to document canonical metrics, percentile candidates, null handling, raw source coverage, and trend next steps.
- Added borough and citywide percentiles for the eight school metrics shown in the app selected-school panel.
- Added `data/features/school_metric_percentiles/school_metric_percentiles.jsonl` and denormalized app display values under `school.percentiles.<metric>`.
- Cached MySchools kindergarten JSON for all 669 app schools under `raw/schools/myschools/kindergarten/`.
- Added kindergarten admissions parsing, `data/features/school_admissions/kindergarten_admissions.jsonl`, and selected-school admissions matrix display.
- Added `wiki/kindergarten-admissions-matrix.md` to document source shape, parser rules, coverage, and Sarah Anderson checks.
- Changed school metric percentiles to use the full 2024-25 EMS SQR workbook numeric population and display district/citywide percentiles in the app.
- Updated selected-school admissions labels, simplified Pre-K priority display, and changed rental sorting to compound Bed/Rent sorting.
- Fixed rental compound sorting so the latest clicked column is primary and previous sort direction is preserved as the tie-breaker.
- Updated selected-school metric display to show district, borough, and citywide percentiles together.
- Scoped school metric percentile populations back to the app's zoned-school DBNs, excluding unzoned SQR-only schools such as `03M334` The Anderson School.
- Changed school metric percentile method from midpoint rank to `share_at_or_below`, so the top school in a comparison group displays as the 100th percentile.
- Replaced the custom percentile-rank loop with pandas `Series.rank(method="max", pct=True)` in `scripts/build_mvp_data.py`.
- Added a swappable Apify StreetEasy provider API config and script for capped CrawlerBros or memo23 raw listing pulls.
- Added `wiki/ranking-methodology.md` and recorded the decision to pause amenity ranking until reliable amenity data is available; v1 ranking will use current/mock location and listing data.
- Expanded the ranking backlog with grocery, playground, gym, daycare, pediatrician, AC, and tabled safety-feature ideas.
- Added candidate POI data sources for grocery and gym proximity to the ranking methodology notes.
- Ingested the full NYS Retail Food Stores raw CSV and column metadata under `raw/poi/grocery/nys-retail-food-stores/`, added source config, and documented initial grocery POI profiling.
- Ingested NYC Parks Properties polygons from the ArcGIS FeatureServer, added source config, and documented park boundary-distance methodology.
- Added `wiki/school-zone-product-justification.md` to document the closest-vs-zoned analysis and the core product argument that nearest-school proximity is not a reliable proxy for admissions access.
- Prepared the project for public GitHub sharing with a portfolio README, MIT license, legal/ethics notice, Git ignore rules for local raw/generated caches, and `wiki/github-publication.md`.
- Curated the public repository structure by renaming `wiki/` to `docs/`, separating research and ingestion scripts, adding a scripts index, and keeping third-party listing payloads out of Git history.
