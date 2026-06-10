from __future__ import annotations

import csv
import json
import math
import re
import struct
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd


ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")

# Raw source files stay untouched. This script reads those files and writes
# canonical/project-owned outputs plus smaller static files for the app.
SQR_2024 = ROOT / "raw/schools/nycps/school-quality/2024-25/202425-ems-sqr-results.xlsx"
DEMOGRAPHICS = ROOT / "raw/schools/nycps/demographics/demographic-snapshot-2020-21-to-2024-25-public.xlsx"
ZONES_GEOJSON = ROOT / "raw/schools/nycps/school-zones/2024-25/elementary/school-zones-2024-2025-elementary.geojson"
SCHOOL_POINTS_ZIP = ROOT / "raw/schools/nycps/school-locations/school-point-locations.zip"
LISTINGS_JSONL = ROOT / "data/canonical/listings/nyc_app_eligible_listings.jsonl"
MYSCHOOLS_KINDERGARTEN_RAW = ROOT / "raw/schools/myschools/kindergarten"

CANONICAL_SCHOOLS = ROOT / "data/canonical/schools"
CANONICAL_ZONES = ROOT / "data/canonical/school-zones"
FEATURE_MATCHES = ROOT / "data/features/listing_school_matches"
FEATURE_SCHOOL_METRICS = ROOT / "data/features/school_metric_percentiles"
FEATURE_SCHOOL_ADMISSIONS = ROOT / "data/features/school_admissions"
APP_DATA = ROOT / "data/app"
APP_PUBLIC_DATA = ROOT / "app/public/data"

ZONE_YEAR = "2024-25"
TARGET_DBN = "03M009"

PRODUCTION_PERCENTILE_METRICS = [
    ("ela_level_3_4_pct", ("ela_level_3_4_pct",)),
    ("math_level_3_4_pct", ("math_level_3_4_pct",)),
    ("attendance_90_pct", ("attendance_90_pct",)),
    ("impact_score", ("impact_score",)),
    ("performance_score", ("performance_score",)),
    ("instruction_performance_score", ("instruction_performance_score",)),
    ("safety_climate_score", ("safety_climate_score",)),
    ("relationships_families_score", ("relationships_families_score",)),
]

ADMISSION_MATRIX_KEYS = [
    "zone_sibling",
    "zone_no_sibling",
    "district_sibling",
    "district_no_sibling",
    "outside_district_sibling",
    "outside_district_no_sibling",
]

PRE_K_PRIORITY_KEYS = [
    "zone_pre_k_current",
    "district_pre_k_current",
    "outside_district_pre_k_current",
]

PERCENTILE_POPULATION_LABEL = "2024-25 EMS SQR app zoned-school numeric rows"


def clean_value(value: Any) -> Any:
    """Normalize blank spreadsheet cells to None so downstream JSON is clean."""
    if value is None:
        return None
    if isinstance(value, float):
        if math.isnan(value):
            return None
        return value
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def read_sqr_sheet(sheet_name: str) -> pd.DataFrame:
    # NYCPS workbooks have title/spacing rows before the real header.
    # Header row 4 in Excel is zero-indexed as header=3 for pandas.
    df = pd.read_excel(SQR_2024, sheet_name=sheet_name, header=3)
    df = df.dropna(axis=1, how="all")
    df = df[df["DBN"].notna()]
    df["DBN"] = df["DBN"].astype(str).str.strip()
    return df


def normalize_percent(value: Any) -> float | None:
    value = clean_value(value)
    if value is None:
        return None
    if isinstance(value, str):
        if value in {"N<5", "N<15", "N/A"}:
            return None
        if value == "Above 95%":
            return 0.95
        if value.endswith("%"):
            try:
                return float(value[:-1]) / 100
            except ValueError:
                return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number > 1 and number <= 100:
        return number / 100
    return number


def normalize_number(value: Any) -> float | int | None:
    value = clean_value(value)
    if value is None or value in {"N<5", "N<15", "N/A"}:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number.is_integer():
        return int(number)
    return number


PERCENTILE_SOURCE_COLUMNS = {
    "ela_level_3_4_pct": ("Instruction and Performance", "Metric Value - Percentage of Students at Level 3 or 4, ELA", normalize_percent),
    "math_level_3_4_pct": ("Instruction and Performance", "Metric Value - Percentage of Students at Level 3 or 4, Math", normalize_percent),
    "attendance_90_pct": ("Instruction and Performance", "Metric Value - Percentage of Students with >90% Attendance", normalize_percent),
    "impact_score": ("Summary", "Impact Score", normalize_number),
    "performance_score": ("Summary", "Performance Score", normalize_number),
    "instruction_performance_score": ("Scoring", "Instruction and Performance - Score", normalize_number),
    "safety_climate_score": ("Scoring", "Safety and School Climate - Score", normalize_number),
    "relationships_families_score": ("Scoring", "Relationships with Families - Score", normalize_number),
}


def nested_value(record: dict[str, Any], path: tuple[str, ...]) -> Any:
    value: Any = record
    for key in path:
        if not isinstance(value, dict):
            return None
        value = value.get(key)
    return value


