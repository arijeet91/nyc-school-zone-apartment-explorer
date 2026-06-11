# Grocery POI Source

**Summary**: Raw ingestion notes for grocery-store proximity data.

**Sources**:

- `raw/poi/grocery/nys-retail-food-stores/retail-food-stores.csv`
- `raw/poi/grocery/nys-retail-food-stores/columns.json`
- `config/sources/nys-retail-food-stores.json`
- NYS Retail Food Stores, `https://data.ny.gov/en/Economic-Development/Retail-Food-Stores/9a8c-vfzj/about_data`

**Last updated**: 2026-06-03.

---

## Raw Ingestion

Downloaded the full official NYS Retail Food Stores CSV and column metadata.

Local raw files:

```text
raw/poi/grocery/nys-retail-food-stores/retail-food-stores.csv
raw/poi/grocery/nys-retail-food-stores/columns.json
```

Raw CSV SHA-256:

```text
D93F47B4F4982440B50A2D4DF459344DDC81A6F4D21E3D131AADC5F886FED7A2
```

## Initial Profile

- Statewide rows: 24,281.
- Statewide rows with `Georeference`: 22,999.
- NYC rows by county: 11,472.
- NYC rows with `Georeference`: 11,224.

NYC county row counts:

- Kings: 4,254.
- Queens: 2,542.
- Bronx: 2,235.
- New York: 1,921.
- Richmond: 520.

The raw source does not expose separate latitude/longitude columns in the CSV. It uses:

```text
Georeference = POINT (longitude latitude)
```

## Brand Scan

Initial string matching in `Entity Name` and `DBA Name` found likely useful family-shopping chains:

- Key Food: 106.
- Whole Foods: 26.
- Foodtown: 30.
- Trader Joe's: 18.
- Morton Williams: 18.
- Gristedes: 17.
- Aldi: 16.
- Food Emporium: 14.
- Westside Market / Westside: 12.
- D'Agostino: 10.
- Fairway: 9.
- Costco: 5.
- Zabar's: 4.
- Citarella: 3.
- Wegmans: 2.

These counts are preliminary. Some rows are in-store vendors or counters, such as sushi vendors inside supermarkets, so the canonical cleaner should avoid counting those as standalone grocery destinations.

## Cleaning Direction

First canonical grocery POI pass should:

- Filter to NYC counties: Bronx, Kings, New York, Queens, Richmond.
- Parse `Georeference` into numeric `longitude` and `latitude`.
- Keep source fields for license number, entity name, DBA name, address, city, ZIP, county, establishment type, and square footage.
- Add normalized brand/category fields for curated supermarkets and family-shopping chains.
- Exclude obvious in-store vendors and very small non-grocery food counters from the ranking feature layer.

## Related Pages

- [[ranking-methodology]]
- [[data-architecture]]
- [[product-backlog]]
