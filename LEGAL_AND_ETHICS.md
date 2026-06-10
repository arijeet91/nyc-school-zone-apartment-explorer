# Legal And Ethics Notice

This repository is an educational research prototype. It is not legal advice, real estate advice, brokerage guidance, financial advice, or a guarantee of school eligibility, school quality, admissions outcomes, apartment availability, or neighborhood suitability.

## Fair Housing Context

The federal Fair Housing Act prohibits discrimination in housing-related transactions based on protected characteristics including race, color, religion, sex, national origin, familial status, and disability. The law also prohibits housing advertisements or statements that indicate a protected-class preference, limitation, or discrimination.

School-zone and school-quality information can be sensitive in a housing-search context because it may act as a proxy for family status, race, national origin, income, or other protected and socioeconomic characteristics. Even when source data is public, using it to recommend, rank, market, or steer people toward or away from specific neighborhoods or properties can create legal and ethical risk.

This project is designed as a data-engineering and product-research demo. It should not be used to:

- steer renters or buyers toward or away from any neighborhood, school, building, or property;
- make personalized housing recommendations;
- imply that a school, neighborhood, or demographic composition is better or worse for a protected group;
- replace direct verification with NYCPS, a school, a broker, an attorney, or a housing professional;
- advertise real property or provide brokerage services.

## Product Guardrails

If this prototype is expanded, recommended guardrails include:

- frame outputs as factual source-backed data exploration, not recommendations;
- show source links and caveats beside school-zone and school-quality data;
- avoid subjective labels such as "good school", "bad school", "family-friendly neighborhood", or similar;
- keep user preference features explainable and auditable;
- evaluate ranking outputs for disparate impact and proxy-risk concerns;
- separate educational analytics from real estate advertising or brokerage workflows;
- consult qualified counsel before public launch or commercial use.

## Data Caveats

The app uses static snapshots and locally cached files. Data can be stale, incomplete, incorrectly geocoded, or inconsistent with current agency records. NYC school assignment rules, zone boundaries, admissions priorities, school performance metrics, and apartment availability can change.

Users should verify any real-world decision directly with authoritative sources.

## Source Notes

Relevant public legal references include:

- U.S. Department of Justice, Fair Housing Act overview: https://www.justice.gov/crt/fair-housing-act-1
- 42 U.S.C. 3604, prohibited housing practices: https://www.law.cornell.edu/uscode/text/42/3604
- 24 CFR 100.75, discriminatory notices/statements/advertisements: https://www.ecfr.gov/current/title-24/section-100.75
- NYC Commission on Human Rights, housing discrimination and source-of-income protections: https://www.nyc.gov/site/cchr/media/source-of-income.page

This notice is intentionally conservative and should not be treated as a substitute for legal review.
