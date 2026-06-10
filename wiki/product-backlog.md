# Product Backlog

**Summary**: Product and data-science backlog for the NYC elementary school-zone apartment finder.

**Sources**:

- [[mvp-implementation]]
- [[nyc-school-data-sources]]
- [[school-quality-dashboard-data-coverage]]

**Last updated**: 2026-06-02.

---

## Apartment List Sorting

Status: implemented in the MVP app.

The apartment table should support ordering by:

- Rent ascending.
- Rent descending.
- Bedrooms ascending.
- Bedrooms descending.

First implementation uses clickable Bed and Rent table headers. The default sort is rent ascending because it is the most common first filter for apartment search.

## Apartment Ranking

Status: design/backlog.

V1 should pause amenity-based ranking and use current/mock data for location-first ranking. The three tested Apify StreetEasy actors did not return reliable amenity values for dishwasher, laundry, elevator, or doorman.

Product justification: official school-zone matching should be treated as the app's core differentiator. A closest-vs-zoned analysis found that the closest elementary school was not one of the zoned schools for 30.1% of listings with a valid official-zone comparison. This means generic nearby-school displays can mislead school-first families, because NYC elementary admissions priority is driven by zone and priority group rather than simple proximity. See [[school-zone-product-justification]].

Keep these preference features for later:

- Dishwasher.
- In-unit laundry.
- Laundry in building.
- Elevator.
- Doorman.
- Window AC.
- Central/HVAC AC.
- Curated grocery proximity.
- Subway proximity.
- Playground proximity.
- Gym proximity.
- Daycare proximity.
- Pediatrician proximity.
- Block/neighborhood safety, tabled for later source and methodology review.

Product model:

- Must-have preferences are hard filters.
- Nice-to-have preferences are weighted 1-5.
- Unknown amenity values count as absent.

See [[ranking-methodology]] for the full decision log and eval plan.

## School Metric Percentiles

Status: backlog.

The school profile should show how a school compares with other elementary schools, not only raw metric values. Candidate percentile fields:

- ELA proficiency percentile.
- Math proficiency percentile.
- Attendance percentile.
- Impact score percentile.
- Performance score percentile.
- Safety and climate percentile.
- Relationships with families percentile.

Recommended first methodology:

- Calculate percentiles only within the same comparison universe: NYC elementary schools in the app dataset.
- Show both the raw value and percentile so the app is transparent.
- Document the percentile method in the repo because percentiles are product-defined, not official NYCPS labels.
- Avoid one overall "best school" score until the individual metric percentiles are understood.

Possible second version:

- Add district-level percentiles so a user can compare a school citywide and against nearby schools.
- Add borough-level percentiles for a middle ground between citywide and district comparison.

## School Quality Links

Status: implemented in the MVP app.

The selected-school panel links to the official NYCPS School Quality Snapshot and School Performance Dashboard for the current DBN.

URL patterns:

- Snapshot: `https://tools.nycenet.edu/snapshot/2025/{DBN}/EMS/`.
- Dashboard: `https://tools.nycenet.edu/dashboard/#dbn={DBN}&report_type=EMS`.

The app does not parse these pages yet because the current school JSON already carries the core snapshot-style metrics needed for the MVP.

## School Dropdown Organization

Status: implemented in the MVP app.

The school dropdown should be grouped by borough in this order:

- Manhattan.
- Brooklyn.
- Queens.
- Bronx.
- Staten Island.

Within each borough, schools are ordered by school district and then school name. The app currently has district data from DBN parsing. It does not yet have a clean neighborhood field for schools.

Potential future grouping:

- Borough > district.
- Borough > neighborhood, if a trustworthy neighborhood source is added.
- Searchable combobox instead of a plain dropdown once the UI gets more polished.

## Zone Admissions Reliability

Status: source research needed.

Candidate source: MySchools kindergarten directory and school detail pages, such as Sarah Anderson at `https://www.myschools.nyc/en/schools/kindergarten/9127/`.

Raw source snapshot saved for Sarah Anderson:

- `raw/schools/myschools/kindergarten/03M009.json`.

Add official admissions data showing how much the zone boundary mattered last year. Desired fields:

- Number of zoned students admitted.
- Percent of zoned applicants or zoned residents admitted, depending on the official definition.
- Number of students admitted from outside the zone.
- Percent of admitted students who came from outside the zone.
- School year.
- Grade, if the data is grade-specific.

Product framing:

- This should be shown as "admissions reliability" or "zone predictability," not as a guarantee.
- The UI should clearly distinguish official zone eligibility from actual admissions outcomes.
- The source and definition need to be displayed because NYC admissions rules can change by school, district, grade, and year.

Next step:

- Find the official website or dataset that reports zoned and out-of-zone admissions by school.
- Confirm whether the join key is DBN, school name, or another school code.
- Add it as a raw source, then generate a canonical admissions layer keyed by DBN and school year.

## Related Pages

- [[mvp-implementation]]
- [[nyc-school-data-sources]]
- [[school-quality-dashboard-data-coverage]]
- [[ranking-methodology]]
