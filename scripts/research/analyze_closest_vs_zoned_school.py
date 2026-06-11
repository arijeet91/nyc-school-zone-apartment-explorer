from __future__ import annotations

import csv
import json
import math
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from statistics import median
from typing import Any


ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")

LISTINGS_CSV = ROOT / "data/canonical/listings/nyc_app_eligible_listings.csv"
MATCHES_CSV = ROOT / "data/features/listing_school_matches/elementary_listing_matches.csv"
SCHOOLS_JSONL = ROOT / "data/canonical/schools/schools.jsonl"
OUTPUT_DIR = ROOT / "analysis/closest-vs-zoned-school"

EARTH_RADIUS_MILES = 3958.7613


def clean_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def haversine_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    dlat = lat2_rad - lat1_rad
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(math.sqrt(a))


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def read_schools(path: Path) -> dict[str, dict[str, Any]]:
    schools = {}
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            record = json.loads(line)
            location = record.get("location") or {}
            lat = clean_float(location.get("latitude"))
            lon = clean_float(location.get("longitude"))
            if lat is None or lon is None:
                continue
            schools[record["dbn"]] = {
                "dbn": record["dbn"],
                "school_name": record.get("school_name"),
                "district": record.get("district"),
                "borough": record.get("borough"),
                "latitude": lat,
                "longitude": lon,
            }
    return schools


def quantiles(values: list[float]) -> dict[str, float | None]:
    if not values:
        return {"median": None, "p75": None, "p90": None}
    ordered = sorted(values)

    def pct(p: float) -> float:
        index = (len(ordered) - 1) * p
        lower = math.floor(index)
        upper = math.ceil(index)
        if lower == upper:
            return ordered[int(index)]
        return ordered[lower] + (ordered[upper] - ordered[lower]) * (index - lower)

    return {"median": median(ordered), "p75": pct(0.75), "p90": pct(0.9)}


def summarize(rows: list[dict[str, Any]], group_field: str, min_n: int = 20) -> list[dict[str, Any]]:
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        key = row.get(group_field) or "Unknown"
        groups[key].append(row)

    summary = []
    for key, items in groups.items():
        if len(items) < min_n:
            continue
        mismatch_items = [item for item in items if item["closest_school_is_not_zoned"]]
        distance_gaps = [item["zoned_minus_closest_miles"] for item in mismatch_items]
        closest_distances = [item["closest_school_distance_miles"] for item in items]
        zoned_distances = [item["zoned_school_distance_miles"] for item in items]
        gap_quantiles = quantiles(distance_gaps)
        summary.append(
            {
                group_field: key,
                "listings": len(items),
                "not_zoned_count": len(mismatch_items),
                "not_zoned_rate": round(len(mismatch_items) / len(items), 4),
                "median_closest_distance_miles": round(median(closest_distances), 4),
                "median_zoned_distance_miles": round(median(zoned_distances), 4),
                "median_extra_distance_when_not_zoned_miles": (
                    round(gap_quantiles["median"], 4) if gap_quantiles["median"] is not None else None
                ),
                "p75_extra_distance_when_not_zoned_miles": (
                    round(gap_quantiles["p75"], 4) if gap_quantiles["p75"] is not None else None
                ),
                "p90_extra_distance_when_not_zoned_miles": (
                    round(gap_quantiles["p90"], 4) if gap_quantiles["p90"] is not None else None
                ),
            }
        )
    summary.sort(key=lambda row: (row["not_zoned_rate"], row["listings"]), reverse=True)
    return summary


