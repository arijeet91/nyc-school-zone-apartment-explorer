from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from pathlib import Path


ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
APP_SCHOOLS = ROOT / "data/app/schools.json"
RAW_DIR = ROOT / "raw/schools/myschools/kindergarten"
ENDPOINT = "https://www.myschools.nyc/en/api/v2/schools/process/4/{dbn}/"


def app_dbns() -> list[str]:
    schools = json.loads(APP_SCHOOLS.read_text(encoding="utf-8"))
    return sorted(school["dbn"] for school in schools if school.get("dbn"))


def fetch(dbn: str, timeout: int) -> bytes:
    request = urllib.request.Request(
        ENDPOINT.format(dbn=dbn),
        headers={
            "Accept": "application/json",
            "User-Agent": "real-estate-school-admissions-cache/1.0",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def main() -> None:
    parser = argparse.ArgumentParser(description="Cache MySchools kindergarten JSON by DBN.")
    parser.add_argument("--refresh", action="store_true", help="Refetch files that already exist.")
    parser.add_argument("--limit", type=int, default=None, help="Fetch only the first N DBNs for testing.")
    parser.add_argument("--sleep", type=float, default=0.05, help="Delay between requests.")
    parser.add_argument("--timeout", type=int, default=30, help="Request timeout in seconds.")
    args = parser.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    dbns = app_dbns()
    if args.limit is not None:
        dbns = dbns[: args.limit]

    fetched = 0
    skipped = 0
    failed = []
    for dbn in dbns:
        target = RAW_DIR / f"{dbn}.json"
        if target.exists() and not args.refresh:
            skipped += 1
            continue
        try:
            payload = fetch(dbn, args.timeout)
            json.loads(payload.decode("utf-8-sig"))
            target.write_bytes(payload)
            fetched += 1
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            failed.append({"dbn": dbn, "error": str(exc)})
        time.sleep(args.sleep)

    print(
        json.dumps(
            {
                "fetched": fetched,
                "skipped": skipped,
                "failed": failed,
                "raw_dir": str(RAW_DIR.relative_to(ROOT)),
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
