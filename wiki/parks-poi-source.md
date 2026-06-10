# Parks POI Source

**Summary**: Raw ingestion notes for NYC park-boundary proximity data.

**Sources**:

- `raw/poi/parks/nyc-parks-properties/parks-properties-arcgis.geojson`
- `raw/poi/parks/nyc-parks-properties/parks-properties-arcgis-page-2.geojson`
- `config/sources/nyc-parks-properties.json`
- NYC Parks Properties ArcGIS item, `https://www.arcgis.com/home/item.html?id=aa0d71a384f5434baa321e24a2f81ad2`

**Last updated**: 2026-06-09.

---

## Raw Ingestion

Downloaded NYC Parks Properties from the ArcGIS FeatureServer because the initial Socrata GeoJSON export returned null geometries.

Usable raw files:

```text
raw/poi/parks/nyc-parks-properties/parks-properties-arcgis.geojson
raw/poi/parks/nyc-parks-properties/parks-properties-arcgis-page-2.geojson
```

The ArcGIS service returns a maximum of 2,000 records per request, so the raw data is stored as two pages.

Initial profile:

- Total features: 2,202.
- Polygon features: 1,906.
- MultiPolygon features: 296.
- Page 1 SHA-256: `70422C7C3C08D87F16BD6514CAE5CB5C50E2388AE2A0887A899359A9383F2E72`.
- Page 2 SHA-256: `27ADD43EC476D4F3073593C6251257760B838B6C70A79761AD5742EFF8C23A2F`.

Useful fields:

- `OBJECTID`
- `SIGNNAME`
- `CLASS`
- `LOCATION`
- `TYPECATEGORY`
- `ACRES`
- `WATERFRONT`
- `ADDRESS`
- `URL`
- `Shape__Area`
- `Shape__Length`

Confirmed large-park records include:

- Central Park.
- Riverside Park.
- Riverside Park South.
- Morningside Park.

## Distance Method

Do not use park centroids for proximity. Centroids are misleading for large parks such as Central Park and Riverside Park.

Recommended v1:

- Use park polygon/boundary distance in a projected local coordinate system.
- Treat distance to polygon surface as zero when a listing point is inside a park polygon.
- Keep nearest park plus distance-to-boundary/surface.

Recommended later walking-network method:

- Cache an OSMnx walking graph once.
- Generate or identify candidate park-boundary/access points.
- Use cheap Haversine/Manhattan distance to shortlist nearby boundary/access candidates.
- Run walking shortest path only to the top candidates.

## Playgrounds

The NYC Open Data `Directory of Playgrounds` metadata endpoint was reachable, but the rows endpoint returned 403 during this ingestion pass. For now, playground-specific proximity is not ingested.

Alternative next steps:

- Find a working NYC Parks playground feature service.
- Derive playground-like properties from the Parks Properties `TYPECATEGORY`, including `Jointly Operated Playground`, as an approximation.
- Use OpenStreetMap playground points/polygons if official rows remain unavailable.

## Related Pages

- [[ranking-methodology]]
- [[grocery-poi-source]]
- [[data-architecture]]
- [[product-backlog]]
