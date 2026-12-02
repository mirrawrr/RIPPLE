/**
 * Pure map configuration and helpers (Req 3.1 to 3.3, 3.6). No maplibre-gl import, so everything here
 * is unit-testable in Node. Colours repeat the hex values of src/tokens.css (MapLibre paint properties
 * cannot read CSS variables); map.test.ts checks that each hex appears in tokens.css.
 */
import { BASEMAP, NATURAL_EARTH_ATTRIBUTION_HTML } from '../../config/basemap';
import { ILLUSTRATIVE_MAP_LAYER, MAP_LAYERS, type MapFeature, type MapLayer } from '../../data/schema';
import type { MapStatus } from './mapConstants';

/** Token palette values used for map paint (mirror of src/tokens.css). */
export const MAP_COLORS = {
  bg: '#0B111B',
  surface: '#182B40',
  text: '#E4EDF7',
  interactive: '#789FBE',
  earth: '#87BBA5',
  economic: '#D0B17B',
  orbital: '#B1A3DF',
  alert: '#D28C86',
} as const;

export type MapGeometryKind = 'fill' | 'line' | 'circle';

export interface MapLayerConfig {
  readonly id: MapLayer;
  /** Visible label of the layer toggle (Req 3.3). */
  readonly label: string;
  readonly defaultVisible: boolean;
  /** Paint colour (a token palette value). */
  readonly color: string;
  /** Sublayers drawn for this layer: fill for polygons, line for lines, circle for points. */
  readonly geometryKinds: readonly MapGeometryKind[];
  /** Dashed line, used for the illustrative layer. */
  readonly dashed?: boolean;
}

/** One entry per MAP_LAYERS id, in MAP_LAYERS order. */
export const MAP_LAYER_CONFIG: Readonly<Record<MapLayer, MapLayerConfig>> = {
  'transit-corridor': {
    id: 'transit-corridor',
    label: 'Transit corridor',
    defaultVisible: true,
    color: MAP_COLORS.interactive,
    geometryKinds: ['fill', 'line'],
  },
  'coastlines-states': {
    id: 'coastlines-states',
    label: 'Coastlines and states',
    defaultVisible: true,
    color: MAP_COLORS.earth,
    geometryKinds: ['fill', 'line'],
  },
  'export-terminals': {
    id: 'export-terminals',
    label: 'Export terminals',
    defaultVisible: true,
    color: MAP_COLORS.economic,
    geometryKinds: ['circle'],
  },
  'shipping-lanes': {
    id: 'shipping-lanes',
    label: 'Illustrative shipping lanes',
    defaultVisible: true,
    // Signal blue like the transit corridor; the two differ by dash pattern and line width, not hue.
    // Orbital stays reserved (Req 13.1) and is not used by any map layer.
    color: MAP_COLORS.interactive,
    geometryKinds: ['line'],
    dashed: true,
  },
};

/** Line widths (px) and dash pattern, so the corridor (solid, wide) and lanes (dashed, narrow) differ without a new hue. */
export const LINE_WIDTH = { corridor: 3.5, lane: 2, selected: 5 } as const;
export const LANE_DASH: readonly [number, number] = [3, 2];

export const MAP_LAYER_LIST: readonly MapLayerConfig[] = MAP_LAYERS.map((id) => MAP_LAYER_CONFIG[id]);

export type MapLayerVisibility = Readonly<Record<MapLayer, boolean>>;

export const DEFAULT_LAYER_VISIBILITY: MapLayerVisibility = Object.fromEntries(
  MAP_LAYER_LIST.map((l) => [l.id, l.defaultVisible]),
) as MapLayerVisibility;

/** The id of the feature the user selected, or null for none. */
export type MapSelection = MapFeature['id'] | null;

/**
 * Initial camera. The extent is a VIEWING extent only, chosen so the Strait of Hormuz region is in
 * view. It is not verified corridor geometry and must not be read as one.
 * Bounds are [[west, south], [east, north]] in degrees.
 */
export interface MapCameraConfig {
  readonly bounds: readonly [readonly [number, number], readonly [number, number]];
  readonly padding: number;
}

export const INITIAL_CAMERA: MapCameraConfig = {
  bounds: [
    [54.5, 25.0],
    [58.5, 27.5],
  ],
  padding: 16,
};

