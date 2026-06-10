# School Metrics and Percentiles

**Summary**: Working design for canonical school metrics, percentile features, missing-value handling, and source lineage.

**Sources**:

- `raw/schools/nycps/school-quality/2024-25/202425-ems-sqr-results.xlsx`
- `raw/schools/nycps/school-quality/2023-24/202324-ems-sqr-results.xlsx`
- `raw/schools/nycps/test-results/school-ela-results-2018-2025-public.xlsx`
- `raw/schools/nycps/test-results/school-math-results-2018-2025-public.xlsx`
- `raw/schools/nycps/demographics/demographic-snapshot-2020-21-to-2024-25-public.xlsx`
- `scripts/build_mvp_data.py`

**Last updated**: 2026-06-02.

---

## Layering Decision

Raw source files stay untouched under `raw/`.

Canonical metrics should be project-owned clean facts derived from the raw files. A canonical metric row answers: what did the official source say for this DBN, school year, and metric?

Feature/product metrics should contain derived comparisons such as borough percentiles, citywide percentiles, ranks, trend slopes, and app labels. The frontend should not calculate these itself.

Recommended flow:

```text
raw Excel files
  -> data/canonical/school-metrics/school_metrics.jsonl
  -> data/features/school-metric-percentiles/school_metric_percentiles.jsonl
  -> data/app/schools.json
```

Current MVP implementation:

- `data/canonical/schools/schools.json` stays free of derived percentiles.
- `data/features/school_metric_percentiles/school_metric_percentiles.jsonl` stores one row per DBN and metric, including raw value, citywide percentile, district percentile, borough percentile, comparison population sizes, and percentile method.
- `data/app/schools.json` denormalizes the same percentile values under `school.percentiles.<metric>` for fast frontend display.

## Percentile Scope

Default display comparison is now district, borough, and citywide percentile for the school universe shown in this app.

Citywide, borough, and district percentiles for the currently displayed school-quality metrics use only the app's zoned-school DBNs that also have usable numeric values in the 2024-25 EMS School Quality Report workbook. This keeps the comparison aligned to the app's product question: among the zoned schools a family can evaluate through this apartment search, where does this school sit?

Unzoned SQR-only schools are intentionally excluded from percentile populations. For example, `03M334` The Anderson School appears in the SQR workbook as a K-8 school, but it is not in `data/app/schools.json` because the current app is built around official elementary school-zone polygons. It is therefore not part of the app percentile population. `03M009` P.S. 009 Sarah Anderson is in the app and is included.

Null, blank, suppressed, and nonnumeric values should be excluded from each metric's percentile population. The denominator for a percentile is the count of schools with a usable numeric value for that metric in that comparison group.

The current percentile method is `share_at_or_below`: for a given metric value, the percentile is the share of comparison schools with values at or below that value. This makes the top school in a comparison group display as the 100th percentile. Ties receive the same percentile based on the top position occupied by that tied value.

Example check: `02M183` P.S. 183 Robert L. Stevenson has `math_level_3_4_pct = 0.955`. The NYCPS dashboard's citywide percentile is based on its dashboard population; the app percentile is based on the app's zoned-school population, so the displayed percentile can differ.

## Current Percentile Candidates

Primary quality/performance metrics:

- `ela_level_3_4_pct`
- `math_level_3_4_pct`
- `attendance_90_pct`
- `average_student_attendance`
- `impact_score`
- `performance_score`
- `instruction_performance_score`
- `safety_climate_score`
- `relationships_families_score`

Implemented in the app production layer as of 2026-06-02:

- `ela_level_3_4_pct`
- `math_level_3_4_pct`
- `attendance_90_pct`
- `impact_score`
- `performance_score`
- `instruction_performance_score`
- `safety_climate_score`
- `relationships_families_score`

These are the metrics currently displayed in the selected-school panel.

Sample-size/reliability metrics, treated as higher-is-better:

- `ela_level_3_4_n`
- `math_level_3_4_n`
- `attendance_90_n`

Composition or neutral context metrics:

- `enrollment`
- `demographics.total_enrollment_snapshot`
- `demographics.grade_pk`
- `demographics.grade_k`
- `demographics.grade_1`
- `demographics.grade_2`
- `demographics.grade_3`
- `demographics.grade_4`
- `demographics.grade_5`
- `demographics.economic_need_index`
- `demographics.percent_students_with_disabilities`
- `demographics.percent_english_language_learners`
- `demographics.percent_asian_pacific_islander`
- `demographics.percent_black`
- `demographics.percent_hispanic`
- `demographics.percent_white`

Not percentile candidates as-is:

- `instruction_performance_rating`
- `safety_climate_rating`
- `relationships_families_rating`
- `location.latitude`
- `location.longitude`
- `location.address`

The rating fields are text labels. Use the corresponding numeric scores for percentiles.

## Missing Values

The 2024-25 canonical school layer has 669 schools.

Known null-bearing percentile fields before the latest parser change:

- `impact_score`: 1 null.
- `performance_score`: 1 null.
- `instruction_performance_score`: 1 null.
- `safety_climate_score`: 18 nulls.
- `relationships_families_score`: 19 nulls.
- `demographics.economic_need_index`: previously 92 nulls.

The SQR score nulls trace to blank cells in the 2024-25 School Quality Report workbook:

- `Summary`: `Impact Score`, `Performance Score`.
- `Scoring`: `Instruction and Performance - Score`, `Safety and School Climate - Score`, `Relationships with Families - Score`.

The `economic_need_index` nulls were not true missing values. In the raw demographics workbook, those rows had text values such as `Above 95%`. `scripts/build_mvp_data.py` now parses `Above 95%` as `0.95`.

After rebuilding on 2026-06-02:

- `demographics.economic_need_index`: 669 numeric values, 0 nulls.
- 92 schools have `economic_need_index = 0.95` from the `Above 95%` raw value.

## Trends

The app currently uses current-year canonical school metrics. Trend features have not yet been canonicalized.

Raw data available for trends:

- ELA public results: 2018-2025.
- Math public results: 2018-2025.
- Demographics: 2020-21 to 2024-25.
- School Quality Reports: 2023-24 and 2024-25 currently downloaded.

The dashboard screenshot `NYC school dashboard_3.jpg` shows multi-year values for 2022-2025. The 2024 and 2025 values match the downloaded SQR workbooks. To recreate the full dashboard-style table, older SQR workbooks for 2021-22 and 2022-23 are likely needed, unless the dashboard exposes a stable data endpoint.

## Rigor Notes

Future production-style rigor should include:

- Metric dictionary with definitions, direction, source file, source sheet, and source column.
- Data quality checks for row counts, duplicate DBN/year/metric rows, null rates, and impossible percentages.
- Parser unit tests for values such as `Above 95%`, `N<15`, `N<5`, `N/A`, and percent strings.
- Source lineage for every canonical metric.
- Feature manifests documenting percentile method, tie handling, comparison group, and included population.

## Related Pages

- [[data-architecture]]
- [[school-quality-dashboard-data-coverage]]
- [[mvp-implementation]]
- [[product-backlog]]
