# FirstMover March 2026 Rental Listings

**Summary**: Source summary for the latest downloaded FirstMover monthly rental listing snapshot.

**Sources**:

- `raw/listings/firstmover/2026-03.csv`
- FirstMover Open Data Project, https://www.firstmovernyc.com/open-data, accessed 2026-06-02.

**Last updated**: 2026-06-02.

---

## Snapshot

The project downloaded the March 2026 FirstMover rental listing CSV from the FirstMover Open Data Project.

Local raw file:

```text
raw/listings/firstmover/2026-03.csv
```

Source URL:

```text
https://raw.githubusercontent.com/benfwalla/firstmover-open-data-project/main/public/data/2026-03.csv
```

## Verification

- Downloaded file size: 13,791,358 bytes.
- Parsed CSV rows: 20,513 listing records.
- File lines: 20,514 including the header row.
- Header columns: 34.
- SHA-256 hash: `9551D1772C95F78254DCFBFFCE01B2ED4D9D2AAD39E0C015C883C9912A9EA7DF`.
- Analysis workbook: `outputs/firstmover-listings/firstmover_2026_03_listings_analysis.xlsx`.

The FirstMover page lists March 2026 as the latest monthly file and shows 20,386 listings. The downloaded CSV parsed locally as 20,513 records, so the published count and file count should be treated as slightly inconsistent until investigated.

## State and Borough Coverage

Parsed records by state:

- NY: 18,582
- NJ: 1,931

Parsed records by borough/source geography:

- Manhattan: 7,945
- Brooklyn: 7,288
- Queens: 2,702
- New Jersey: 2,056
- Bronx: 482
- Staten Island: 26
- Blank borough: 14

Because the product is focused on NYC school catchment areas, the canonical listing adapter should filter out NJ records and flag or exclude records with missing boroughs or missing coordinates.

## Useful Fields

The source includes the project-critical fields needed for a first school-first apartment search demo:

- Address and unit.
- Borough, neighborhood, ZIP code, and state.
- Latitude and longitude.
- Bedrooms, bathrooms, half baths, square footage, and building type.
- Monthly asking rent and net effective rent.
- No-fee, furnished, new-development, lease-months, and months-free fields.
- Media indicators.
- Open-house fields.
- Full StreetEasy listing URL.

## Limitations

- The snapshot represents listings as they first appeared on the market.
- Later updates such as price changes, listing status changes, and availability changes are not reflected in the monthly CSV.
- Amenity coverage is limited; washer/dryer, elevator, doorman, pets, park proximity, grocery proximity, and subway proximity will need separate enrichment or derived features.
- The `no_fee` field is `false` for every row in the March 2026 file, so it is not useful as-is for ranking in this snapshot.
- The data includes NJ records, which should not be used for NYC school-zone matching.

## Related Pages

- [[real-estate-listing-data]]
- [[data-architecture]]
- [[geospatial-methodology]]
- [[ranking-methodology]]
