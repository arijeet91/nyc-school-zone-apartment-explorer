# Kindergarten Admissions Matrix

**Summary**: MySchools kindergarten admissions cache, parser, app display matrix, and known coverage.

**Sources**:

- `raw/schools/myschools/kindergarten/*.json`
- `scripts/cache_myschools_kindergarten.py`
- `scripts/build_mvp_data.py`
- `data/features/school_admissions/kindergarten_admissions.jsonl`

**Last updated**: 2026-06-02.

---

## Source and Cache

Kindergarten admissions data comes from the MySchools process 4 endpoint:

```text
https://www.myschools.nyc/en/api/v2/schools/process/4/{DBN}/
```

The raw JSON cache is stored at:

```text
raw/schools/myschools/kindergarten/{DBN}.json
```

The cache script fetched 669 raw files for the current app school set. The parser found usable kindergarten admissions programs for 665 schools. Four schools did not expose a kindergarten program in the expected endpoint shape and render as admissions data not loaded.

## Parsed Shape

`scripts/build_mvp_data.py` parses:

- `demand_last_year.general_education`: seats, applicants, applications per seat, and all-seats-filled status.
- `program_priority_groups`: ordered raw priority groups and parsed applicant/offer counts.
- Matrix cells: zone/district/outside-district crossed with sibling/no-sibling.
- Pre-K-current priorities: kept separately from the matrix when explicitly present.

The feature output is:

```text
data/features/school_admissions/kindergarten_admissions.jsonl
```

The app output is denormalized under:

```text
school.admissions.kindergarten
```

## Parsing Rules

The parser keeps raw priority text and adds structured fields.

- `about N applicants` becomes an approximate applicant estimate.
- `fewer than 5 applicants` becomes an applicant maximum of 4.
- `no applicants` becomes 0 applicants.
- `about N received offers` becomes an approximate offer estimate.
- `all received offers` marks the group as all-offers and displays as 100%.
- `none received offers` becomes 0 offers.

Offer rate is calculated only when both applicant and offer estimates are numeric.

## Sarah Anderson Check

For `03M009` P.S. 009 Sarah Anderson:

- Seats: 100.
- Applicants: 361.
- All seats filled: true.
- Other in-district applicants: about 210.
- Other in-district offers: about 15.
- Other in-district estimated offer rate: about 7%.

Snapshot and Dashboard links remain the last two rows in the selected-school panel.

## Related Pages

- [[mvp-implementation]]
- [[school-metrics-and-percentiles]]
- [[product-backlog]]
