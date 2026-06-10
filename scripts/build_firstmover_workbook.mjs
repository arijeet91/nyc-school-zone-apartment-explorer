import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = "C:/Users/rache/OneDrive/Documents/Real Estate";
const csvPath = path.join(root, "raw/listings/firstmover/2026-03.csv");
const outputPath = path.join(root, "outputs/firstmover-listings/firstmover_2026_03_listings_analysis.xlsx");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function boolish(value) {
  if (value === null || value === undefined || value === "") return null;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) return true;
  if (["false", "0", "no", "n"].includes(normalized)) return false;
  return value;
}

function pct(numerator, denominator) {
  if (!denominator) return 0;
  return numerator / denominator;
}

function average(values) {
  const clean = values.filter((value) => Number.isFinite(value));
  if (!clean.length) return null;
  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

function median(values) {
  const clean = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!clean.length) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}

function groupCounts(records, key) {
  const counts = new Map();
  for (const record of records) {
    const raw = record[key] ?? "";
    const value = raw === "" ? "(blank)" : raw;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function groupMetrics(records, key) {
  const groups = new Map();
  for (const record of records) {
    const raw = record[key] ?? "";
    const value = raw === "" ? "(blank)" : raw;
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(record);
  }

  return [...groups.entries()]
    .map(([name, items]) => {
      const prices = items.map((item) => num(item.price));
      const netPrices = items.map((item) => num(item.net_effective_price));
      const noFeeCount = items.filter((item) => boolish(item.no_fee) === true).length;
      const coordinateCount = items.filter((item) => num(item.latitude) !== null && num(item.longitude) !== null).length;
      return [
        name,
        items.length,
        median(prices),
        average(prices),
        median(netPrices),
        noFeeCount,
        pct(noFeeCount, items.length),
        coordinateCount,
        pct(coordinateCount, items.length),
      ];
    })
    .sort((a, b) => b[1] - a[1]);
}

function setHeader(range) {
  range.format = {
    fill: "#1F4E5F",
    font: { bold: true, color: "#FFFFFF" },
    wrapText: true,
  };
}

const csvText = await fs.readFile(csvPath, "utf8");
const hash = createHash("sha256").update(csvText).digest("hex").toUpperCase();
const rows = parseCsv(csvText);
const headers = rows[0];
const dataRows = rows.slice(1).filter((row) => row.length > 1);
const records = dataRows.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])));
const nyRecords = records.filter((record) => record.state === "NY");
const njRecords = records.filter((record) => record.state === "NJ");
const coordinateRecords = records.filter((record) => num(record.latitude) !== null && num(record.longitude) !== null);

const workbook = Workbook.create();

const summary = workbook.worksheets.add("Summary");
summary.showGridLines = false;
summary.getRange("A1:H1").merge();
summary.getRange("A1").values = [["FirstMover March 2026 Listings"]];
summary.getRange("A1").format = {
  fill: "#17324D",
  font: { bold: true, color: "#FFFFFF", size: 16 },
};

summary.getRange("A3:B12").values = [
  ["Metric", "Value"],
  ["Source", "FirstMover Open Data Project"],
  ["Snapshot", "March 2026"],
  ["Raw file", "raw/listings/firstmover/2026-03.csv"],
  ["Parsed listing records", records.length],
  ["Header columns", headers.length],
  ["NY records", nyRecords.length],
  ["NJ records", njRecords.length],
  ["Records with coordinates", coordinateRecords.length],
  ["SHA-256", hash],
];
setHeader(summary.getRange("A3:B3"));
summary.getRange("B7:B9").format.numberFormat = "#,##0";
summary.getRange("B10").format.numberFormat = "#,##0";

summary.getRange("D3:I3").values = [["Borough", "Records", "Median Rent", "Avg Rent", "No-Fee %", "Coordinate %"]];
setHeader(summary.getRange("D3:I3"));
const boroughMetrics = groupMetrics(records, "borough").map((row) => [row[0], row[1], row[2], row[3], row[6], row[8]]);
summary.getRangeByIndexes(3, 3, boroughMetrics.length, 6).values = boroughMetrics;
summary.getRangeByIndexes(3, 4, boroughMetrics.length, 1).format.numberFormat = "#,##0";
summary.getRangeByIndexes(3, 5, boroughMetrics.length, 2).format.numberFormat = "$#,##0";
summary.getRangeByIndexes(3, 7, boroughMetrics.length, 2).format.numberFormat = "0.0%";

summary.getRange("A15:I15").merge();
summary.getRange("A15").values = [["Notes"]];
summary.getRange("A15").format = { fill: "#E9F2F5", font: { bold: true } };
summary.getRange("A16:I20").merge();
summary.getRange("A16").values = [[
  "The source page lists March 2026 as the newest monthly file. The page shows 20,386 listings, while the downloaded CSV parses as 20,513 records. Raw data is preserved unchanged; the canonical adapter should filter to NYC/NY records for school-zone matching.",
]];
summary.getRange("A16").format = { wrapText: true, verticalAlignment: "top" };
summary.freezePanes.freezeRows(3);

