from pathlib import Path
import csv
import json
import hashlib

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
ZONE_DIR = ROOT / "raw" / "schools" / "nycps" / "school-zones" / "2024-25" / "elementary"
CSV_PATH = ZONE_DIR / "school-zones-2024-2025-elementary.csv"
GEOJSON_PATH = ZONE_DIR / "school-zones-2024-2025-elementary.geojson"
SQR_PATH = ROOT / "analysis" / "school-quality" / "03M009_2024_25_school_quality_values.json"
OUTPUT_DIR = ROOT / "analysis" / "school-zones"
TARGET_DBN = "03M009"


def dbn_values(value):
    if not value:
        return []
    return [part.strip() for part in value.split(",")]


OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as handle:
    reader = csv.DictReader(handle)
    rows = list(reader)

csv_matches = [row for row in rows if TARGET_DBN in dbn_values(row.get("DBN", ""))]

geojson_text = GEOJSON_PATH.read_text(encoding="utf-8")
geojson = json.loads(geojson_text)
geojson_matches = [
    feature
    for feature in geojson["features"]
    if TARGET_DBN in dbn_values(feature.get("properties", {}).get("dbn", ""))
]

sqr_school_name = None
if SQR_PATH.exists():
    sqr = json.loads(SQR_PATH.read_text(encoding="utf-8"))
    sqr_school_name = sqr.get("Summary", {}).get("School Name")

if geojson_matches:
    feature = geojson_matches[0]
    geom = feature["geometry"]
    rings = sum(len(polygon) for polygon in geom["coordinates"])
    points = sum(len(ring) for polygon in geom["coordinates"] for ring in polygon)
    raw_feature_text = json.dumps(feature, separators=(",", ":"), ensure_ascii=False)
    feature_hash = hashlib.sha256(raw_feature_text.encode("utf-8")).hexdigest().upper()
else:
    feature = None
    geom = None
    rings = 0
    points = 0
    feature_hash = None
    raw_feature_text = None

summary = {
    "target_dbn": TARGET_DBN,
    "sqr_school_name": sqr_school_name,
    "csv_matches": len(csv_matches),
    "geojson_matches": len(geojson_matches),
    "zone_dataset_rows": len(rows),
    "zone_geojson_features": len(geojson["features"]),
    "match_key": "DBN/dbn",
    "csv_match_record": csv_matches[0] if csv_matches else None,
    "geojson_match_properties": feature["properties"] if feature else None,
    "geometry_summary": {
        "type": geom["type"] if geom else None,
        "polygon_count": len(geom["coordinates"]) if geom else 0,
        "ring_count": rings,
        "coordinate_point_count": points,
        "first_10_coordinates": geom["coordinates"][0][0][:10] if geom else [],
        "sha256_raw_feature": feature_hash,
    },
}

(OUTPUT_DIR / "03M009_sarah_anderson_zone_summary.json").write_text(
    json.dumps(summary, indent=2, ensure_ascii=False),
    encoding="utf-8",
)

if feature:
    (OUTPUT_DIR / "03M009_sarah_anderson_zone_feature.geojson").write_text(
        json.dumps(
            {
                "type": "FeatureCollection",
                "features": [feature],
                "crs": geojson.get("crs"),
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (OUTPUT_DIR / "03M009_sarah_anderson_zone_feature_raw_minified.json").write_text(
        raw_feature_text,
        encoding="utf-8",
    )

print(json.dumps(summary, indent=2, ensure_ascii=False))
