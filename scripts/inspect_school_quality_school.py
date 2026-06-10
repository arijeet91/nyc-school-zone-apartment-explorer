from pathlib import Path
import json
import openpyxl

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
FILE_PATH = ROOT / "raw" / "schools" / "nycps" / "school-quality" / "2024-25" / "202425-ems-sqr-results.xlsx"
OUTPUT_DIR = ROOT / "analysis" / "school-quality"
TARGET_DBN = "03M009"


def clean(value):
    if value is None or value == "":
        return None
    return value


workbook = openpyxl.load_workbook(FILE_PATH, read_only=True, data_only=True)
school = {}

for sheet_name in workbook.sheetnames:
    sheet = workbook[sheet_name]
    headers = [cell.value for cell in sheet[4]]
    for row in sheet.iter_rows(min_row=6, values_only=True):
        if len(row) >= 4 and row[3] == TARGET_DBN:
            values = {}
            for header, value in zip(headers, row):
                if header is None or str(header).strip() == "":
                    continue
                value = clean(value)
                if value is not None:
                    values[str(header).strip()] = value
            school[sheet_name] = values
            break

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
output_path = OUTPUT_DIR / f"{TARGET_DBN}_2024_25_school_quality_values.json"
output_path.write_text(json.dumps(school, indent=2, default=str), encoding="utf-8")

print(json.dumps({
    "dbn": TARGET_DBN,
    "sheets_found": list(school.keys()),
    "nonempty_fields_by_sheet": {sheet: len(values) for sheet, values in school.items()},
    "output": str(output_path),
}, indent=2))
