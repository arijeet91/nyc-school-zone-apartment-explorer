from pathlib import Path
import json
import openpyxl

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
WORKBOOKS = {
    "2024-25": ROOT / "raw" / "schools" / "nycps" / "school-quality" / "2024-25" / "202425-ems-sqr-results.xlsx",
    "2023-24": ROOT / "raw" / "schools" / "nycps" / "school-quality" / "2023-24" / "202324-ems-sqr-results.xlsx",
}
OUTPUT_DIR = ROOT / "analysis" / "school-quality"


def clean_headers(row):
    headers = []
    for index, value in enumerate(row, start=1):
        if index < 4:
            continue
        if value is None or str(value).strip() == "":
            continue
        headers.append(str(value).strip())
    return headers


schema = {}
for year, file_path in WORKBOOKS.items():
    workbook = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    schema[year] = {}
    for sheet_name in workbook.sheetnames:
        sheet = workbook[sheet_name]
        headers = clean_headers([cell.value for cell in sheet[4]])
        schema[year][sheet_name] = {
            "field_count": len(headers),
            "fields": headers,
        }

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
schema_path = OUTPUT_DIR / "school_quality_schema.json"
schema_path.write_text(json.dumps(schema, indent=2), encoding="utf-8")

for year, sheets in schema.items():
    print(year)
    for sheet_name, info in sheets.items():
        print(f"  {sheet_name}: {info['field_count']} fields")
    print()

print(schema_path)
