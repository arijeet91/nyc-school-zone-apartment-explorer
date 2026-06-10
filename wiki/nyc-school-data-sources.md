# NYC School Data Sources

**Summary**: Research notes on public NYC school data sources for the school-first apartment search app.

**Sources**:

- NYC Public Schools School Quality page, https://www.schools.nyc.gov/about-us/reports/school-quality, accessed 2026-06-02.
- NYCPS InfoHub School Quality Reports and Resources, https://infohub.nyced.org/reports/students-and-schools/school-quality/school-quality-reports-and-resources, accessed 2026-06-02.
- NYCPS InfoHub School Quality Reports: Citywide Results, https://infohub.nyced.org/reports/students-and-schools/school-quality/school-quality-reports-and-resources/school-quality-reports-citywide-results, accessed 2026-06-02.
- NYC Open Data School Quality Reports Data, https://data.cityofnewyork.us/Education/School-Quality-Reports-Data/dnpx-dfnc, accessed 2026-06-02.
- NYCPS InfoHub Information and Data Overview, https://infohub.nyced.org/reports/students-and-schools/school-quality/information-and-data-overview, accessed 2026-06-02.
- NYCPS InfoHub Test Results, https://infohub.nyced.org/reports/academics/test-results, accessed 2026-06-02.
- NYCPS InfoHub NYC School Survey, https://infohub.nyced.org/reports/students-and-schools/school-quality/nyc-school-survey, accessed 2026-06-02.
- NYC Open Data School Point Locations, https://data.cityofnewyork.us/Education/School-Point-Locations/jfju-ynrr, accessed 2026-06-02.

**Last updated**: 2026-06-02.

---

## Recommendation

Start with the official 2024-25 NYCPS School Quality Reports: Citywide Results for Elementary and Middle Schools.

This is the best first school-performance source because the app is focused on parents choosing apartments for school access, and the school-first workflow is most relevant for elementary and middle school zones.

The first school data bundle should include:

```text
raw/schools/nycps/school-quality/2024-25/202425-ems-sqr-results.xlsx
raw/schools/nycps/school-quality/2023-24/202324-ems-sqr-results.xlsx
raw/schools/nycps/test-results/school-ela-results-2018-2025.xlsx
raw/schools/nycps/test-results/school-math-results-2018-2025.xlsx
raw/schools/nycps/demographics/demographic-snapshot-2020-21-to-2024-25.xlsx
raw/schools/nycps/survey/2025-family-survey.xlsx
raw/schools/nycps/school-locations/school-point-locations.zip
```

The project has downloaded the first five files listed above. School locations still need to be downloaded and inspected.

## Core Sources

### School Quality Reports: Citywide Results

NYCPS says the 2024-25 School Quality Reports: Citywide Results are available for download by school type. Each file includes information about student population, survey results, Quality Review results, and student achievement.

Most relevant files:

- 2024-25 Elementary and Middle Schools.
- 2023-24 Elementary and Middle Schools.
- High Schools can be added later if the product expands beyond elementary/middle school apartment search.

Direct download URLs observed:

```text
https://infohub.nyced.org/docs/default-source/default-document-library/202425-ems-sqr-results.xlsx
https://infohub.nyced.org/docs/default-source/default-document-library/202324-ems-sqr-results.xlsx
```

### NYC Open Data: School Quality Reports Data

NYC Open Data also publishes a School Quality Reports Data dataset under ID `dnpx-dfnc`.

CSV download URL:

```text
https://data.cityofnewyork.us/api/views/dnpx-dfnc/rows.csv?accessType=DOWNLOAD
```

This may be useful as a machine-readable consolidated source or as a cross-check against the InfoHub Excel files.

### Test Results

NYCPS publishes school-level ELA and Math results for 2018 to 2025. Each school-level Excel file includes results for all tested students and results by student characteristics.

Direct download URLs observed:

```text
https://infohub.nyced.org/docs/default-source/default-document-library/school-ela-results-2018-2025-public08ab7e5e-26b6-4ffb-aeb7-976f96c96a80.xlsx
https://infohub.nyced.org/docs/default-source/default-document-library/school-math-results-2018-2025-public2ab94267-56ef-48e1-aa0c-e02ea6d80bbb.xlsx
```

These files are strong candidates for the ranking methodology because they provide concrete academic-performance measures.

### Demographic Snapshot

NYCPS publishes a Demographic Snapshot Excel file covering 2020-21 to 2024-25. It provides annual enrollment at citywide, borough, district, and school levels, with breakdowns by disability status, ELL status, race/ethnicity, and gender.

Direct download URL observed:

```text
https://infohub.nyced.org/docs/default-source/default-document-library/demographic-snapshot-2020-21-to-2024-25-public.xlsx
```

This is useful for school profiles, enrollment size, and contextual comparisons.

### Attendance and Chronic Absenteeism

NYCPS publishes end-of-year attendance and chronic absenteeism data at city, borough, district, and school levels for school years from 2018-19 onward.

This is a useful candidate for a school quality/context score because chronic absenteeism can signal school climate and student engagement.

### NYC School Survey

NYCPS publishes annual NYC School Survey results. The 2025 survey was administered from February 10, 2025 through April 11, 2025. NYCPS provides downloadable 2025 survey data for K-12 family, Birth to 5 family, student, and teacher surveys.

For the apartment-search product, the K-12 family survey is likely the most parent-facing input. Student and teacher survey data may be useful for richer school profiles.

Direct download URL observed for 2025 family survey:

```text
https://infohub.nyced.org/docs/default-source/default-document-library/nycdoe-2025-public-data-file-guardian-final.xlsx
```

### School Locations

NYC Open Data publishes School Point Locations under dataset ID `jfju-ynrr`. The dataset is an ESRI shapefile of school point locations based on official address and includes basic school information needed to link to other data sources.

This is useful for mapping schools, linking DBNs/names to coordinates, and building school profile pages.

It is not a substitute for catchment polygons. Official school-zone/catchment geometry should be handled in the separate school-zone geospatial source layer.

## Suggested Canonical School Layer

Build a canonical school layer separate from raw source files:

```text
data/canonical/schools/schools.jsonl
data/canonical/schools/school_quality_metrics.jsonl
data/canonical/schools/school_test_results.jsonl
data/canonical/schools/school_survey_results.jsonl
data/canonical/schools/school_demographics.jsonl
data/canonical/schools/manifest.json
data/canonical/schools/validation_report.json
```

Use DBN as the main natural key when available.

## Product-Relevant Metrics

Candidate metrics for the school profile and ranking methodology:

- Overall School Quality category scores.
- Instruction and Performance.
- Safety and School Climate.
- Relationships with Families.
- ELA proficiency and/or mean scale score.
- Math proficiency and/or mean scale score.
- Chronic absenteeism rate.
- Enrollment size.
- Grade span.
- Family survey trust/satisfaction indicators.
- Student survey safety/belonging indicators for schools with grades 6-12.

## Caveats

- School Quality data and survey data may have missing values where response counts are too low.
- Rankings are methodology-dependent and should be documented rather than treated as official.
- School performance should be shown as one input into housing decisions, not as a deterministic school-goodness label.
- The school point-location data maps school buildings, not catchment areas.
- Catchment polygons and admissions priority rules need a separate geospatial layer.

## Related Pages

- [[school-quality-dashboard-data-coverage]]
- [[data-architecture]]
- [[canonical-listing-layer]]
- [[school-zones-and-catchments]]
- [[geospatial-methodology]]
- [[ranking-methodology]]