export const MAP_ZOOM_LIMITS = { min: BASEMAP.minZoom, max: BASEMAP.maxZoom } as const;

/* ---------- GeoJSON and style ids ---------- */

export const sourceId = (layer: MapLayer): string => `ripple-${layer}`;
export const layerId = (layer: MapLayer, kind: MapGeometryKind): string => `ripple-${layer}-${kind}`;
export const selectedLayerId = (layer: MapLayer, kind: MapGeometryKind): string => `ripple-selected-${layer}-${kind}`;
export const FALLBACK_LAND_SOURCE_ID = 'ripple-natural-earth-land';
export const FALLBACK_LAND_LAYER_ID = 'ripple-natural-earth-land-fill';

export interface MapFeatureCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly {
    readonly type: 'Feature';
    readonly id: string;
    readonly properties: { id: string; name: string; featureType: string; layer: MapLayer; illustrative: boolean };
    readonly geometry: MapFeature['geometry'];
  }[];
}

/** GeoJSON for one layer: only that layer's curated features, no other data. */
export function featuresToGeoJSON(features: readonly MapFeature[], layer: MapLayer): MapFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: features
      .filter((f) => f.layer === layer)
      .map((f) => ({
        type: 'Feature' as const,
        id: f.id,
        properties: {
          id: f.id,
          name: f.name,
          featureType: f.featureType,
          layer: f.layer,
          illustrative: f.illustrative === true,
        },
        geometry: f.geometry,
      })),
  };
}

/** The illustrative-route label shows while the shipping-lane layer is visible AND has features (Req 3.6). */
export function shouldShowIllustrativeLabel(features: readonly MapFeature[], visibility: MapLayerVisibility): boolean {
  return visibility[ILLUSTRATIVE_MAP_LAYER] && features.some((f) => f.layer === ILLUSTRATIVE_MAP_LAYER);
}

/* ---------- attribution ---------- */

/**
 * Custom attribution HTML for the map status. `ready` and `loading` show the OpenFreeMap credit.
 * `tile-error` shows Natural Earth only when the bundled land file is drawn (`landRendered`), and never
 * OpenFreeMap / OpenMapTiles / OpenStreetMap, because that data is not rendered then. Empty string: none.
 */
export function attributionHtmlFor(status: MapStatus, landRendered: boolean): string {
  if (status === 'tile-error') return landRendered ? NATURAL_EARTH_ATTRIBUTION_HTML : '';
  return BASEMAP.attributionHtml;
}

/* ---------- illustrative label on the lane geometry (Req 3.6) ---------- */

type Position = readonly [number, number];

/** The point halfway along the length of a polyline (planar distance in degrees; for label placement only). */
export function lineMidpoint(coords: readonly Position[]): Position {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
    lengths.push(d);
    total += d;
  }
  if (total === 0) return coords[0];
  let remaining = total / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : remaining / lengths[i];
      return [coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t];
    }
    remaining -= lengths[i];
  }
  return coords[coords.length - 1];
}

/**
 * Positions of the "Illustrative route" labels: the midpoint of each shipping-lane line feature, none
 * while the lane layer is hidden. Only line geometry is labelled; a MultiLineString uses its longest part.
 */
export function laneLabelPositions(features: readonly MapFeature[], visibility: MapLayerVisibility): Position[] {
  if (!visibility[ILLUSTRATIVE_MAP_LAYER]) return [];
  const out: Position[] = [];
  for (const f of features) {
    if (f.layer !== ILLUSTRATIVE_MAP_LAYER) continue;
    const g = f.geometry;
    if (g.type === 'LineString') out.push(lineMidpoint(g.coordinates));
    else if (g.type === 'MultiLineString') {
      const length = (c: readonly Position[]) => c.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - c[i][0], p[1] - c[i][1]), 0);
      const longest = g.coordinates.reduce((a, b) => (length(b) > length(a) ? b : a));
      out.push(lineMidpoint(longest));
    }
  }
  return out;
}

/** Zoom and centre formatting for the data-zoom and data-center test attributes. */
export const formatZoom = (zoom: number): string => zoom.toFixed(2);
export const formatCenter = (lng: number, lat: number): string => `${lng.toFixed(4)},${lat.toFixed(4)}`;

/** True when a WebGL (1 or 2) context can be created. Run before constructing the map (Req 3.9). */
export function detectWebGL(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
