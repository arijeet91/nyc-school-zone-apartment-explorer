# Canonical Listing Layer

**Summary**: Design and implementation notes for the project-owned listing records that sit between raw provider data and the app.

**Sources**:

- `config/sources/firstmover-2026-03.json`
- `scripts/build_canonical_listings.mjs`
- `raw/listings/firstmover/2026-03.csv`
- [[firstmover-2026-03-listings]]
- [[data-architecture]]

**Last updated**: 2026-06-02.

---

## Purpose

The canonical listing layer turns raw provider-specific listing data into stable project-owned records.

The app should read canonical records, not raw FirstMover, StreetEasy, RentCast, or Borough data directly. This keeps the app resilient if the raw source changes.

## Current Implementation

The first adapter uses the March 2026 FirstMover CSV.

```text
config/sources/firstmover-2026-03.json
scripts/build_canonical_listings.mjs
```

Generated outputs:

```text
data/canonical/listings/all_listings.jsonl
data/canonical/listings/nyc_app_eligible_listings.jsonl
data/canonical/listings/nyc_app_eligible_listings.csv
data/canonical/listings/manifest.json
data/canonical/listings/validation_report.json
```

## Row Counts

The canonical build produced:

- 20,513 total canonical listing records.
- 18,443 NYC app-eligible listing records.
- 0 duplicate canonical listing IDs.

App-eligible means the listing is in New York, belongs to one of the five NYC boroughs, and has coordinates.

## Stable IDs

Each canonical listing gets a deterministic ID:

```text
sha256(source_name | source_version | source_listing_id)
```

The script truncates the hash to 24 hex characters for readability.

This makes repeated builds stable and makes it possible to compare snapshots later.

## Provenance

Every canonical record preserves source provenance:

- Source name.
- Source version.
- Source listing ID.
- Source URL.
- Snapshot month.
- Raw file path.
- Raw row number.

This matters because every app result should be traceable back to its raw listing source.

## Canonical Record Shape

The JSONL output is nested by domain:

- `source`
- `lifecycle`
- `address`
- `location`
- `unit`
- `terms`
- `pricing`
- `media`
- `open_house`
- `school_zone`
- `quality`

The CSV output is a flattened app-eligible subset for easy inspection in Excel and quick app prototyping.

## Validation Rules

The adapter checks:

- Required raw columns are present.
- Canonical listing IDs are unique.
- Source listing ID is present.
- Street, state, borough, and coordinates are present.
- Coordinates are within plausible NYC-area bounds.
- Price values are not negative.
- Records are eligible for the NYC school-zone app.

Current validation flags:

- `zero_net_effective_price`: 17,833 records.
- `not_app_state`: 1,931 records.
- `not_app_borough`: 2,070 records.
- `missing_borough`: 14 records.

The high `zero_net_effective_price` count appears to be a source-data convention rather than a hard error. For scoring, the app should prefer `price` unless `net_effective_price` is meaningfully populated.

## Design Decision

School-zone match fields are included but intentionally null at this layer:

```text
school_zone.matched_school_id
school_zone.matched_school_name
school_zone.match_method
school_zone.boundary_version
```

The school-zone assignment belongs in the geospatial feature layer, not the base listing layer. This lets school-boundary data be refreshed without rewriting canonical listing records.

## Next Steps

- Build the school-zone/catchment raw data source layer.
- Create canonical school and school-zone records.
- Add a geospatial feature table that matches listings to official catchment polygons.
- Add proximity feature tables for parks, grocery stores, and transit.
- Build the first ranking table using app-eligible listings.

## Related Pages

- [[data-architecture]]
- [[firstmover-2026-03-listings]]
- [[real-estate-listing-data]]
- [[geospatial-methodology]]
- [[ranking-methodology]]
