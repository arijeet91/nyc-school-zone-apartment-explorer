# School Quality Dashboard Data Coverage

**Summary**: Mapping from the NYC School Quality dashboard screenshots to downloadable official data files.

**Sources**:

- `C:\Users\rache\OneDrive\Desktop\Screenshots\NYC school dashboard.jpg`
- `C:\Users\rache\OneDrive\Desktop\Screenshots\NYC school dashboard_2.jpg`
- `C:\Users\rache\OneDrive\Desktop\Screenshots\NYC school dashboard_3.jpg`
- `raw/schools/nycps/school-quality/2024-25/202425-ems-sqr-results.xlsx`
- `raw/schools/nycps/school-quality/2023-24/202324-ems-sqr-results.xlsx`
- `raw/schools/nycps/demographics/demographic-snapshot-2020-21-to-2024-25-public.xlsx`
- `raw/schools/nycps/test-results/school-ela-results-2018-2025-public.xlsx`
- `raw/schools/nycps/test-results/school-math-results-2018-2025-public.xlsx`

**Last updated**: 2026-06-02.

---

## Bottom Line

The project can get most of the dashboard data from official downloadable files.

The app should use canonicalized data tables as the source of truth. A dashboard link or render can be added later as a nice reference view, but it should not power the core product.

## Downloaded Raw Files

School Quality Reports:

```text
raw/schools/nycps/school-quality/2024-25/202425-ems-sqr-results.xlsx
raw/schools/nycps/school-quality/2023-24/202324-ems-sqr-results.xlsx
```

Demographics:

```text
raw/schools/nycps/demographics/demographic-snapshot-2020-21-to-2024-25-public.xlsx
```

Test results:

```text
raw/schools/nycps/test-results/school-ela-results-2018-2025-public.xlsx
raw/schools/nycps/test-results/school-math-results-2018-2025-public.xlsx
```

## School Quality Workbook Coverage

The 2024-25 elementary/middle School Quality workbook contains four sheets:

- `Summary`: 68 fields.
- `Instruction and Performance`: 145 fields.
- `Scoring`: 45 fields.
- `Additional Info`: 210 fields.

The 2023-24 elementary/middle School Quality workbook contains four sheets:

- `Summary`: 67 fields.
- `Instruction and Performance`: 145 fields.
- `Scoring`: 42 fields.
- `Additional Info`: 196 fields.

For the screenshot school, `03M009` P.S. 009 Sarah Anderson, the 2024-25 workbook contains non-empty values in all four sheets:

- `Summary`: 66 non-empty fields.
- `Instruction and Performance`: 90 non-empty fields.
- `Scoring`: 45 non-empty fields.
- `Additional Info`: 150 non-empty fields.

## Screenshot Field Mapping

### Covered by School Quality Reports

These dashboard fields are available in the school-quality workbooks:

- DBN.
- School name.
- School type.
- Enrollment total.
- Impact score.
- Performance score.
- Instruction and Performance rating and score.
- Safety and School Climate rating and score.
- Relationships with Families rating and score.
- School survey category percent-positive metrics.
- Average student attendance.
- Percentage of students with greater than 90% attendance.
- Teacher attendance rate.
- ELA percent at Level 3 or 4.
- Math percent at Level 3 or 4.
- ELA average proficiency.
- Math average proficiency.
- Comparison group values for many metrics.
- Metric ratings, n-counts, metric values, comparison group values, and metric scores.
- Subgroup achievement and attendance metrics.

### Covered by Demographic Snapshot

These dashboard fields should come from the demographic snapshot:

- Grade-level enrollment.
- Total school enrollment by year.
- Race/ethnicity demographics.
- Gender demographics.
- Students with disabilities.
- English Language Learners.
- Economic need.
- Other school-level demographic context.

The demographic snapshot includes a `School` sheet with 9,374 rows and 46 columns.

### Covered by ELA and Math Results

These dashboard fields and future app features should come from the ELA/Math result workbooks:

- Multi-year ELA trends from 2018-2025.
- Multi-year Math trends from 2018-2025.
- All-student results.
- Students with disabilities results.
- Ethnicity subgroup results.
- Gender subgroup results.
- Economic-status subgroup results.
- ELL subgroup results.
- Students in temporary housing subgroup results.

The ELA workbook includes these school-level sheets:

- `ELA - All`: 29,013 rows.
- `ELA - SWD`: 57,664 rows.
- `ELA - Ethnicity`: 132,550 rows.
- `ELA - Gender`: 57,871 rows.
- `ELA - Econ Status`: 56,586 rows.
- `ELA - ELL`: 81,945 rows.
- `ELA - STH`: 46,859 rows.

The Math workbook includes these school-level sheets:

- `Math - All`: 28,440 rows.
- `Math - SWD`: 56,407 rows.
- `Math - Ethnicity`: 129,360 rows.
- `Math - Gender`: 56,651 rows.
- `Math - Econ Status`: 55,454 rows.
- `Math - ELL`: 80,544 rows.
- `Math - STH`: 45,954 rows.
- `Math - All with Regents`: 1,417 rows.

## Canonical School Layer Recommendation

Use separate canonical files rather than one giant school table:

```text
data/canonical/schools/schools.jsonl
data/canonical/schools/school_quality_summary.jsonl
data/canonical/schools/school_quality_metrics.jsonl
data/canonical/schools/school_demographics.jsonl
data/canonical/schools/school_test_results.jsonl
data/canonical/schools/manifest.json
data/canonical/schools/validation_report.json
```

Use DBN as the primary school key.

## Dashboard Link or Render

A dashboard link or screenshot render is useful later for:

- Showing users the official source.
- Giving context to the data tables.
- Making a school profile feel familiar to NYC parents.
- Portfolio storytelling.

It should not be the main data source because rendered dashboards are harder to parse, version, validate, and join to listings.

## Related Pages

- [[nyc-school-data-sources]]
- [[data-architecture]]
- [[canonical-listing-layer]]
- [[ranking-methodology]]
- [[geospatial-methodology]]
