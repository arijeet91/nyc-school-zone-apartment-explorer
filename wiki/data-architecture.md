# Data Architecture

**Summary**: Proposed layered data architecture for the NYC school-first apartment search app.

**Sources**:

- [[real-estate-listing-data]]

**Last updated**: 2026-06-02.

---

## Design Principle

The app should not read raw provider data directly.

Use a layered architecture so new data sources can be swapped in by changing source configuration and adapter logic rather than rewriting the app.

## Layers

```text
raw data layer
  Original provider files and downloads.

adapter layer
  Source-specific code that maps raw provider fields to the canonical schema.

canonical data layer
  Project-owned listing, school, zone, and amenity records.

feature layer
  Geospatial matches, distance features, normalized market comparisons, and scoring inputs.

product layer
  App screens, maps, school-first filtering, ranking, and explanations.
```

## Why This Matters

Real estate listing data is messy and source-dependent. StreetEasy-like sources, static CSVs, paid APIs, and public snapshots may all use different field names and update behavior.

A canonical layer keeps the product stable while allowing the project to test different sources.

## Initial Source Strategy

Start with a static monthly NYC rental-listing CSV from the FirstMover Open Data Project.

Later sources can be added through adapters:

- FirstMover monthly CSVs.
- RentCast API exports saved as JSON.
- Borough API exports saved as JSON.
- Manually curated sample listings.
- Other compliant listing sources.

## Related Pages

- [[real-estate-listing-data]]
- [[school-zones-and-catchments]]
- [[geospatial-methodology]]
- [[ranking-methodology]]
