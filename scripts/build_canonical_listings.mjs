import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const root = "C:/Users/rache/OneDrive/Documents/Real Estate";
const configPath = path.join(root, "config/sources/firstmover-2026-03.json");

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

function toNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).replace(/[$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function toInteger(value) {
  const parsed = toNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function toBoolean(value) {
  if (value === null || value === undefined || value === "") return null;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) return true;
  if (["false", "0", "no", "n"].includes(normalized)) return false;
  return null;
}

function stableId(parts) {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24);
}

function csvEscape(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function flattenListing(record) {
  return {
    canonical_listing_id: record.canonical_listing_id,
    source_name: record.source.name,
    source_version: record.source.version,
    source_listing_id: record.source.listing_id,
    source_url: record.source.url,
    snapshot_month: record.source.snapshot_month,
    raw_file: record.source.raw_file,
    raw_row_number: record.source.raw_row_number,
    first_seen_at: record.lifecycle.first_seen_at,
    available_date: record.lifecycle.available_date,
    street: record.address.street,
    unit: record.address.unit,
    neighborhood: record.address.neighborhood,
    borough: record.address.borough,
    state: record.address.state,
    zip_code: record.address.zip_code,
    latitude: record.location.latitude,
    longitude: record.location.longitude,
    coordinate_quality: record.location.coordinate_quality,
    building_type: record.unit.building_type,
    bedrooms: record.unit.bedrooms,
    bathrooms: record.unit.bathrooms,
    half_baths: record.unit.half_baths,
    sqft: record.unit.sqft,
    furnished: record.unit.furnished,
    is_new_development: record.unit.is_new_development,
    lease_months: record.terms.lease_months,
    months_free: record.terms.months_free,
    price: record.pricing.price,
    net_effective_price: record.pricing.net_effective_price,
    no_fee: record.pricing.no_fee,
    source_group: record.source.source_group,
    source_type: record.source.source_type,
    has_videos: record.media.has_videos,
    has_3d_tour: record.media.has_3d_tour,
    media_asset_count: record.media.media_asset_count,
    lead_photo_id: record.media.lead_photo_id,
    open_house_start_utc: record.open_house.start_utc,
    open_house_end_utc: record.open_house.end_utc,
    open_house_appointment_only: record.open_house.appointment_only,
    app_eligible: record.quality.app_eligible,
    quality_flags: record.quality.flags.join(";")
  };
}

function hasPlausibleCoordinates(latitude, longitude, bounds) {
  if (latitude === null || longitude === null) return false;
  return (
    latitude >= bounds.latitude_min &&
    latitude <= bounds.latitude_max &&
    longitude >= bounds.longitude_min &&
    longitude <= bounds.longitude_max
  );
}

function buildCanonical(raw, rawRowNumber, config) {
  const field = (canonicalName) => raw[config.field_map[canonicalName]] ?? "";
  const latitude = toNumber(field("latitude"));
  const longitude = toNumber(field("longitude"));
  const state = field("state");
  const borough = field("borough");
  const sourceListingId = field("source_listing_id");
  const flags = [];

  if (!sourceListingId) flags.push("missing_source_listing_id");
  if (!field("street")) flags.push("missing_street");
  if (!state) flags.push("missing_state");
  if (!borough) flags.push("missing_borough");
  if (latitude === null || longitude === null) flags.push("missing_coordinates");
  if (!hasPlausibleCoordinates(latitude, longitude, config.plausible_coordinate_bounds)) {
    flags.push("coordinates_outside_nyc_bounds");
  }

  const price = toInteger(field("price"));
  const netEffectivePrice = toInteger(field("net_effective_price"));
  if (price !== null && price <= 0) flags.push("non_positive_price");
  if (netEffectivePrice !== null && netEffectivePrice === 0) flags.push("zero_net_effective_price");
  if (netEffectivePrice !== null && netEffectivePrice < 0) flags.push("negative_net_effective_price");

  const allowedState = config.app_eligibility.allowed_states.includes(state);
  const allowedBorough = config.app_eligibility.allowed_boroughs.includes(borough);
  const coordinatesOk = !config.app_eligibility.require_coordinates || (latitude !== null && longitude !== null);
  const appEligible = allowedState && allowedBorough && coordinatesOk;

  if (!allowedState) flags.push("not_app_state");
  if (!allowedBorough) flags.push("not_app_borough");

  const canonicalListingId = stableId([
    config.source_name,
    config.source_version,
    sourceListingId || rawRowNumber
  ]);

  return {
    canonical_listing_id: canonicalListingId,
    source: {
      name: config.source_name,
      version: config.source_version,
      snapshot_month: config.snapshot_month,
      listing_id: sourceListingId || null,
      url: field("source_url") || null,
      source_group: field("source_group") || null,
      source_type: field("source_type") || null,
      raw_file: config.raw_file,
      raw_row_number: rawRowNumber
    },
    lifecycle: {
      first_seen_at: field("first_seen_at") || null,
      available_date: field("available_date") || null,
      status: "snapshot"
    },
    address: {
      street: field("street") || null,
      unit: field("unit") || null,
      neighborhood: field("neighborhood") || null,
      borough: borough || null,
      state: state || null,
      zip_code: field("zip_code") || null
    },
    location: {
      latitude,
      longitude,
      coordinate_quality: latitude === null || longitude === null ? "missing" : "provided"
    },
    unit: {
      building_type: field("building_type") || null,
      bedrooms: toNumber(field("bedrooms")),
      bathrooms: toNumber(field("bathrooms")),
      half_baths: toNumber(field("half_baths")),
      sqft: toInteger(field("sqft")),
      furnished: toBoolean(field("furnished")),
      is_new_development: toBoolean(field("is_new_development"))
    },
    terms: {
      lease_months: toInteger(field("lease_months")),
      months_free: toNumber(field("months_free"))
    },
    pricing: {
      price,
      net_effective_price: netEffectivePrice,
      no_fee: toBoolean(field("no_fee"))
    },
    media: {
      has_videos: toBoolean(field("has_videos")),
      has_3d_tour: toBoolean(field("has_3d_tour")),
      media_asset_count: toInteger(field("media_asset_count")),
      lead_photo_id: field("lead_photo_id") || null,
      photo_ids: field("photo_ids") ? field("photo_ids").split(",").map((item) => item.trim()).filter(Boolean) : []
    },
    open_house: {
      start_utc: field("open_house_start_utc") || null,
      end_utc: field("open_house_end_utc") || null,
      appointment_only: toBoolean(field("open_house_appointment_only"))
    },
    school_zone: {
      matched_school_id: null,
      matched_school_name: null,
      match_method: null,
      boundary_version: null
    },
    quality: {
      app_eligible: appEligible,
      flags
    }
  };
}

const config = JSON.parse(await fs.readFile(configPath, "utf8"));
const rawPath = path.join(root, config.raw_file);
const csvText = await fs.readFile(rawPath, "utf8");
const rawHash = createHash("sha256").update(csvText).digest("hex").toUpperCase();
const rows = parseCsv(csvText);
const headers = rows[0];
const requiredRawColumns = Object.values(config.field_map);
const missingColumns = requiredRawColumns.filter((column) => !headers.includes(column));

if (missingColumns.length) {
  throw new Error(`Missing required raw columns: ${missingColumns.join(", ")}`);
}

const rawRecords = rows.slice(1).filter((row) => row.length > 1).map((row, index) => {
  return Object.fromEntries(headers.map((header, headerIndex) => [header, row[headerIndex] ?? ""]));
});

const canonicalRecords = rawRecords.map((raw, index) => buildCanonical(raw, index + 2, config));
const eligibleRecords = canonicalRecords.filter((record) => record.quality.app_eligible);
const ids = new Set();
const duplicateIds = [];
for (const record of canonicalRecords) {
  if (ids.has(record.canonical_listing_id)) duplicateIds.push(record.canonical_listing_id);
  ids.add(record.canonical_listing_id);
}

const flagCounts = {};
for (const record of canonicalRecords) {
  for (const flag of record.quality.flags) {
    flagCounts[flag] = (flagCounts[flag] ?? 0) + 1;
  }
}

for (const output of Object.values(config.canonical_outputs)) {
  await fs.mkdir(path.dirname(path.join(root, output)), { recursive: true });
}

await fs.writeFile(
  path.join(root, config.canonical_outputs.all_listings_jsonl),
  canonicalRecords.map((record) => JSON.stringify(record)).join("\n") + "\n",
  "utf8"
);

await fs.writeFile(
  path.join(root, config.canonical_outputs.app_eligible_listings_jsonl),
  eligibleRecords.map((record) => JSON.stringify(record)).join("\n") + "\n",
  "utf8"
);

const flatEligible = eligibleRecords.map(flattenListing);
const csvHeaders = Object.keys(flatEligible[0] ?? {});
const canonicalCsv = [
  csvHeaders.join(","),
  ...flatEligible.map((record) => csvHeaders.map((header) => csvEscape(record[header])).join(","))
].join("\n") + "\n";
await fs.writeFile(path.join(root, config.canonical_outputs.app_eligible_listings_csv), canonicalCsv, "utf8");

const validationReport = {
  generated_at: new Date().toISOString(),
  source_name: config.source_name,
  source_version: config.source_version,
  raw_file: config.raw_file,
  raw_sha256: rawHash,
  required_raw_columns: requiredRawColumns.length,
  missing_raw_columns: missingColumns,
  parsed_raw_records: rawRecords.length,
  canonical_records: canonicalRecords.length,
  app_eligible_records: eligibleRecords.length,
  duplicate_canonical_listing_ids: duplicateIds.length,
  flag_counts: flagCounts,
  checks: {
    required_columns_present: missingColumns.length === 0,
    canonical_id_unique: duplicateIds.length === 0,
    app_eligible_records_present: eligibleRecords.length > 0
  }
};

const manifest = {
  generated_at: validationReport.generated_at,
  source: {
    name: config.source_name,
    version: config.source_version,
    snapshot_month: config.snapshot_month,
    source_url: config.source_url,
    raw_file: config.raw_file,
    raw_sha256: rawHash
  },
  outputs: config.canonical_outputs,
  row_counts: {
    all_listings: canonicalRecords.length,
    app_eligible_listings: eligibleRecords.length
  },
  notes: [
    "Raw provider data is preserved unchanged.",
    "App-eligible records are NY records in an allowed NYC borough with coordinates.",
    "School-zone fields are intentionally null until the geospatial feature layer is built."
  ]
};

await fs.writeFile(path.join(root, config.canonical_outputs.validation_report), JSON.stringify(validationReport, null, 2), "utf8");
await fs.writeFile(path.join(root, config.canonical_outputs.manifest), JSON.stringify(manifest, null, 2), "utf8");

console.log(JSON.stringify({
  all_listings: canonicalRecords.length,
  app_eligible_listings: eligibleRecords.length,
  duplicate_ids: duplicateIds.length,
  flag_counts: flagCounts
}, null, 2));
