from pathlib import Path
import json

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")

SCHOOLS = ROOT / "data/app/schools.json"
ZONES = ROOT / "data/app/elementary_zones.geojson"
LISTINGS_BY_SCHOOL = ROOT / "data/app/listings_by_school.json"
SCHOOL_LOCATIONS = ROOT / "data/app/school_locations.json"
MATCH_REPORT = ROOT / "data/features/listing_school_matches/validation_report.json"
APP_PUBLIC = ROOT / "app/public/data"
TARGET_DBN = "03M009"
PRODUCTION_PERCENTILE_METRICS = [
    "ela_level_3_4_pct",
    "math_level_3_4_pct",
    "attendance_90_pct",
    "impact_score",
    "performance_score",
    "instruction_performance_score",
    "safety_climate_score",
    "relationships_families_score",
]
ADMISSION_MATRIX_KEYS = [
    "zone_sibling",
    "zone_no_sibling",
    "district_sibling",
    "district_no_sibling",
    "outside_district_sibling",
    "outside_district_no_sibling",
]


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def assert_true(condition, message):
    if not condition:
        raise AssertionError(message)


schools = load_json(SCHOOLS)
zones = load_json(ZONES)
listings_by_school = load_json(LISTINGS_BY_SCHOOL)
school_locations = load_json(SCHOOL_LOCATIONS)
report = load_json(MATCH_REPORT)

school_by_dbn = {school["dbn"]: school for school in schools}
target_school = school_by_dbn.get(TARGET_DBN)
target_zones = [
    feature for feature in zones["features"] if TARGET_DBN in feature["properties"].get("dbn_list", [])
]

assert_true(bool(schools), "schools.json must contain records")
assert_true(all(school.get("dbn") and school.get("school_name") for school in schools), "every school needs DBN and name")
assert_true(target_school is not None, "Sarah Anderson 03M009 must exist")
assert_true(round(target_school["ela_level_3_4_pct"] * 100) == 86, "Sarah Anderson ELA value should round to 86%")
assert_true(round(target_school["math_level_3_4_pct"] * 100) == 87, "Sarah Anderson Math value should round to 87%")
assert_true(round(target_school["attendance_90_pct"] * 100) == 90, "Sarah Anderson attendance value should round to 90%")
target_admissions = target_school.get("admissions", {}).get("kindergarten")
assert_true(target_admissions is not None, "Sarah Anderson should have kindergarten admissions")
target_demand = target_admissions["general_education"]
assert_true(target_demand["seats"] == 100, "Sarah Anderson kindergarten seats should be 100")
assert_true(target_demand["applicants"] == 361, "Sarah Anderson kindergarten applicants should be 361")
assert_true(target_demand["all_seats_filled"] is True, "Sarah Anderson kindergarten should have all seats filled")
for key in ADMISSION_MATRIX_KEYS:
    assert_true(target_admissions["matrix"].get(key), f"Sarah Anderson admissions matrix missing {key}")
district_no_sibling = target_admissions["matrix"]["district_no_sibling"]
assert_true(district_no_sibling["applicants_estimate"] == 210, "Sarah district no-sibling applicants should parse to 210")
assert_true(district_no_sibling["offers_estimate"] == 15, "Sarah district no-sibling offers should parse to 15")
for metric in PRODUCTION_PERCENTILE_METRICS:
    if target_school.get(metric) is None:
        continue
    percentile = target_school.get("percentiles", {}).get(metric)
    assert_true(percentile is not None, f"Sarah Anderson should have percentiles for {metric}")
    assert_true(0 <= percentile["citywide"] <= 1, f"{metric} citywide percentile should be 0..1")
    assert_true(0 <= percentile["district"] <= 1, f"{metric} district percentile should be 0..1")
    assert_true(0 <= percentile["borough"] <= 1, f"{metric} borough percentile should be 0..1")
    assert_true(percentile["citywide_n"] > 0, f"{metric} citywide percentile needs a population")
    assert_true(percentile["district_n"] > 0, f"{metric} district percentile needs a population")
    assert_true(percentile["borough_n"] > 0, f"{metric} borough percentile needs a population")
for school in schools:
    for metric in PRODUCTION_PERCENTILE_METRICS:
        if school.get(metric) is None:
            continue
        percentile = school.get("percentiles", {}).get(metric)
        assert_true(percentile is not None, f"{school['dbn']} missing percentiles for {metric}")
assert_true(TARGET_DBN in school_locations, "Sarah Anderson should have an official school point")
target_location = school_locations[TARGET_DBN]
assert_true(40.5 < target_location["latitude"] < 41.0, "Sarah Anderson latitude should be in NYC")
assert_true(-74.3 < target_location["longitude"] < -73.6, "Sarah Anderson longitude should be in NYC")
assert_true(len(zones["features"]) == 770, "elementary zones should contain 770 features")
assert_true(len(target_zones) == 1, "Sarah Anderson should match exactly one zone feature")
assert_true(all(feature.get("geometry") for feature in zones["features"]), "every zone needs geometry")
assert_true(report["checks"]["all_listings_have_usable_coordinates"], "all app-eligible listings should have coordinates")
assert_true(TARGET_DBN in listings_by_school, "Sarah Anderson should have matched listings")
assert_true(len(listings_by_school[TARGET_DBN]) == report["matches"]["target_school_listing_count"], "Sarah listing count should match report")
for file_name in ["schools.json", "elementary_zones.geojson", "listings_by_school.json", "school_locations.json"]:
    assert_true((APP_PUBLIC / file_name).exists(), f"app public data missing {file_name}")

print(
    json.dumps(
        {
            "status": "ok",
            "schools": len(schools),
            "zones": len(zones["features"]),
            "school_locations": len(school_locations),
            "sarah_anderson_listings": len(listings_by_school[TARGET_DBN]),
            "schools_with_listings": report["matches"]["schools_with_listings"],
        },
        indent=2,
    )
)
