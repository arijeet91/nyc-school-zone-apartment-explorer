# StreetEasy Provider API

**Summary**: Swappable raw-ingestion API for capped StreetEasy pulls through Apify actors.

**Sources**:

- `config/sources/apify-streeteasy-prototype.json`
- `scripts/ingestion/listing_provider_api.mjs`
- Apify Actor API `run-sync-get-dataset-items`

**Last updated**: 2026-06-03.

---

## Purpose

The app and ranking model should not depend directly on one StreetEasy scraper. Each provider writes raw results into its own folder, then a separate provider adapter can translate that raw output into the canonical listing schema.

Current prototype providers:

- `crawlerbros`: `crawlerbros~streeteasy-scraper`
- `memo23`: `memo23~streeteasy-ppr`

## Dry Run

Dry runs do not call Apify or spend credits. They print the actor input, output folder, request hash, and rough actor-charge estimate.

```powershell
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\scripts\ingestion\listing_provider_api.mjs plan --provider crawlerbros --max-results 25 --run-id 2026-06-ues-uws-pilot
```

```powershell
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\scripts\ingestion\listing_provider_api.mjs plan --provider memo23 --max-results 25 --run-id 2026-06-ues-uws-pilot
```

## Run

Set `APIFY_TOKEN` in the shell, then run one provider.

```powershell
$env:APIFY_TOKEN = '<token>'
& 'C:\Users\rache\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\scripts\ingestion\listing_provider_api.mjs run --provider crawlerbros --max-results 25 --run-id 2026-06-ues-uws-pilot
```

Outputs:

```text
raw/listings/apify/{provider}/{run_id}/input.json
raw/listings/apify/{provider}/{run_id}/items.json
raw/listings/apify/{provider}/{run_id}/manifest.json
```

## Design Notes

- `max-results` is required for budget control; the config maps it to each actor's expected input field.
- CrawlerBros uses `maxResults` and `detailedMode: true`.
- memo23 uses `maxItems`, `moreResults: false`, and conservative concurrency/retry settings.
- The raw output is intentionally provider-specific. Canonical translation happens later.
- Estimated actor charges use the published per-1,000-result rates and do not include any unexpected platform/runtime quirks.

## Related Pages

- [[canonical-listing-layer]]
- [[real-estate-listing-data]]
- [[ranking-methodology]]