const counts = workbook.worksheets.add("Counts");
counts.getRange("A1").values = [["State Counts"]];
counts.getRange("A1").format = { font: { bold: true, size: 14 } };
counts.getRange("A3:B3").values = [["State", "Records"]];
setHeader(counts.getRange("A3:B3"));
const stateCounts = groupCounts(records, "state");
counts.getRangeByIndexes(3, 0, stateCounts.length, 2).values = stateCounts;
counts.getRange("D1").values = [["Borough Counts"]];
counts.getRange("D1").format = { font: { bold: true, size: 14 } };
counts.getRange("D3:E3").values = [["Borough", "Records"]];
setHeader(counts.getRange("D3:E3"));
const boroughCounts = groupCounts(records, "borough");
counts.getRangeByIndexes(3, 3, boroughCounts.length, 2).values = boroughCounts;
counts.freezePanes.freezeRows(3);

const dictionary = workbook.worksheets.add("Data Dictionary");
const dictionaryRows = [
  ["Column", "Description"],
  ["created_at_utc", "When the listing first appeared on the market (UTC)."],
  ["available_date", "Move-in date."],
  ["id", "Unique listing identifier."],
  ["street", "Street address."],
  ["unit", "Unit number."],
  ["neighborhood", "Neighborhood name."],
  ["borough", "NYC borough or NJ."],
  ["zip_code", "ZIP code."],
  ["state", "State (NY, NJ)."],
  ["latitude", "Latitude."],
  ["longitude", "Longitude."],
  ["building_type", "Building type."],
  ["bedrooms", "Bedroom count, with 0 indicating studio."],
  ["bathrooms", "Full bathrooms."],
  ["half_baths", "Half bathrooms."],
  ["sqft", "Square footage."],
  ["furnished", "Whether the unit is furnished."],
  ["is_new_development", "Whether the building is a new development."],
  ["lease_months", "Lease term in months."],
  ["months_free", "Free months offered."],
  ["price", "Monthly asking rent."],
  ["net_effective_price", "Net effective rent after concessions."],
  ["no_fee", "Whether there is no broker fee."],
  ["source_group", "Listing source or brokerage."],
  ["source_type", "Source type."],
  ["has_videos", "Whether the listing has video."],
  ["has_3d_tour", "Whether the listing has a 3D tour."],
  ["media_asset_count", "Total media assets."],
  ["lead_photo_id", "Primary StreetEasy photo ID."],
  ["photo_ids", "All StreetEasy photo IDs, comma-separated."],
  ["open_house_start_utc", "Open house start time (UTC)."],
  ["open_house_end_utc", "Open house end time (UTC)."],
  ["open_house_appointment_only", "Whether open house is by appointment."],
  ["url", "Full StreetEasy listing URL."],
];
dictionary.getRangeByIndexes(0, 0, dictionaryRows.length, 2).values = dictionaryRows;
setHeader(dictionary.getRange("A1:B1"));
dictionary.getRange("B:B").format = { wrapText: true };
dictionary.freezePanes.freezeRows(1);

const raw = workbook.worksheets.add("Raw Listings");
raw.getRangeByIndexes(0, 0, rows.length, headers.length).values = rows;
setHeader(raw.getRangeByIndexes(0, 0, 1, headers.length));
raw.freezePanes.freezeRows(1);
raw.freezePanes.freezeColumns(3);

for (const sheet of [summary, counts, dictionary, raw]) {
  const used = sheet.getUsedRange();
  used.format.autofitColumns();
  used.format.autofitRows();
}

summary.getRange("B12").format.columnWidthPx = 360;
dictionary.getRange("A:A").format.columnWidthPx = 170;
dictionary.getRange("B:B").format.columnWidthPx = 520;
raw.getRange("A:AH").format.columnWidthPx = 130;
raw.getRange("AD:AE").format.columnWidthPx = 260;
raw.getRange("AH:AH").format.columnWidthPx = 280;

await fs.mkdir(path.dirname(outputPath), { recursive: true });

const summaryInspect = await workbook.inspect({
  kind: "table",
  range: "Summary!A1:I20",
  include: "values,formulas",
  tableMaxRows: 25,
  tableMaxCols: 10,
  maxChars: 5000,
});
console.log(summaryInspect.ndjson);

const errors = await workbook.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 100 },
  summary: "formula error scan",
  maxChars: 2000,
});
console.log(errors.ndjson);

const preview = await workbook.render({ sheetName: "Summary", range: "A1:I20", scale: 1 });
console.log(`Rendered Summary preview bytes: ${(await preview.arrayBuffer()).byteLength}`);

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);
console.log(`Saved ${outputPath}`);
