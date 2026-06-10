from pathlib import Path
import json
import openpyxl

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
FILES = [
    ROOT / "raw" / "schools" / "nycps" / "demographics" / "demographic-snapshot-2020-21-to-2024-25-public.xlsx",
    ROOT / "raw" / "schools" / "nycps" / "test-results" / "school-ela-results-2018-2025-public.xlsx",
    ROOT / "raw" / "schools" / "nycps" / "test-results" / "school-math-results-2018-2025-public.xlsx",
]
OUTPUT_DIR = ROOT / "analysis" / "school-quality"


def first_nonempty_rows(sheet, limit=5):
    rows = []
    for idx, row in enumerate(sheet.iter_rows(values_only=True), start=1):
        values = list(row)
        if any(value is not None for value in values):
            rows.append({"row": idx, "values": values[:25]})
        if len(rows) >= limit:
            break
    return rows


summary = {}
for file_path in FILES:
    workbook = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    summary[file_path.name] = []
    for sheet_name in workbook.sheetnames:
        sheet = workbook[sheet_name]
        summary[file_path.name].append(
            {
                "sheet": sheet_name,
                "max_row": sheet.max_row,
                "max_column": sheet.max_column,
                "first_nonempty_rows": first_nonempty_rows(sheet),
            }
        )

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
output_path = OUTPUT_DIR / "supporting_school_workbooks_inspection.json"
output_path.write_text(json.dumps(summary, indent=2, default=str), encoding="utf-8")

for file_name, sheets in summary.items():
    print(file_name)
    for sheet in sheets:
        print(f"  {sheet['sheet']}: {sheet['max_row']} rows x {sheet['max_column']} cols")
    print()

print(output_path)
