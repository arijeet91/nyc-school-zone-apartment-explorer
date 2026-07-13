# Ranking Methodology

**Summary**: Working design notes for apartment ranking, preference handling, and evals.

**Sources**:

- [[canonical-listing-layer]]
- [[streeteasy-provider-api]]
- [[mvp-implementation]]

**Last updated**: 2026-07-13.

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

### PS 9 synthetic amenity pilot

The model lab now includes binary amenities that are visibly labeled **Synthetic**. These are prototype inputs, not observed listing facts. For each listing and amenity, a deterministic pseudo-random draw is compared with:

`p = clamp(base prevalence + price effect × (PS 9 price percentile − 0.5), 0.02, 0.95)`

Higher-priced PS 9 listings are therefore more likely, but never guaranteed, to receive a value of `true`. The base prevalence and price effect are set separately for every amenity. Generated records live separately from sourced listing data in `app/public/data/ps9_synthetic_amenities.json`.

## Preference Model

Keep the product model as:

- `must_have`: hard filter. Listings that fail are removed.
- `nice_to_have`: weighted scoring preference from 1 to 5.
- Unknown/blank amenity values count as absent.

This is explainable and recruiter-friendly because it mirrors real apartment tradeoffs while avoiding fake ML before user behavior data exists.

### Model-lab scoring rules

- Price uses a tolerance equal to 5% of the user's target rent. Its diagnostic chart spans 20% below through 10% above the target.
- Living space uses a tolerance equal to 20% of the user's target square footage. Its diagnostic chart spans 20% below through 40% above the target.
- Because these parameters are percentages, changing the target preserves the curve's relative shape instead of keeping a fixed dollar or square-foot interval.
- Price has a fixed effective scoring weight of 10 (`2×` core multiplier applied to a fixed priority of 5). Its slider controls overspend tolerance rather than aggregate weight: 10%, 7.5%, 5%, 2.5%, near-zero, then a hard “Must stay under” requirement.
- The cheaper-than-target bonus always uses the same 5% curve tolerance, regardless of budget firmness.
- Bedrooms and bathrooms carry a `1.5×` built-in weight. Living space, location preferences, and amenities carry `1×`.

The separate model lab uses importance values 1-5 as aggregate weights. Position 6 is a must-have requirement rather than a larger user-selected weight, but the feature remains in the aggregate calculation at its full effective weight. A passing binary requirement contributes 5/5. A failing requirement contributes 0/5 and triggers a global veto: the listing remains visible, but its total match score becomes 0. The same veto applies when rent exceeds a “Must stay under” budget.

Bedrooms and bathrooms use explicit shortfall utilities rather than continuous decay curves:

- Bedrooms: matches the target = 5; one bedroom short = -2; each additional missing bedroom subtracts another 7; at least one extra bedroom = 7, capped.
- Bathrooms: matches the target = 5; 0.5 bathroom short = -2; each additional missing half-bath subtracts another 3.5 (so one bathroom short = -5.5); 0.5 extra bathroom = 6; at least one extra bathroom = 7, capped.

Bedroom and bathroom deficits are signed and uncapped because room count is a functional constraint: a much cheaper one-bedroom should not rank alongside a suitable two-bedroom simply because price generated a bonus. The final aggregate match score is floored at 0. Other feature utilities remain nonnegative until testing shows a similarly strong reason for them to subtract rather than merely earn zero.

Price uses a smooth shifted logistic curve anchored at 5 when rent equals the user's target. Cheaper rent can earn up to 7/5, while increasingly expensive rent approaches 0. Aggregate normalization continues to use 5 as ordinary full satisfaction, so bonuses can push the final match score above 100.

Living space uses the same bounded value model in the favorable direction: the target square footage scores 5/5, additional space rises smoothly toward a capped 7/5, and smaller apartments decline smoothly toward 0. Unknown square footage remains unknown rather than being treated as zero.

The aggregate display reports both earned and possible weighted points so a larger weight is not mistaken for a better feature result.

The aggregate is a normalized weighted average. A feature that scores exactly 5/5 adds the same proportion to the numerator and denominator, so increasing its importance does not itself raise the match percentage. For example, a present elevator contributes 10/10 at importance 2 and 25/25 at importance 5. Importance determines the effect of a miss or bonus; it is not an extra reward for selecting a feature the apartment already has.

For non-price features, effective weight is `importance × built-in multiplier`. Bedrooms and bathrooms therefore have weight 4.5 at importance 3 (`3 × 1.5`), while an amenity has weight 5 at importance 5 (`5 × 1`). The room multiplier gives core room counts more influence at equal importance settings but does not override a higher user-selected amenity importance.

Negative bedroom and bathroom utilities use the same importance scaling as positive utilities. This intentionally allows a low-importance room shortfall to make a small deduction and a high-importance shortfall to make a large deduction. The diagnostic x-axis for both room-count step functions is fixed at 0, 1, 2, 3, and 4 for consistent visual comparison.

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
