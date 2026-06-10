from pathlib import Path
import json
import openpyxl

ROOT = Path(r"C:\Users\rache\OneDrive\Documents\Real Estate")
FILES = [
    ROOT / "raw" / "schools" / "nycps" / "school-quality" / "2024-25" / "202425-ems-sqr-results.xlsx",
    ROOT / "raw" / "schools" / "nycps" / "school-quality" / "2023-24" / "202324-ems-sqr-results.xlsx",
]


def row_values(sheet, row_idx):
    return [cell.value for cell in sheet[row_idx]]


def first_nonempty_rows(sheet, limit=8):
    rows = []
    for idx, row in enumerate(sheet.iter_rows(values_only=True), start=1):
        values = list(row)
        if any(value is not None for value in values):
            rows.append({"row": idx, "values": values[:20]})
        if len(rows) >= limit:
            break
    return rows


summary = {}
for file_path in FILES:
    workbook = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
    file_summary = []
    for sheet_name in workbook.sheetnames:
        sheet = workbook[sheet_name]
        file_summary.append(
            {
                "sheet": sheet_name,
                "max_row": sheet.max_row,
                "max_column": sheet.max_column,
                "first_nonempty_rows": first_nonempty_rows(sheet),
            }
        )
    summary[file_path.name] = file_summary

print(json.dumps(summary, indent=2, default=str))
