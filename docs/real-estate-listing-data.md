# Real Estate Listing Data

**Summary**: Research notes on where to get NYC rental listing data for the school-first apartment search app.

**Sources**:

- FirstMover Open Data Project, https://www.firstmovernyc.com/open-data, accessed 2026-06-02.
- StreetEasy Feed Format, https://streeteasy.com/home/feed_format, accessed 2026-06-02.
- StreetEasy Listing Access Standards, https://streeteasy.com/business/listing-access-standards/, accessed 2026-06-02.
- RentCast Rental Listings API documentation, https://developers.rentcast.io/reference/rental-listings-long-term, accessed 2026-06-02.
- Borough API documentation, https://qwady.wiki/, accessed 2026-06-02.
- RealtyAPI StreetEasy API page, https://www.realtyapi.io/api/streeteasy, accessed 2026-06-02.

**Last updated**: 2026-06-02.

---

## Recommendation

Start with the FirstMover Open Data Project monthly NYC rental listing CSVs as the static raw listing source.

This is the best fit for the first version because it is free, static, NYC-specific, and already includes fields needed for a school-zone apartment finder: address, unit, borough, ZIP code, latitude, longitude, bedrooms, bathrooms, square footage, price, net effective price, no-fee flag, media flags, open house fields, and StreetEasy listing URL (source: FirstMover Open Data Project, accessed 2026-06-02).

StreetEasy itself should be treated as the preferred product inspiration and listing reference, but not as the first direct data source.

## Findings

### StreetEasy

StreetEasy has a feed format, but it is an inbound XML feed used by brokers and listing providers to send listings to StreetEasy, not a public outbound API for developers to pull active listings (source: StreetEasy Feed Format, accessed 2026-06-02).

StreetEasy's listing access standards describe how brokerages submit listings and reference direct entry, syndication feeds, and MLS/RLS listing data, which supports the conclusion that StreetEasy is organized around broker/listing-provider submission workflows rather than a public consumer data API (source: StreetEasy Listing Access Standards, accessed 2026-06-02).

There are unofficial StreetEasy APIs from third parties, but these should be treated as optional later-stage sources because they may introduce cost, dependency, and legal/terms uncertainty (source: RealtyAPI StreetEasy API page, accessed 2026-06-02).

### FirstMover

FirstMover publishes free monthly NYC rental listing CSVs. Each row represents a listing as it first appeared on the market. The site notes that updates after initial posting, such as price changes or status changes, are not reflected in the monthly files (source: FirstMover Open Data Project, accessed 2026-06-02).

This means FirstMover is not a perfect live active-listings source, but it is excellent for a proof of concept and portfolio demo.

### RentCast

RentCast provides an API for long-term rental listings and supports searches by city, state, ZIP code, address plus radius, latitude/longitude plus radius, listing status, property type, bedrooms, bathrooms, square footage, price, and days old (source: RentCast Rental Listings API documentation, accessed 2026-06-02).

RentCast may be useful as a later refresh source if an API-backed version is needed, but the first version should avoid API costs and operational complexity.

### Borough API

Borough is a NYC real estate API that provides structured rental and sale listing data, building data, neighborhood boundaries, market statistics, and building quality scores (source: Borough API documentation, accessed 2026-06-02).

This could be a strong later-stage source because it is NYC-specific and structured, but it should not be necessary for the initial static demo.

## Proposed Data Layers

Use three layers so the app does not depend directly on any one listing provider's schema.

```text
raw/listings/
  Provider-specific files exactly as downloaded.

data/canonical/listings.json
  Normalized listing records using this project's schema.

app/product layer
  School catchment filtering, map display, ranking, and explanations.
```

## Canonical Listing Schema Draft

```json
{
  "listing_id": "string",
  "source_name": "firstmover",
  "source_listing_id": "string",
  "source_url": "string",
  "first_seen_at": "datetime",
  "status": "active_or_snapshot",
  "address": {
    "street": "string",
    "unit": "string",
    "city": "string",
    "borough": "string",
    "state": "NY",
    "zip_code": "string"
  },
  "location": {
    "latitude": 0.0,
    "longitude": 0.0,
    "coordinate_quality": "provided"
  },
  "listing": {
    "price": 0,
    "net_effective_price": 0,
    "bedrooms": 0,
    "bathrooms": 0,
    "half_baths": 0,
    "sqft": 0,
    "no_fee": false,
    "furnished": false,
    "building_type": "string"
  },
  "amenities": {
    "washer_dryer_in_unit": null,
    "elevator": null,
    "doorman": null,
    "pets_allowed": null
  },
  "media": {
    "has_video": false,
    "has_3d_tour": false,
    "media_asset_count": 0
  },
  "school_zone": {
    "matched_school_id": null,
    "matched_school_name": null,
    "match_method": null,
    "boundary_version": null
  },
  "scoring_features": {
    "price_value_score": null,
    "park_proximity_score": null,
    "grocery_proximity_score": null,
    "transit_proximity_score": null,
    "family_fit_score": null
  }
}
```

## Open Questions

- Does FirstMover include enough amenity data for washer/dryer and elevator, or do those features require enrichment from another source?
- Should the first app demo use one monthly snapshot or merge several recent monthly snapshots?
- Should "active listing" be represented as "appeared in the latest available monthly snapshot" for the prototype?
- Which school catchments should be used for the first demo: one high-interest school or a small set across multiple boroughs?

## Related Pages

- [[data-sources]]
- [[geospatial-methodology]]
- [[ranking-methodology]]
- [[product-roadmap]]
