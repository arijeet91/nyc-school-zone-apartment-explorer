# School Zone Product Justification

**Summary**: Why official school-zone matching is the core product value, not a nice-to-have proximity feature.

**Sources**:

- `analysis/closest-vs-zoned-school/README.md`
- `analysis/closest-vs-zoned-school/summary.json`
- [[kindergarten-admissions-matrix]]
- [[elementary-school-zones-2024-25]]
- [[ranking-methodology]]

**Last updated**: 2026-06-04.

---

## Core Point

For NYC elementary school search, the actionable question is not "what school is closest to this apartment?" The actionable question is "what school does this address actually zone into, and what admissions priority does that create?"

Families who use the closest school as a guide are often guessing. Proximity can be directionally useful, but it does not determine elementary-school eligibility or priority. In practice, a family may live closer to one school while being officially zoned for another.

This is the product wedge: StreetEasy-style nearby-school context can tell a renter what is around a listing, but it does not reliably answer whether the listing gives the family access to the school they care about.

## Evidence From Listings

The closest-vs-zoned analysis compares the nearest canonical NYC elementary school against the official 2024-25 elementary-zone assignment for app-eligible listings.

Headline result:

- 18,443 NYC app-eligible listings had coordinates.
- 17,331 listings had an official elementary-zone match.
- 5,211 of those listings had a closest elementary school that was not one of the listing's zoned schools.
- That means the closest school was not zoned for 30.1% of listings with a valid comparison.

Distance context:

- Median distance to the closest school: 0.207 miles.
- Median distance to the closest zoned school: 0.237 miles.
- When the closest school was not zoned, the median extra distance from the nearest school to the zoned school was 0.102 miles.
- The 90th percentile extra distance was 0.300 miles.

This is not a rare edge case. Roughly three out of ten listings would give a user the wrong school if they assumed "nearest" means "zoned."

## Why This Matters For Admissions

NYC elementary admissions are heavily shaped by zone and priority group. The MySchools kindergarten data already shows school-level priority groups such as:

- Students who live in the zone and have a sibling at the school.
- Other students who live in the zone.
- Students who live in the district.
- Students who live outside the district.

The practical implication is that families generally cannot treat a nearby but non-zoned school as equivalent to their zoned school. Non-zoned access may be possible in some cases, but it is uncertain, school-specific, and often much less reliable than zoned priority.

So the user risk is not just "the nearby-school list is a little imprecise." The risk is that a family believes an apartment gives them realistic access to a school when the official admissions priority says otherwise.

## Product Implication

Official zone matching should be presented as a primary product feature, not a backend detail.

Recommended positioning:

> The school closest to your apartment is not necessarily the school you are zoned for. In our listing sample, that mismatch happened about 30% of the time.

Sharper product contrast:

> StreetEasy can show schools near a listing. This app shows the school your address actually gives you priority for.

Use this distinction in:

- Homepage or demo narrative.
- Portfolio explanation.
- School-first apartment search positioning.
- Ranking methodology.
- Any comparison against generic listing portals.

## Ranking Implication

Distance to school should be secondary to official school-zone match.

For school-first users:

- Selected school zone is a hard filter or primary eligibility condition.
- Distance to the selected/zoned school can be a secondary ranking feature.
- Distance to the nearest school should not be used as a proxy for access.

If the app later shows nearby non-zoned schools, they should be labeled clearly as nearby schools, not zoned schools.

## Neighborhood Pattern

The mismatch rate varies by geography. Highest absolute mismatch counts came from neighborhoods such as Williamsburg, Bushwick, Greenpoint, Astoria, Upper West Side, Downtown Brooklyn, Flatbush, Hunters Point, Stuyvesant Heights, and Long Island City.

Highest-rate neighborhoods with at least 30 listings included Long Island City, Prospect Lefferts Gardens, Tribeca, DUMBO, East Flatbush, Prospect Heights, Prospect Park South, East New York, Jackson Heights, and Greenpoint.

This supports a neighborhood-aware product story: the nearest-school shortcut is especially risky in some markets, but the issue is broad enough to justify citywide official-zone matching.

## Caveats

- The analysis uses straight-line distance, not walking or transit distance.
- The result is based on app-eligible listings with coordinates and an official elementary-zone match.
- Listings without a zone match were excluded from the main comparison.
- Non-zoned admission is not impossible everywhere; the point is that it is not a reliable assumption for school-first housing decisions.

## Related Pages

- [[kindergarten-admissions-matrix]]
- [[elementary-school-zones-2024-25]]
- [[ranking-methodology]]
- [[mvp-implementation]]
