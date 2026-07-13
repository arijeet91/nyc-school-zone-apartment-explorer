# Documentation Index

This folder explains the project as a small data product: source ingestion, canonical modeling, feature engineering, app delivery, and responsible-use guardrails.

## Start Here

- [Data architecture](data-architecture.md) - raw sources, canonical records, features, and app outputs.
- [MVP implementation](mvp-implementation.md) - current app behavior, generated files, and validation notes.
- [School-zone product justification](school-zone-product-justification.md) - why official catchment matching matters more than nearest-school proximity.
- [Ranking methodology](ranking-methodology.md) - preference model, feature backlog, and evaluation approach.
- [Apartment Ranking Model Lab](model-lab.md) - visual model-design workflow, settled scoring choices, and AI-assisted iteration rationale.
- [GitHub publication notes](github-publication.md) - public repo framing and fair-housing risk notes.

## School Data

- [NYC school data sources](nyc-school-data-sources.md) - official source inventory.
- [Elementary school zones](elementary-school-zones-2024-25.md) - catchment polygon source and join keys.
- [School quality dashboard coverage](school-quality-dashboard-data-coverage.md) - mapping dashboard fields to downloadable data.
- [School metrics and percentiles](school-metrics-and-percentiles.md) - canonical metrics, missingness, and percentile method.
- [Kindergarten admissions matrix](kindergarten-admissions-matrix.md) - MySchools admissions parsing rules and display model.

## Listing And POI Data

- [Canonical listing layer](canonical-listing-layer.md) - project-owned listing schema.
- [FirstMover listing snapshot](firstmover-2026-03-listings.md) - local source notes; raw listing data is not committed.
- [StreetEasy provider prototype](streeteasy-provider-api.md) - swappable Apify ingestion notes.
- [Grocery POI source](grocery-poi-source.md) - NYS Retail Food Stores source profile.
- [Parks POI source](parks-poi-source.md) - NYC Parks polygon source and boundary-distance method.

## Project Management

- [Product backlog](product-backlog.md) - prioritized feature and data-science backlog.
- [Log](log.md) - append-only internal build log.
