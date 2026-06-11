# Ranking Methodology

**Summary**: Working design notes for apartment ranking, preference handling, and evals.

**Sources**:

- [[canonical-listing-layer]]
- [[streeteasy-provider-api]]
- [[mvp-implementation]]

**Last updated**: 2026-06-03.

---

## Current Decision

Pause amenity-based ranking for now. The Apify StreetEasy tests did not return reliable amenity fields for washer/dryer, laundry, elevator, doorman, dishwasher, or pets.

V1 ranking should use the data already available in the app and focus on location/proximity plus existing listing basics. The current listing layer has enough for:

- School-zone match.
- Rent.
- Bedrooms and bathrooms.
- Square footage when available.
- Latitude and longitude.
- Neighborhood.
- Building type.
- Availability date and photos from richer memo23-style raw data, if we later canonicalize it.

## Preference Model

Keep the product model as:

- `must_have`: hard filter. Listings that fail are removed.
- `nice_to_have`: weighted scoring preference from 1 to 5.
- Unknown/blank amenity values count as absent.

This is explainable and recruiter-friendly because it mirrors real apartment tradeoffs while avoiding fake ML before user behavior data exists.

## V1 Ranking Inputs

Use current/mock data only:

- School zone selected by the user.
- Listing price.
- Bedrooms.
- Bathrooms.
- Square footage.
- Listing latitude/longitude.
- School quality/admissions fields already in the app.
- Future proximity features once static POI datasets are added.

School-zone match is the core product signal, not just another proximity feature. A closest-vs-zoned analysis found that, among 17,331 listings with an official 2024-25 elementary-zone comparison, the closest elementary school was not one of the zoned schools for 5,211 listings, or 30.1%. Families using nearest school as a proxy are often guessing about the admissions-priority fact that matters most. See [[school-zone-product-justification]].

Initial location-based nice-to-have candidates:

- Proximity to selected grocery chains.
- Proximity to subway stations.
- Proximity to playgrounds.
- Proximity to gyms.
- Proximity to daycares.
- Proximity to pediatricians.
- Distance to selected school.
- Neighborhood preference, if user chooses one.

## Future Must-Have / Nice-to-Have Features

Amenities to keep in the backlog:

- Dishwasher.
- In-unit laundry.
- Laundry in building.
- Elevator.
- Doorman.
- Window AC.
- Central/HVAC AC.

Laundry should be modeled as an ordinal tier when data exists:

```text
2 = in-unit laundry
1 = laundry in building
0 = absent or unknown
```

Future laundry UX:

- Must have in-unit only.
- Must have laundry in building or better.
- Nice to have in-unit preferred, importance 1-5.
- No preference.

Grocery should use a curated family-shopping whitelist rather than all food stores:

- Whole Foods.
- Trader Joe's.
- Fairway.
- Wegmans.
- Citarella.
- Westside Market.
- Zabar's.
- Key Food / Foodtown / C-Town / Morton Williams or similar mainstream supermarkets, if included.

Other proximity features should use curated, family-relevant POI definitions rather than every nearby business in a broad category. Candidate groups:

- Playgrounds and parks with playground facilities.
- Gyms or fitness centers.
- Licensed daycares or childcare centers.
- Pediatricians or pediatric practices.

Candidate POI data sources:

- Grocery: NYS Retail Food Stores (`data.ny.gov` dataset `9a8c-vfzj`) for licensed retail food stores, filtered to NYC and curated chain/supermarket names.
- Grocery classification helper: NYC Planning `db-retailfoodstores`, which classifies NYS DAM food stores into grocery, supermarket, convenience store, big box, and gas station categories.
- Parks: NYC Parks Properties ArcGIS FeatureServer for park polygons/boundaries. Use boundary/surface distance rather than centroid distance for large parks.
- Gyms: OpenStreetMap via Overpass API, using tags such as `leisure=fitness_centre`, `sport=fitness`, and brand/name filters for known chains.
- Gyms fallback: NYC/DCWP licensed-business datasets may help identify licensed businesses, but they are not a clean complete gym POI source for proximity scoring.

Neighborhood or block-level safety is intentionally tabled for now. It may be useful later, but it needs careful source selection, geographic granularity, and presentation because safety metrics can be noisy, sensitive, and easy to overinterpret.

## Evaluation Plan

Build evals before making the ranking model complex:

- Unit evals for must-have filtering.
- Synthetic ranking cases for monotonic behavior.
- Persona evals for school-first, budget-first, and convenience-first families.
- Explanation checks so each score can be decomposed into reasons.

Example assertions:

- If in-unit laundry is a must-have, absent or unknown laundry fails.
- If grocery proximity is weighted higher, closer listings should move up when all else is equal.
- If rent importance increases, cheaper comparable listings should move up.
- If two listings are identical except distance to selected school, the closer listing ranks higher.

## Related Pages

- [[canonical-listing-layer]]
- [[streeteasy-provider-api]]
- [[product-backlog]]
