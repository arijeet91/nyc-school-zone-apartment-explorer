import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const PS9_DBN = "03M009";
const sourcePath = new URL("../app/public/data/listings_by_school.json", import.meta.url);
const outputPath = new URL("../app/public/data/ps9_synthetic_amenities.json", import.meta.url);
const amenityDefinitions = [
  { id: "in_unit_laundry", label: "In-unit washer/dryer", basePrevalence: 0.18, priceEffect: 0.30 },
  { id: "elevator", label: "Elevator", basePrevalence: 0.50, priceEffect: 0.34 },
  { id: "doorman", label: "Doorman", basePrevalence: 0.28, priceEffect: 0.40 },
  { id: "dishwasher", label: "Dishwasher", basePrevalence: 0.48, priceEffect: 0.30 },
  { id: "balcony", label: "Balcony / private outdoor space", basePrevalence: 0.12, priceEffect: 0.18 },
  { id: "pets_allowed", label: "Pets allowed", basePrevalence: 0.55, priceEffect: 0.14 },
  { id: "air_conditioning", label: "Air conditioning", basePrevalence: 0.42, priceEffect: 0.30 },
  { id: "gym", label: "Gym", basePrevalence: 0.22, priceEffect: 0.38 },
  { id: "roof_deck", label: "Roof deck", basePrevalence: 0.18, priceEffect: 0.30 },
  { id: "parking", label: "Parking", basePrevalence: 0.06, priceEffect: 0.12 },
];
const clamp = value => Math.min(0.95, Math.max(0.02, value));
const uniform = key => Number.parseInt(createHash("sha256").update(key).digest("hex").slice(0, 13), 16) / 0xfffffffffffff;
const listingsBySchool = JSON.parse(await readFile(sourcePath, "utf8"));
const listings = listingsBySchool[PS9_DBN] || [];
const sortedPrices = listings.map(listing => Number(listing.price)).sort((a, b) => a - b);
const percentileFor = price => {
  if (sortedPrices.length <= 1) return 0.5;
  const below = sortedPrices.filter(value => value < price).length;
  const equal = sortedPrices.filter(value => value === price).length;
  return (below + (equal - 1) / 2) / (sortedPrices.length - 1);
};
const records = Object.fromEntries(listings.map(listing => {
  const percentile = percentileFor(Number(listing.price));
  const amenities = {}, probabilities = {};
  for (const amenity of amenityDefinitions) {
    const probability = clamp(amenity.basePrevalence + amenity.priceEffect * (percentile - 0.5));
    probabilities[amenity.id] = Number(probability.toFixed(4));
    amenities[amenity.id] = uniform(`${listing.canonical_listing_id}:${amenity.id}:v6`) < probability;
  }
  return [listing.canonical_listing_id, { price: Number(listing.price), price_percentile: Number(percentile.toFixed(4)), amenities, probabilities }];
}));
const output = { metadata: { synthetic: true, school_dbn: PS9_DBN, version: 1, generation_seed_version: 6, listing_count: listings.length, formula: "p = clamp(base_prevalence + price_effect * (price_percentile - 0.5), 0.02, 0.95)", note: "Prototype-only synthetic values. Not sourced from listing descriptions.", amenities: amenityDefinitions }, records };
await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`Wrote ${listings.length} PS 9 synthetic amenity records.`);