def main() -> None:
    listings = read_csv(LISTINGS_CSV)
    matches = read_csv(MATCHES_CSV)
    schools = read_schools(SCHOOLS_JSONL)

    matches_by_listing: dict[str, list[dict[str, str]]] = defaultdict(list)
    for match in matches:
        if match.get("dbn") in schools:
            matches_by_listing[match["canonical_listing_id"]].append(match)

    school_records = list(schools.values())
    detail_rows: list[dict[str, Any]] = []
    skipped_missing_zone = 0

    for listing in listings:
        listing_id = listing["canonical_listing_id"]
        lat = clean_float(listing.get("latitude"))
        lon = clean_float(listing.get("longitude"))
        if lat is None or lon is None:
            continue
        zoned_matches = matches_by_listing.get(listing_id, [])
        if not zoned_matches:
            skipped_missing_zone += 1
            continue

        nearest_school = min(
            school_records,
            key=lambda school: haversine_miles(lat, lon, school["latitude"], school["longitude"]),
        )
        nearest_distance = haversine_miles(lat, lon, nearest_school["latitude"], nearest_school["longitude"])

        zoned_candidates = []
        for match in zoned_matches:
            school = schools[match["dbn"]]
            distance = haversine_miles(lat, lon, school["latitude"], school["longitude"])
            zoned_candidates.append((distance, school, match))
        zoned_distance, closest_zoned_school, closest_zoned_match = min(zoned_candidates, key=lambda item: item[0])
        zoned_dbns = sorted({match["dbn"] for match in zoned_matches})
        closest_is_zoned = nearest_school["dbn"] in zoned_dbns

        detail_rows.append(
            {
                "canonical_listing_id": listing_id,
                "source_listing_id": listing.get("source_listing_id"),
                "source_url": listing.get("source_url"),
                "street": listing.get("street"),
                "unit": listing.get("unit"),
                "neighborhood": listing.get("neighborhood") or "Unknown",
                "borough": listing.get("borough") or "Unknown",
                "zip_code": listing.get("zip_code"),
                "latitude": lat,
                "longitude": lon,
                "price": clean_float(listing.get("price")),
                "bedrooms": clean_float(listing.get("bedrooms")),
                "closest_school_dbn": nearest_school["dbn"],
                "closest_school_name": nearest_school["school_name"],
                "closest_school_distance_miles": round(nearest_distance, 4),
                "zoned_school_dbn": closest_zoned_school["dbn"],
                "zoned_school_name": closest_zoned_school["school_name"],
                "zoned_school_distance_miles": round(zoned_distance, 4),
                "zoned_dbns": "|".join(zoned_dbns),
                "zone_id": closest_zoned_match.get("zone_id"),
                "boundary_status": closest_zoned_match.get("boundary_status"),
                "closest_school_is_not_zoned": not closest_is_zoned,
                "zoned_minus_closest_miles": round(zoned_distance - nearest_distance, 4),
            }
        )

    overall_mismatches = [row for row in detail_rows if row["closest_school_is_not_zoned"]]
    overall_gap_quantiles = quantiles([row["zoned_minus_closest_miles"] for row in overall_mismatches])

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "methodology": {
            "unit": "NYC app-eligible rental listing with official 2024-25 elementary zone match",
            "closest_school_definition": "Nearest canonical NYC elementary school by straight-line haversine distance.",
            "zoned_school_definition": "Nearest school among the listing's point-in-polygon official elementary zone DBNs.",
            "multi_dbn_zone_handling": "A listing is counted as closest-is-zoned when the nearest school is any DBN in its zone.",
        },
        "inputs": {
            "listings_csv": str(LISTINGS_CSV.relative_to(ROOT)),
            "matches_csv": str(MATCHES_CSV.relative_to(ROOT)),
            "schools_jsonl": str(SCHOOLS_JSONL.relative_to(ROOT)),
        },
        "counts": {
            "app_eligible_listings": len(listings),
            "school_zone_match_rows": len(matches),
            "listings_with_zoned_school": len(detail_rows),
            "listings_skipped_missing_zone": skipped_missing_zone,
            "schools_with_locations": len(schools),
            "closest_school_not_zoned_count": len(overall_mismatches),
            "closest_school_not_zoned_rate": round(len(overall_mismatches) / len(detail_rows), 4) if detail_rows else None,
        },
        "distance_miles": {
            "median_closest_school": round(median([row["closest_school_distance_miles"] for row in detail_rows]), 4),
            "median_zoned_school": round(median([row["zoned_school_distance_miles"] for row in detail_rows]), 4),
            "median_extra_when_not_zoned": (
                round(overall_gap_quantiles["median"], 4) if overall_gap_quantiles["median"] is not None else None
            ),
            "p75_extra_when_not_zoned": (
                round(overall_gap_quantiles["p75"], 4) if overall_gap_quantiles["p75"] is not None else None
            ),
            "p90_extra_when_not_zoned": (
                round(overall_gap_quantiles["p90"], 4) if overall_gap_quantiles["p90"] is not None else None
            ),
        },
        "by_borough": summarize(detail_rows, "borough", min_n=20),
        "by_neighborhood": summarize(detail_rows, "neighborhood", min_n=30),
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    detail_path = OUTPUT_DIR / "listing_closest_vs_zoned_school.csv"
    summary_path = OUTPUT_DIR / "summary.json"
    neighborhood_path = OUTPUT_DIR / "neighborhood_summary.csv"
    borough_path = OUTPUT_DIR / "borough_summary.csv"

    with detail_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(detail_rows[0].keys()))
        writer.writeheader()
        writer.writerows(detail_rows)

    summary_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    for path, rows in [(neighborhood_path, summary["by_neighborhood"]), (borough_path, summary["by_borough"])]:
        with path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)

    print(json.dumps(summary["counts"], indent=2))
    print(json.dumps(summary["distance_miles"], indent=2))
    print(f"Wrote {detail_path.relative_to(ROOT)}")
    print(f"Wrote {summary_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