def usable_number(value: Any) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def percentile_lookup(values: list[float]) -> dict[float, float]:
    """Return share-at-or-below percentile ranks for numeric values."""
    series = pd.Series(values, dtype="float64")
    ranks = series.rank(method="max", pct=True)
    return {value: round(rank, 4) for value, rank in zip(series.tolist(), ranks.tolist())}


def load_percentile_source_values(metric_name: str, allowed_dbns: set[str]) -> dict[str, dict[str, Any]]:
    sheet_name, column_name, normalizer = PERCENTILE_SOURCE_COLUMNS[metric_name]
    df = read_sqr_sheet(sheet_name)
    values = {}
    for row in df.to_dict(orient="records"):
        dbn = clean_value(row.get("DBN"))
        if not dbn:
            continue
        dbn = str(dbn).strip()
        if dbn not in allowed_dbns:
            continue
        value = normalizer(row.get(column_name))
        if value is None:
            continue
        values[dbn] = {
            "dbn": dbn,
            "value": value,
            "district": infer_district(dbn),
            "borough": infer_borough_from_dbn(dbn),
        }
    return values


def build_percentile_features(schools: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    records = list(schools.values())
    app_school_dbns = set(schools)
    feature_rows = []

    for metric_name, metric_path in PRODUCTION_PERCENTILE_METRICS:
        source_values = load_percentile_source_values(metric_name, app_school_dbns)
        city_values = [record["value"] for record in source_values.values()]
        city_lookup = percentile_lookup(city_values)

        borough_values: dict[str, list[float]] = defaultdict(list)
        district_values: dict[str, list[float]] = defaultdict(list)
        for source_record in source_values.values():
            value = source_record["value"]
            borough = source_record.get("borough")
            district = source_record.get("district")
            if borough:
                borough_values[borough].append(value)
            if district:
                district_values[district].append(value)
        borough_lookups = {borough: percentile_lookup(values) for borough, values in borough_values.items()}
        district_lookups = {district: percentile_lookup(values) for district, values in district_values.items()}

        for school in records:
            source_record = source_values.get(school["dbn"])
            value = usable_number(nested_value(school, metric_path))
            if value is None or source_record is None:
                continue
            borough = school.get("borough")
            district = school.get("district")
            row = {
                "dbn": school["dbn"],
                "metric": metric_name,
                "raw_value": value,
                "citywide_percentile": city_lookup[value],
                "citywide_n": len(city_values),
                "district": district,
                "district_percentile": district_lookups.get(district, {}).get(value),
                "district_n": len(district_values.get(district, [])),
                "borough": borough,
                "borough_percentile": borough_lookups.get(borough, {}).get(value),
                "borough_n": len(borough_values.get(borough, [])),
                "percentile_method": "share_at_or_below",
                "percentile_population": PERCENTILE_POPULATION_LABEL,
            }
            feature_rows.append(row)
            school.setdefault("percentiles", {})[metric_name] = {
                "citywide": row["citywide_percentile"],
                "citywide_n": row["citywide_n"],
                "district": row["district_percentile"],
                "district_n": row["district_n"],
                "borough": row["borough_percentile"],
                "borough_n": row["borough_n"],
                "population": row["percentile_population"],
            }

    return feature_rows


def parse_admissions_count(text: str, noun: str) -> dict[str, Any]:
    lower = text.lower()
    result = {
        f"{noun}_estimate": None,
        f"{noun}_max": None,
        f"{noun}_precision": None,
    }
    if re.search(rf"\bno {noun}\b", lower):
        result[f"{noun}_estimate"] = 0
        result[f"{noun}_precision"] = "exact"
        return result
    if re.search(rf"\bnone (?:received|got) {noun}\b", lower):
        result[f"{noun}_estimate"] = 0
        result[f"{noun}_precision"] = "exact"
        return result
    fewer_match = re.search(rf"fewer than\s+(\d+)\s+{noun}", lower)
    if fewer_match:
        result[f"{noun}_max"] = int(fewer_match.group(1)) - 1
        result[f"{noun}_precision"] = "lt_5" if fewer_match.group(1) == "5" else "less_than"
        return result
    about_match = re.search(rf"about\s+(\d+)\s+{noun}", lower)
    if about_match:
        result[f"{noun}_estimate"] = int(about_match.group(1))
        result[f"{noun}_precision"] = "about"
        return result
    exact_match = re.search(rf"\b(\d+)\s+{noun}", lower)
    if exact_match:
        result[f"{noun}_estimate"] = int(exact_match.group(1))
        result[f"{noun}_precision"] = "exact"
    return result


def classify_priority_group(name: str) -> dict[str, Any]:
    lower = name.lower()
    if "outside" in lower and "district" in lower:
        residence_scope = "outside_district"
    elif "zone" in lower:
        residence_scope = "zone"
    elif "district" in lower:
        residence_scope = "district"
    else:
        residence_scope = "unknown"

    sibling = "sibling" in lower
    current_pre_k = "pre-k" in lower and ("current" in lower or "enrolled" in lower)
    matrix_key = None
    pre_k_priority_key = None
    if residence_scope != "unknown":
        if current_pre_k:
            pre_k_priority_key = f"{residence_scope}_pre_k_current"
        elif sibling:
            matrix_key = f"{residence_scope}_sibling"
        else:
            matrix_key = f"{residence_scope}_no_sibling"

    return {
        "residence_scope": residence_scope,
        "sibling": sibling,
        "current_pre_k": current_pre_k,
        "matrix_key": matrix_key if matrix_key in ADMISSION_MATRIX_KEYS else None,
        "pre_k_priority_key": pre_k_priority_key if pre_k_priority_key in PRE_K_PRIORITY_KEYS else None,
    }


def parse_priority_group(group: dict[str, Any]) -> dict[str, Any]:
    raw_name = clean_value(group.get("name")) or ""
    raw_description = clean_value(group.get("ge_priority_group_description")) or ""
    parsed = {
        "order": normalize_number(group.get("order")),
        "raw_name": raw_name,
        "raw_description": raw_description,
        "swd_priority_group_description": clean_value(group.get("swd_priority_group_description")),
        **classify_priority_group(raw_name),
        **parse_admissions_count(raw_description, "applicants"),
        "offers_estimate": None,
        "offers_max": None,
        "offers_precision": None,
        "offers_all": False,
        "offer_rate_estimate": None,
        "status": "parsed",
    }

    lower_description = raw_description.lower()
    if "all received offers" in lower_description:
        parsed["offers_all"] = True
        parsed["offers_precision"] = "all"
        if parsed["applicants_estimate"] is not None:
            parsed["offers_estimate"] = parsed["applicants_estimate"]
            parsed["offers_precision"] = "derived_all"
            parsed["offer_rate_estimate"] = 1.0 if parsed["applicants_estimate"] > 0 else None
    elif "none received offers" in lower_description:
        parsed["offers_estimate"] = 0
        parsed["offers_precision"] = "exact"
        if parsed["applicants_estimate"]:
            parsed["offer_rate_estimate"] = 0.0
    else:
        offer_counts = parse_admissions_count(raw_description.replace("received offers", "offers"), "offers")
        parsed.update(offer_counts)
        if parsed["offers_estimate"] is not None and parsed["applicants_estimate"]:
            parsed["offer_rate_estimate"] = round(parsed["offers_estimate"] / parsed["applicants_estimate"], 4)

    if parsed["applicants_estimate"] == 0:
        parsed["status"] = "no_applicants"
    elif not raw_description:
        parsed["status"] = "listed_no_last_year_counts"
    elif (
        parsed["applicants_estimate"] is None
        and parsed["applicants_max"] is None
        and parsed["offers_estimate"] is None
        and not parsed["offers_all"]
    ):
        parsed["status"] = "unparsed"

    return parsed


def parse_kindergarten_admissions(raw: dict[str, Any]) -> dict[str, Any] | None:
    programs = raw.get("programs") or []
    program = next((item for item in programs if item.get("program", {}).get("admission_process") == "Kindergarten"), None)
    if not program:
        return None

    school = raw.get("school") or {}
    demand = (program.get("demand_last_year") or {}).get("general_education") or {}
    priority_groups = [parse_priority_group(group) for group in program.get("program_priority_groups") or []]
    priority_groups.sort(key=lambda group: group.get("order") or 0)

    matrix = {key: None for key in ADMISSION_MATRIX_KEYS}
    pre_k_priorities = {key: None for key in PRE_K_PRIORITY_KEYS}
    for group in priority_groups:
        matrix_key = group.get("matrix_key")
        pre_k_priority_key = group.get("pre_k_priority_key")
        if matrix_key and matrix[matrix_key] is None:
            matrix[matrix_key] = group
        if pre_k_priority_key and pre_k_priorities[pre_k_priority_key] is None:
            pre_k_priorities[pre_k_priority_key] = group

    return {
        "dbn": clean_value(school.get("dbn")),
        "directory_school_id": raw.get("id"),
        "program_id": program.get("id"),
        "program_code": clean_value(program.get("program", {}).get("code")),
        "program_name": clean_value(program.get("program", {}).get("name")),
        "admission_process": clean_value(program.get("program", {}).get("admission_process")),
        "admissions_method": clean_value(program.get("admissions_method", {}).get("name")),
        "general_education": {
            "seats": normalize_number(demand.get("seats")),
            "applicants": normalize_number(demand.get("applicants")),
            "applications_per_seat": normalize_number(demand.get("applications_per_seat")),
            "all_seats_filled": clean_value(demand.get("all_seats_filled")),
            "seats_description": clean_value(demand.get("seats_description")),
        },
        "priority_groups": priority_groups,
        "matrix": matrix,
        "pre_k_priorities": pre_k_priorities,
        "raw_file": f"raw/schools/myschools/kindergarten/{school.get('dbn')}.json" if school.get("dbn") else None,
    }


def load_kindergarten_admissions() -> dict[str, dict[str, Any]]:
    admissions = {}
    if not MYSCHOOLS_KINDERGARTEN_RAW.exists():
        return admissions
    for path in MYSCHOOLS_KINDERGARTEN_RAW.glob("*.json"):
        try:
            raw = json.loads(path.read_text(encoding="utf-8-sig"))
        except json.JSONDecodeError:
            continue
        record = parse_kindergarten_admissions(raw)
        if record and record.get("dbn"):
            admissions[record["dbn"]] = record
    return admissions


def build_kindergarten_admissions_features(schools: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    admissions = load_kindergarten_admissions()
    feature_rows = []
    for dbn, admission in sorted(admissions.items()):
        if dbn not in schools:
            continue
        schools[dbn].setdefault("admissions", {})["kindergarten"] = {
            key: admission[key]
            for key in [
                "program_code",
                "program_name",
                "admission_process",
                "admissions_method",
                "general_education",
                "priority_groups",
                "matrix",
                "pre_k_priorities",
            ]
        }
        feature_rows.append(admission)
    return feature_rows


def dbn_list(raw: str | None) -> list[str]:
    """Split DBN fields while preserving shared/grade-split zone membership."""
    if not raw:
        return []
    return [part.strip() for part in str(raw).split(",") if part.strip()]


def infer_district(dbn: str) -> str | None:
    match = re.match(r"^(\d{2})", dbn or "")
    return match.group(1) if match else None


def infer_borough_from_dbn(dbn: str) -> str | None:
    borough_map = {"M": "Manhattan", "K": "Brooklyn", "Q": "Queens", "X": "Bronx", "R": "Staten Island"}
    match = re.match(r"^\d{2}([A-Z])", dbn or "")
    return borough_map.get(match.group(1)) if match else None


def web_mercator_to_lon_lat(x: float, y: float) -> tuple[float, float]:
    """Convert Web Mercator meters from the shapefile into lon/lat degrees."""
    lon = (x / 6378137.0) * 180.0 / math.pi
    lat = (2.0 * math.atan(math.exp(y / 6378137.0)) - math.pi / 2.0) * 180.0 / math.pi
    return lon, lat


def parse_dbf_records(dbf_bytes: bytes) -> list[dict[str, Any]]:
    """Parse the DBF table that travels with a shapefile.

    This is a tiny reader for this project so we do not need extra packages.
    It extracts field names and text values from each non-deleted row.
    """
    header_len = int.from_bytes(dbf_bytes[8:10], "little")
    record_len = int.from_bytes(dbf_bytes[10:12], "little")
    fields = []
    offset = 32
    while dbf_bytes[offset] != 0x0D:
        descriptor = dbf_bytes[offset : offset + 32]
        name = descriptor[:11].split(b"\x00", 1)[0].decode("ascii", errors="ignore").strip()
        length = descriptor[16]
        fields.append((name, length))
        offset += 32

    records = []
    for row_start in range(header_len, len(dbf_bytes), record_len):
        row = dbf_bytes[row_start : row_start + record_len]
        if len(row) < record_len or row[:1] == b"*":
            continue
        cursor = 1
        record = {}
        for name, length in fields:
            raw = row[cursor : cursor + length].decode("utf-8", errors="ignore").strip()
            record[name] = clean_value(raw)
            cursor += length
        records.append(record)
    return records


def parse_point_shapefile(shp_bytes: bytes) -> list[tuple[float, float]]:
    """Parse point coordinates from a shapefile.

    The school-location shapefile contains simple Point records. The coordinates
    are Web Mercator meters and get converted later.
    """
    points = []
    offset = 100
    while offset + 8 <= len(shp_bytes):
        content_words = struct.unpack(">i", shp_bytes[offset + 4 : offset + 8])[0]
        content_bytes = content_words * 2
        content_start = offset + 8
        content = shp_bytes[content_start : content_start + content_bytes]
        if len(content) >= 20:
            shape_type = struct.unpack("<i", content[:4])[0]
            if shape_type == 1:
                points.append(struct.unpack("<dd", content[4:20]))
        offset = content_start + content_bytes
    return points


def load_school_locations() -> dict[str, dict[str, Any]]:
    with zipfile.ZipFile(SCHOOL_POINTS_ZIP) as archive:
        shp_name = next(name for name in archive.namelist() if name.lower().endswith(".shp"))
        dbf_name = next(name for name in archive.namelist() if name.lower().endswith(".dbf"))
        points = parse_point_shapefile(archive.read(shp_name))
        records = parse_dbf_records(archive.read(dbf_name))

    locations = {}
    for point, record in zip(points, records):
        dbn = clean_value(record.get("ATS") or record.get("ATS_CODE") or record.get("DBN") or record.get("LOC_CODE"))
        if not dbn:
            continue
        lat = normalize_number(record.get("Latitude"))
        lon = normalize_number(record.get("Longitude"))
        if lat is None or lon is None:
            lon, lat = web_mercator_to_lon_lat(point[0], point[1])
        locations[str(dbn).strip()] = {
            "dbn": str(dbn).strip(),
            "longitude": lon,
            "latitude": lat,
            "location_name": clean_value(record.get("Name") or record.get("LOC_NAME") or record.get("NAME")),
            "address": clean_value(record.get("ADDRESS") or record.get("PRIMARY_AD")),
        }
    return locations


def load_demographics() -> dict[str, dict[str, Any]]:
    df = pd.read_excel(DEMOGRAPHICS, sheet_name="School")
    df = df[df["Year"].astype(str).str.strip() == "2024-25"]
    records = {}
    for row in df.to_dict(orient="records"):
        dbn = clean_value(row.get("DBN"))
        if not dbn:
            continue
        records[str(dbn).strip()] = {
            "total_enrollment_snapshot": normalize_number(row.get("Total Enrollment")),
            "grade_pk": normalize_number(row.get("Grade PK (Half Day & Full Day)")),
            "grade_k": normalize_number(row.get("Grade K")),
            "grade_1": normalize_number(row.get("Grade 1")),
            "grade_2": normalize_number(row.get("Grade 2")),
            "grade_3": normalize_number(row.get("Grade 3")),
            "grade_4": normalize_number(row.get("Grade 4")),
            "grade_5": normalize_number(row.get("Grade 5")),
            "percent_female": normalize_percent(row.get("% Female")),
            "percent_male": normalize_percent(row.get("% Male")),
            "percent_asian_pacific_islander": normalize_percent(row.get("% Asian and Pacific Islander")),
            "percent_black": normalize_percent(row.get("% Black")),
            "percent_hispanic": normalize_percent(row.get("% Hispanic")),
            "percent_white": normalize_percent(row.get("% White")),
            "percent_students_with_disabilities": normalize_percent(row.get("% Students with Disabilities")),
            "percent_english_language_learners": normalize_percent(row.get("% English Language Learners")),
            "economic_need_index": normalize_percent(row.get("Economic Need Index")),
        }
    return records


def build_schools() -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    # Use the school-zone DBNs as the app scope. This keeps the MVP focused on
    # elementary schools that have official catchment polygons.
    summary = read_sqr_sheet("Summary").set_index("DBN", drop=False)
    scoring = read_sqr_sheet("Scoring").set_index("DBN", drop=False)
    instruction = read_sqr_sheet("Instruction and Performance").set_index("DBN", drop=False)
    demographics = load_demographics()
    locations = load_school_locations() if SCHOOL_POINTS_ZIP.exists() else {}

    with ZONES_GEOJSON.open("r", encoding="utf-8") as handle:
        zones = json.load(handle)["features"]
    zone_dbns = {dbn for feature in zones for dbn in dbn_list(feature["properties"].get("dbn"))}

    schools: dict[str, dict[str, Any]] = {}
    for dbn in sorted(zone_dbns):
        if dbn not in summary.index:
            continue
        row = summary.loc[dbn]
        score_row = scoring.loc[dbn] if dbn in scoring.index else {}
        inst_row = instruction.loc[dbn] if dbn in instruction.index else {}
        school = {
            "dbn": dbn,
            "school_name": clean_value(row.get("School Name")),
            "school_type": clean_value(row.get("School Type")),
            "district": infer_district(dbn),
            "borough": infer_borough_from_dbn(dbn),
            "school_year": ZONE_YEAR,
            "enrollment": normalize_number(row.get("Enrollment")),
            "impact_score": normalize_number(row.get("Impact Score")),
            "performance_score": normalize_number(row.get("Performance Score")),
            "instruction_performance_rating": clean_value(row.get("Instruction and Performance - Rating")),
            "safety_climate_rating": clean_value(row.get("Safety and School Climate - Rating")),
            "relationships_families_rating": clean_value(row.get("Relationships with Families - Rating")),
            "instruction_performance_score": normalize_number(score_row.get("Instruction and Performance - Score")),
            "safety_climate_score": normalize_number(score_row.get("Safety and School Climate - Score")),
            "relationships_families_score": normalize_number(score_row.get("Relationships with Families - Score")),
            "ela_level_3_4_pct": normalize_percent(inst_row.get("Metric Value - Percentage of Students at Level 3 or 4, ELA")),
            "ela_level_3_4_n": normalize_number(inst_row.get("N count - Percentage of Students at Level 3 or 4, ELA")),
            "math_level_3_4_pct": normalize_percent(inst_row.get("Metric Value - Percentage of Students at Level 3 or 4, Math")),
            "math_level_3_4_n": normalize_number(inst_row.get("N count - Percentage of Students at Level 3 or 4, Math")),
            "attendance_90_pct": normalize_percent(inst_row.get("Metric Value - Percentage of Students with >90% Attendance")),
            "attendance_90_n": normalize_number(inst_row.get("N count - Percentage of Students with >90% Attendance")),
            "average_student_attendance": normalize_percent(row.get("Average Student Attendance")),
            "demographics": demographics.get(dbn, {}),
            "location": {
                "latitude": locations.get(dbn, {}).get("latitude"),
                "longitude": locations.get(dbn, {}).get("longitude"),
                "address": locations.get(dbn, {}).get("address"),
            },
            "sources": [
                "202425-ems-sqr-results.xlsx",
                "demographic-snapshot-2020-21-to-2024-25-public.xlsx",
                "school-point-locations.zip",
            ],
        }
        schools[dbn] = school

    report = {
        "school_records": len(schools),
        "zone_dbns": len(zone_dbns),
        "school_locations_available": len(locations),
        "schools_with_locations": sum(
            1
            for school in schools.values()
            if school["location"]["latitude"] is not None and school["location"]["longitude"] is not None
        ),
        "zone_dbns_without_sqr_summary": sorted(zone_dbns - set(summary.index)),
        "missing_school_name": [dbn for dbn, school in schools.items() if not school["school_name"]],
        "target_school": schools.get(TARGET_DBN),
    }
    return schools, report


def ring_contains_point(point: tuple[float, float], ring: list[list[float]]) -> bool:
    # Ray-casting point-in-polygon test. Coordinates are lon/lat pairs, so the
    # point is passed as (longitude, latitude). This avoids adding GIS packages
    # while keeping the algorithm readable for the MVP.
    x, y = point
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        crosses = (yi > y) != (yj > y)
        if crosses:
            x_intersect = (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi
            if x < x_intersect:
                inside = not inside
        j = i
    return inside


def multipolygon_contains_point(point: tuple[float, float], coordinates: list[Any]) -> bool:
    # GeoJSON MultiPolygon shape:
    # [ polygon [ ring [ [lon, lat], ... ], optional_hole, ... ], ... ]
    # A point is inside a polygon shell unless it falls inside one of its holes.
    for polygon in coordinates:
        if not polygon:
            continue
        shell = polygon[0]
        if not ring_contains_point(point, shell):
            continue
        holes = polygon[1:]
        if any(ring_contains_point(point, hole) for hole in holes):
            continue
        return True
    return False


def bbox_for_coordinates(coordinates: list[Any]) -> tuple[float, float, float, float]:
    # Bounding boxes let us skip most expensive polygon checks. A listing can
    # only be inside a zone if it is inside the zone's rectangular bounds first.
    xs, ys = [], []
    for polygon in coordinates:
        for ring in polygon:
            for x, y in ring:
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def bbox_contains(point: tuple[float, float], bbox: tuple[float, float, float, float]) -> bool:
    x, y = point
    min_x, min_y, max_x, max_y = bbox
    return min_x <= x <= max_x and min_y <= y <= max_y


def build_zones(schools: dict[str, dict[str, Any]]) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any]]:
    with ZONES_GEOJSON.open("r", encoding="utf-8") as handle:
        geojson = json.load(handle)

    canonical_features = []
    multi_dbn_features = 0
    for index, feature in enumerate(geojson["features"], start=1):
        props = feature.get("properties", {})
        raw_dbn = clean_value(props.get("dbn"))
        dbns = dbn_list(raw_dbn)
        if len(dbns) > 1:
            multi_dbn_features += 1
        # Shared or grade-split zones can contain several DBNs. Preserve both
        # the raw field and parsed list so the app can display a caution.
        matched_schools = [
            {"dbn": dbn, "school_name": schools.get(dbn, {}).get("school_name")}
            for dbn in dbns
        ]
        canonical_features.append(
            {
                "type": "Feature",
                "geometry": feature["geometry"],
                "properties": {
                    "zone_id": f"elementary-{ZONE_YEAR}-{index:04d}",
                    "zone_year": ZONE_YEAR,
                    "dbn_raw": raw_dbn,
                    "dbn_list": dbns,
                    "primary_dbn": dbns[0] if dbns else None,
                    "matched_schools": matched_schools,
                    "label": clean_value(props.get("label")),
                    "schooldist": clean_value(props.get("schooldist")),
                    "boro": clean_value(props.get("boro")),
                    "remarks": clean_value(props.get("remarks")),
                    "shape_area": normalize_number(props.get("shape_area")),
                    "shape_leng": normalize_number(props.get("shape_leng")),
                },
            }
        )

    canonical_geojson = {
        "type": "FeatureCollection",
        "features": canonical_features,
        "crs": geojson.get("crs"),
    }
    zones_for_matching = [
        {
            "zone_id": feature["properties"]["zone_id"],
            "dbn_list": feature["properties"]["dbn_list"],
            "bbox": bbox_for_coordinates(feature["geometry"]["coordinates"]),
            "coordinates": feature["geometry"]["coordinates"],
            "remarks": feature["properties"].get("remarks"),
        }
        for feature in canonical_features
    ]
    report = {
        "zone_features": len(canonical_features),
        "multi_dbn_zone_features": multi_dbn_features,
        "missing_geometry": [feature["properties"]["zone_id"] for feature in canonical_features if not feature.get("geometry")],
        "target_zone_features": [
            feature["properties"]["zone_id"]
            for feature in canonical_features
            if TARGET_DBN in feature["properties"]["dbn_list"]
        ],
    }
    return canonical_geojson, zones_for_matching, report


def load_listings() -> list[dict[str, Any]]:
    listings = []
    with LISTINGS_JSONL.open("r", encoding="utf-8") as handle:
        for line in handle:
            if line.strip():
                listings.append(json.loads(line))
    return listings


def app_listing(listing: dict[str, Any]) -> dict[str, Any]:
    address = listing["address"]
    unit = listing["unit"]
    pricing = listing["pricing"]
    source = listing["source"]
    return {
        "canonical_listing_id": listing["canonical_listing_id"],
        "source_listing_id": source.get("listing_id"),
        "source_url": source.get("url"),
        "address": address.get("street"),
        "unit": address.get("unit"),
        "neighborhood": address.get("neighborhood"),
        "borough": address.get("borough"),
        "zip_code": address.get("zip_code"),
        "latitude": listing["location"].get("latitude"),
        "longitude": listing["location"].get("longitude"),
        "price": pricing.get("price"),
        "bedrooms": unit.get("bedrooms"),
        "bathrooms": unit.get("bathrooms"),
        "sqft": unit.get("sqft"),
        "building_type": unit.get("building_type"),
        "raw_file": source.get("raw_file"),
        "raw_row_number": source.get("raw_row_number"),
    }


def build_matches(
    listings: list[dict[str, Any]],
    zones_for_matching: list[dict[str, Any]],
    schools: dict[str, dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, list[dict[str, Any]]], dict[str, Any]]:
    matches = []
    listings_by_school: dict[str, list[dict[str, Any]]] = defaultdict(list)
    usable_coordinate_count = 0

    for listing in listings:
        lat = listing["location"].get("latitude")
        lon = listing["location"].get("longitude")
        if lat is None or lon is None:
            continue
        usable_coordinate_count += 1
        point = (float(lon), float(lat))
        for zone in zones_for_matching:
            # Fast reject first, exact polygon test second.
            if not bbox_contains(point, zone["bbox"]):
                continue
            if not multipolygon_contains_point(point, zone["coordinates"]):
                continue
            boundary_status = "shared_or_grade_split" if len(zone["dbn_list"]) > 1 or zone.get("remarks") else "standard"
            for dbn in zone["dbn_list"]:
                school = schools.get(dbn)
                school_name = school["school_name"] if school else None
                match = {
                    "canonical_listing_id": listing["canonical_listing_id"],
                    "dbn": dbn,
                    "school_name": school_name,
                    "zone_id": zone["zone_id"],
                    "zone_year": ZONE_YEAR,
                    "match_method": "point_in_polygon",
                    "boundary_status": boundary_status,
                }
                matches.append(match)
                if school:
                    listings_by_school[dbn].append(app_listing(listing))

    for dbn, school_listings in listings_by_school.items():
        # No scoring yet. Keep the first MVP predictable by sorting by rent.
        school_listings.sort(key=lambda item: (item["price"] is None, item["price"] or 0, item["bedrooms"] or 0))

    report = {
        "listings_input": len(listings),
        "listings_with_usable_coordinates": usable_coordinate_count,
        "match_rows": len(matches),
        "schools_with_listings": len(listings_by_school),
        "target_school_listing_count": len(listings_by_school.get(TARGET_DBN, [])),
    }
    return matches, dict(listings_by_school), report


def write_jsonl(path: Path, records: list[dict[str, Any]]) -> None:
    path.write_text("\n".join(json.dumps(record, ensure_ascii=False) for record in records) + "\n", encoding="utf-8")


def write_csv(path: Path, records: list[dict[str, Any]]) -> None:
    if not records:
        path.write_text("", encoding="utf-8")
        return
    headers = list(records[0].keys())
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=headers)
        writer.writeheader()
        writer.writerows(records)


