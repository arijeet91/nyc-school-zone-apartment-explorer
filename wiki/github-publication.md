# GitHub Publication Notes

**Summary**: Public-repository preparation notes for sharing the project as an educational portfolio build.

**Sources**:

- `README.md`
- `LEGAL_AND_ETHICS.md`
- `LICENSE`
- `.gitignore`
- U.S. Department of Justice Fair Housing Act overview, `https://www.justice.gov/crt/fair-housing-act-1`
- 42 U.S.C. 3604, `https://www.law.cornell.edu/uscode/text/42/3604`
- 24 CFR 100.75, `https://www.ecfr.gov/current/title-24/section-100.75`
- NYC Commission on Human Rights source-of-income discrimination page, `https://www.nyc.gov/site/cchr/media/source-of-income.page`

**Last updated**: 2026-06-10.

---

## Public Framing

Position the repository as an educational data-engineering and product-research prototype, not a housing recommendation tool.

The strongest portfolio framing is:

- official school-zone geospatial matching;
- raw-to-canonical-to-app data architecture;
- public-source school and POI data integration;
- explainable feature engineering and ranking methodology;
- responsible-product handling of sensitive housing and school data.

## Fair Housing Risk

The main risk is not that public school-zone data exists. The risk is product use: if a housing-facing app recommends, ranks, markets, or steers people toward or away from properties or neighborhoods using school or family-related signals, that can raise fair-housing concerns.

For the public repo:

- avoid "best school" language;
- avoid personalized housing recommendations;
- avoid brokerage or availability claims;
- keep the project educational and source-backed;
- include prominent caveats and source links;
- treat school metrics as factual public records, not advice.

## GitHub Account Notes

A GitHub profile's creation date is determined by the actual account. If an old account already exists, use that account. Do not claim an account history that is not true.

For a visible contribution streak going forward:

- make small meaningful commits regularly;
- commit docs and methodology as well as code;
- write clean commit messages;
- keep issues or a project board for roadmap transparency;
- use a polished README so first-time visitors understand the build quickly.

## Publishing Checklist

- Add public-facing README.
- Add legal and ethics notice.
- Add MIT license for project-owned code/docs.
- Exclude local raw caches, generated heavy outputs, credentials, and runtime folders from Git.
- Initialize Git locally once Git is installed or GitHub Desktop is available.
- Create a GitHub account or sign in to an existing account.
- Create a public repository and push.
