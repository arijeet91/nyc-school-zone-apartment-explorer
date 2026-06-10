# MVP Implementation

**Summary**: Implementation notes for the first elementary school-zone apartment finder MVP.

**Sources**:

- `scripts/build_mvp_data.py`
- `scripts/validate_mvp_outputs.py`
- `scripts/serve_app.mjs`
- `app/index.html`
- `app/src/main.js`
- `app/src/styles.css`
- [[canonical-listing-layer]]
- [[elementary-school-zones-2024-25]]
- [[school-quality-dashboard-data-coverage]]

**Last updated**: 2026-06-02.

---

## What Exists

The MVP now generates canonical elementary school data, canonical elementary zone data, listing-to-zone matches, and static app data.

The Leaflet app reads static JSON/GeoJSON files and does not require a backend or paid mapping API. It renders official zone boundaries and official school point locations as separate interactive layers.

## Generated Counts

Latest validation output:

- Schools: 669.
- Elementary zone features: 770.
- School point locations: 669.
- Listing-zone match rows: 17,899.
- Schools with matched listings: 533.
- Sarah Anderson `03M009` matched listings: 77.

## App URL

The app is currently served with the local static server:

```text
http://127.0.0.1:5174
```

Port 5174 was used because an earlier server process had occupied 5173 during testing.

## Implementation Notes

- The pipeline is Python-first for school, zone, and geospatial outputs.
- The point-in-polygon implementation is pure Python because `shapely` and `geopandas` are not available in the current runtime.
- `app/public/data/` mirrors `data/app/` so the static app can fetch files from `/data/...`.
- `school_locations.json` is generated from the NYC Open Data school point-location shapefile and powers the school marker layer.
- Shared and grade-split zones preserve `dbn_raw`, `dbn_list`, and `remarks`.
- Zone polygons use colored outlines with light fills; hover and click states make the map interactive without relying on shaded district blocks.
- School markers show hover tooltips and can be clicked to select the school. Marker colors now match the school zone outline color.
- Zone labels render on the map. Regular zones show the official label, while no-DBN special zones such as Southern Priority Area show the official area name and remarks tooltip.
- The app does not score apartments yet; listings are sorted by rent for this milestone.

## Verification

`scripts/validate_mvp_outputs.py` checks:

- Every school has DBN and name.
- Sarah Anderson values match the dashboard after rounding.
- Sarah Anderson has exactly one elementary zone feature.
- Sarah Anderson has an official school point in plausible NYC coordinates.
- Every elementary zone has geometry.
- All app-eligible listings have coordinates.
- Sarah Anderson has matched listings.
- App public data files exist.

App smoke checks confirmed:

- Sarah Anderson selected by default.
- 669 schools in the dropdown.
- 770 zone polygons rendered.
- 669 school point locations generated and served.
- 77 Sarah Anderson apartments shown.
- JavaScript syntax passes `node --check`.

## Related Pages

- [[data-architecture]]
- [[canonical-listing-layer]]
- [[elementary-school-zones-2024-25]]
- [[school-quality-dashboard-data-coverage]]
