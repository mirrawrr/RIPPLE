/**
 * Basemap provider configuration (Req 3.1, 3.2, 3.9, 16.3).
 *
 * The provider is configuration, not code: replacing it means changing the
 * style URL and attribution here. Verification record: docs/map-provider.md.
 *
 * Provider: OpenFreeMap public instance (https://openfreemap.org). No API key,
 * token or account is used or needed, so nothing secret belongs in this file.
 * The initial Hormuz camera (centre, zoom, bounds) is intentionally absent: it
 * needs a verified source and is set in task 11.4.
 */

/** Basemap provider configuration shape. */
export interface BasemapConfig {
  /** Provider display name. */
  readonly provider: string;
  /** MapLibre style URL (HTTPS). Serves the style, vector tiles, glyphs and sprites from the origin(s) in `origins`. */
  readonly styleUrl: string;
  /** Exact attribution as plain text, as published by the provider. Shown in the map attribution control. */
  readonly attributionText: string;
  /** Same attribution as the provider's own TileJSON publishes it (HTML with links). */
  readonly attributionHtml: string;
  /** Extra credit for the README data-source list and footer, required by the ODbL / OpenMapTiles credit wording. */
  readonly dataCredit: string;
  /** Origins the Terminal contacts for the basemap (Req 16.3). */
  readonly origins: readonly string[];
  /** Request timeout in milliseconds; on expiry the map falls back to a plain background (Req 3.9). */
  readonly timeoutMs: number;
  /** Zoom limits (Req 3.2). */
  readonly minZoom: number;
  readonly maxZoom: number;
}

/**
 * Attribution of the bundled Natural Earth land file shown when the hosted basemap failed and the
 * fallback style is drawn. Wording as recorded in docs/map-provider.md ("Made with Natural Earth").
 * Shown only while that data is rendered; never together with the OpenFreeMap attribution.
 */
export const NATURAL_EARTH_ATTRIBUTION_TEXT = 'Made with Natural Earth';
export const NATURAL_EARTH_ATTRIBUTION_HTML =
  'Made with <a href="https://www.naturalearthdata.com/" target="_blank">Natural Earth</a>';

export const BASEMAP: BasemapConfig = {
  provider: 'OpenFreeMap',
  styleUrl: 'https://tiles.openfreemap.org/styles/dark',
  attributionText: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap',
  attributionHtml:
    '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
    '<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ' +
    'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
  dataCredit: '© OpenStreetMap contributors',
  origins: ['https://tiles.openfreemap.org'],
  timeoutMs: 10000,
  minZoom: 5,
  maxZoom: 12,
};