def copy_app_data() -> None:
    # Vite serves app/public/* at the web root, so app/public/data mirrors
    # data/app. The source of truth remains data/app.
    APP_PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    for name in ["elementary_zones.geojson", "schools.json", "listings_by_school.json", "school_locations.json"]:
        source = APP_DATA / name
        target = APP_PUBLIC_DATA / name
        target.write_bytes(source.read_bytes())


def main() -> None:
    for directory in [CANONICAL_SCHOOLS, CANONICAL_ZONES, FEATURE_MATCHES, FEATURE_SCHOOL_METRICS, FEATURE_SCHOOL_ADMISSIONS, APP_DATA]:
        directory.mkdir(parents=True, exist_ok=True)

    generated_at = datetime.now(timezone.utc).isoformat()
    schools, school_report = build_schools()
    school_records = list(schools.values())
    write_jsonl(CANONICAL_SCHOOLS / "schools.jsonl", school_records)
    (CANONICAL_SCHOOLS / "schools.json").write_text(json.dumps(school_records, indent=2, ensure_ascii=False), encoding="utf-8")

    percentile_rows = build_percentile_features(schools)
    kindergarten_admissions_rows = build_kindergarten_admissions_features(schools)
    zones_geojson, zones_for_matching, zone_report = build_zones(schools)
    listings = load_listings()
    matches, listings_by_school, match_report = build_matches(listings, zones_for_matching, schools)

    (CANONICAL_ZONES / "elementary_zones.geojson").write_text(json.dumps(zones_geojson, ensure_ascii=False), encoding="utf-8")
    write_jsonl(CANONICAL_ZONES / "elementary_zones.jsonl", zones_geojson["features"])
    write_jsonl(FEATURE_MATCHES / "elementary_listing_matches.jsonl", matches)
    write_csv(FEATURE_MATCHES / "elementary_listing_matches.csv", matches)
    write_jsonl(FEATURE_SCHOOL_METRICS / "school_metric_percentiles.jsonl", percentile_rows)
    write_jsonl(FEATURE_SCHOOL_ADMISSIONS / "kindergarten_admissions.jsonl", kindergarten_admissions_rows)

    (APP_DATA / "schools.json").write_text(json.dumps(school_records, ensure_ascii=False), encoding="utf-8")
    (APP_DATA / "elementary_zones.geojson").write_text(json.dumps(zones_geojson, ensure_ascii=False), encoding="utf-8")
    (APP_DATA / "listings_by_school.json").write_text(json.dumps(listings_by_school, ensure_ascii=False), encoding="utf-8")
    # Keep browser marker data small and purpose-built. The fuller school
    # profile stays in schools.json for the side panel.
    (APP_DATA / "school_locations.json").write_text(
        json.dumps(
            {
                school["dbn"]: {
                    "dbn": school["dbn"],
                    "school_name": school["school_name"],
                    "latitude": school["location"]["latitude"],
                    "longitude": school["location"]["longitude"],
                    "address": school["location"]["address"],
                }
                for school in school_records
                if school["location"]["latitude"] is not None and school["location"]["longitude"] is not None
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    manifest = {
        "generated_at": generated_at,
        "scope": "NYC elementary school zones",
        "sources": {
            "school_quality": str(SQR_2024.relative_to(ROOT)),
            "demographics": str(DEMOGRAPHICS.relative_to(ROOT)),
            "zones": str(ZONES_GEOJSON.relative_to(ROOT)),
            "school_locations": str(SCHOOL_POINTS_ZIP.relative_to(ROOT)),
            "listings": str(LISTINGS_JSONL.relative_to(ROOT)),
        },
        "outputs": {
            "schools": "data/canonical/schools/schools.jsonl",
            "zones": "data/canonical/school-zones/elementary_zones.geojson",
            "matches": "data/features/listing_school_matches/elementary_listing_matches.jsonl",
            "school_metric_percentiles": "data/features/school_metric_percentiles/school_metric_percentiles.jsonl",
            "kindergarten_admissions": "data/features/school_admissions/kindergarten_admissions.jsonl",
            "app_data": "data/app",
        },
    }
    target_admissions = school_report["target_school"].get("admissions", {}).get("kindergarten") if school_report["target_school"] else None
    target_matrix = target_admissions.get("matrix", {}) if target_admissions else {}
    validation_report = {
        "generated_at": generated_at,
        "schools": school_report,
        "zones": zone_report,
        "matches": match_report,
        "school_metric_percentiles": {
            "metrics": [metric_name for metric_name, _ in PRODUCTION_PERCENTILE_METRICS],
            "feature_rows": len(percentile_rows),
        },
        "kindergarten_admissions": {
            "feature_rows": len(kindergarten_admissions_rows),
            "raw_cache_files": len(list(MYSCHOOLS_KINDERGARTEN_RAW.glob("*.json"))) if MYSCHOOLS_KINDERGARTEN_RAW.exists() else 0,
            "schools_with_kindergarten_admissions": sum(
                1 for school in schools.values() if school.get("admissions", {}).get("kindergarten")
            ),
        },
        "checks": {
            "all_school_records_have_dbn_and_name": not school_report["missing_school_name"],
            "target_school_exists": school_report["target_school"] is not None,
            "target_school_has_percentiles": (
                school_report["target_school"] is not None
                and all(
                    metric_name in school_report["target_school"].get("percentiles", {})
                    for metric_name, _ in PRODUCTION_PERCENTILE_METRICS
                    if school_report["target_school"].get(metric_name) is not None
                )
            ),
            "target_school_has_kindergarten_admissions": target_admissions is not None,
            "target_school_kindergarten_seats_match_myschools": (
                target_admissions is not None
                and target_admissions["general_education"].get("seats") == 100
                and target_admissions["general_education"].get("applicants") == 361
                and target_admissions["general_education"].get("all_seats_filled") is True
            ),
            "target_school_kindergarten_matrix_has_core_cells": (
                target_admissions is not None
                and all(target_matrix.get(key) for key in ADMISSION_MATRIX_KEYS)
            ),
            "target_school_kindergarten_district_no_sibling_parsed": (
                target_admissions is not None
                and target_matrix.get("district_no_sibling", {}).get("applicants_estimate") == 210
                and target_matrix.get("district_no_sibling", {}).get("offers_estimate") == 15
            ),
            "target_school_rounded_values_match_dashboard": (
                school_report["target_school"] is not None
                and round((school_report["target_school"].get("ela_level_3_4_pct") or 0) * 100) == 86
                and round((school_report["target_school"].get("math_level_3_4_pct") or 0) * 100) == 87
                and round((school_report["target_school"].get("attendance_90_pct") or 0) * 100) == 90
            ),
            "target_zone_has_exactly_one_feature": len(zone_report["target_zone_features"]) == 1,
            "all_listings_have_usable_coordinates": match_report["listings_with_usable_coordinates"] == match_report["listings_input"],
        },
    }
    (CANONICAL_SCHOOLS / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    (CANONICAL_SCHOOLS / "validation_report.json").write_text(json.dumps(validation_report, indent=2, ensure_ascii=False), encoding="utf-8")
    (CANONICAL_ZONES / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    (CANONICAL_ZONES / "validation_report.json").write_text(json.dumps(validation_report, indent=2, ensure_ascii=False), encoding="utf-8")
    (FEATURE_MATCHES / "validation_report.json").write_text(json.dumps(validation_report, indent=2, ensure_ascii=False), encoding="utf-8")
    (FEATURE_SCHOOL_METRICS / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    (FEATURE_SCHOOL_METRICS / "validation_report.json").write_text(
        json.dumps(validation_report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    (FEATURE_SCHOOL_ADMISSIONS / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    (FEATURE_SCHOOL_ADMISSIONS / "validation_report.json").write_text(
        json.dumps(validation_report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    copy_app_data()
    print(json.dumps(validation_report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
