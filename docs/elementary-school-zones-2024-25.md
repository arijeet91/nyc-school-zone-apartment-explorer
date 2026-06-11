# Elementary School Zones 2024-25

**Summary**: Source summary for the official NYC Open Data elementary school-zone boundary dataset.

**Sources**:

- NYC Open Data dataset `cmjf-yawu`, School Zones 2024-2025 (Elementary School), accessed 2026-06-02.
- `raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.csv`
- `raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.geojson`
- `analysis/school-zones/03M009_sarah_anderson_zone_summary.json`
- [[school-quality-dashboard-data-coverage]]

**Last updated**: 2026-06-02.

---

## Dataset

The official elementary school-zone boundary dataset is NYC Open Data dataset `cmjf-yawu`.

NYC Open Data metadata:

- Name: School Zones 2024-2025 (Elementary School).
- Attribution: Department of Education (DOE).
- Category: Education.
- Description: Data is used to identify zoning for the elementary school grades.
- Provenance: official.

Downloaded raw files:

```text
raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.csv
raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.geojson
raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.metadata.json
```

## Schema

The CSV fields are:

```text
the_geom
SCHOOLDIST
BORO
INITIALS
CREAT_DATE
EDIT_DATE
BORO_NUM
Shape_Leng
Shape_Area
REMARKS
DBN
ESID_NO
Label
ZONED_DIST
X_Centroid
Y_Centroid
```

The GeoJSON file is a `FeatureCollection` with `MultiPolygon` geometries in CRS84 longitude/latitude coordinates.

## Join Key

The dataset includes a `DBN` field in CSV and a `dbn` property in GeoJSON.

This can be joined to the school-quality data's `DBN` field.

Important caveat: some zone records include multiple comma-separated DBNs for shared zones or grade-specific assignments. The canonical adapter should split `DBN` into a list and preserve the raw value.

## Sarah Anderson Match Test

The screenshot school, `03M009` P.S. 009 Sarah Anderson, matched successfully.

Match results:

- School-quality DBN: `03M009`.
- School-quality name: `P.S. 009 Sarah Anderson`.
- CSV zone matches: 1.
- GeoJSON zone matches: 1.
- Zone dataset rows/features: 770.
- Match key: `DBN` / `dbn`.

Sarah Anderson zone properties:

```json
{
  "dbn": "03M009",
  "shape_area": "4377926.21406",
  "initials": "BG",
  "zoned_dist": "3",
  "creat_date": "2001-07-25T00:00:00.000",
  "edit_date": null,
  "x_centroid": "0.0",
  "boro_num": "1",
  "label": "9",
  "y_centroid": "0.0",
  "schooldist": "3.0",
  "esid_no": "536.0",
  "shape_leng": "10556.6956602",
  "boro": "M",
  "remarks": null
}
```

Sarah Anderson geometry summary:

- Geometry type: `MultiPolygon`.
- Polygon count: 1.
- Ring count: 1.
- Coordinate point count: 27.
- Raw feature SHA-256: `0EF7F8BAFF4480A9A47E1DAF38E041FC67594E2A8CF2AE56DB13D6A8C9BBB9C3`.

Extracted single-zone files:

```text
analysis/school-zones/03M009_sarah_anderson_zone_summary.json
analysis/school-zones/03M009_sarah_anderson_zone_feature.geojson
analysis/school-zones/03M009_sarah_anderson_zone_feature_raw_minified.json
```

## Raw Polygon Example

The first coordinates in the Sarah Anderson catchment polygon are:

```json
[
  [-73.9731339057683, 40.78517014698864],
  [-73.97030068236447, 40.783975413407525],
  [-73.97076013113951, 40.78334013702748],
  [-73.97122292293265, 40.7827062555628],
  [-73.971723056626, 40.78202147585088],
  [-73.97357117500857, 40.77947786163184],
  [-73.97641669596283, 40.78065055761146],
  [-73.97598141528182, 40.78126685813549],
  [-73.9754803241493, 40.781951115512236],
  [-73.97832579227332, 40.78314673311606]
]
```

## Next Steps

- Canonicalize all elementary school zones into `data/canonical/school-zones/`.
- Preserve `dbn_raw` and `dbn_list` for multi-DBN zones.
- Join canonical zones to canonical school profiles by DBN.
- Run point-in-polygon matching from canonical listings to canonical zones.
- Flag grade-specific/shared zones for careful product display.

## Related Pages

- [[nyc-school-data-sources]]
- [[school-quality-dashboard-data-coverage]]
- [[geospatial-methodology]]
- [[canonical-listing-layer]]
