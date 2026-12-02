/** User-visible strings and shared types of the map (Req 3.6, 3.9). */

/** Shown when no curated map features are loaded (current repository state, task 11.2 not done). */
export const NO_VERIFIED_MAP_FEATURES_TEXT = 'No verified map features are loaded yet.';

/** Shown while the illustrative shipping-lane layer is visible and has features (Req 3.6). */
export const ILLUSTRATIVE_ROUTE_LABEL = 'Illustrative route, not live vessel position';

/** Notice when WebGL is unavailable (Req 3.9). Names the failed part. */
export const WEBGL_UNAVAILABLE_NOTICE =
  'The interactive map cannot be shown because WebGL is not available in this browser. The text list of map features below is still available.';

/** Notice when the basemap style or tiles fail or time out (Req 3.9). Names the failed part. */
export const TILE_ERROR_NOTICE =
  'The basemap tiles could not be loaded. The map is shown on a plain background with bundled land outlines and any curated features.';

export const MAP_LOADING_TEXT = 'Loading map...';
export const MAP_ACCESSIBLE_NAME = 'Interactive map of the Strait of Hormuz region';
export const MAP_RESET_LABEL = 'Reset view';
export const MAP_LAYERS_LEGEND = 'Map layers';

/** Status of the map (design: MapComponent). */
export type MapStatus = 'loading' | 'ready' | 'tile-error' | 'webgl-unavailable';
