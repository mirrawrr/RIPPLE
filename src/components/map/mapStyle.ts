/**
 * Style fragments for the curated layers and the inline fallback style (Req 3.3, 3.9).
 * Type-only maplibre import: this module has no runtime dependency on the library.
 */
import type { FilterSpecification, GeoJSONSourceSpecification, LayerSpecification, SourceSpecification, StyleSpecification } from 'maplibre-gl';
import type { MapFeature, MapLayer } from '../../data/schema';
import {
  FALLBACK_LAND_LAYER_ID,
  FALLBACK_LAND_SOURCE_ID,
  LANE_DASH,
  LINE_WIDTH,
  MAP_COLORS,
  MAP_LAYER_LIST,
  featuresToGeoJSON,
  layerId,
  selectedLayerId,
  sourceId,
  type MapGeometryKind,
  type MapLayerVisibility,
} from './mapConfig';

const GEOMETRY_FILTER: Record<MapGeometryKind, FilterSpecification> = {
  fill: ['==', ['geometry-type'], 'Polygon'],
  line: ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'Polygon']],
  circle: ['==', ['geometry-type'], 'Point'],
};

const visibilityOf = (v: boolean): 'visible' | 'none' => (v ? 'visible' : 'none');

/** One GeoJSON source per curated layer (bundled geometry only, passed in memory). */
export function curatedSources(features: readonly MapFeature[]): Record<string, SourceSpecification> {
  const out: Record<string, SourceSpecification> = {};
  for (const l of MAP_LAYER_LIST) {
    out[sourceId(l.id)] = { type: 'geojson', data: featuresToGeoJSON(features, l.id) as unknown as GeoJSONSourceSpecification['data'] };
  }
  return out;
}

function paintLayer(layer: MapLayer, kind: MapGeometryKind, selected: boolean, selectedFeatureId: string | null, visible: boolean): LayerSpecification {
  const cfg = MAP_LAYER_LIST.find((l) => l.id === layer)!;
  const id = selected ? selectedLayerId(layer, kind) : layerId(layer, kind);
  const filter: FilterSpecification = selected
    ? (['all', GEOMETRY_FILTER[kind], ['==', ['get', 'id'], selectedFeatureId ?? '']] as unknown as FilterSpecification)
    : GEOMETRY_FILTER[kind];
  const base = { id, source: sourceId(layer), filter, layout: { visibility: visibilityOf(visible) } };
  const color = selected ? MAP_COLORS.text : cfg.color;
  if (kind === 'fill') {
    return { ...base, type: 'fill', paint: { 'fill-color': color, 'fill-opacity': selected ? 0.35 : 0.2 } };
  }
  if (kind === 'circle') {
    return {
      ...base,
      type: 'circle',
      paint: {
        'circle-radius': selected ? 10 : 6,
        'circle-color': selected ? 'rgba(0,0,0,0)' : color,
        'circle-stroke-color': selected ? color : MAP_COLORS.bg,
        'circle-stroke-width': selected ? 3 : 2,
      },
    };
  }
  return {
    ...base,
    type: 'line',
    layout: { ...base.layout, 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': color,
      'line-width': selected ? LINE_WIDTH.selected : layer === 'shipping-lanes' ? LINE_WIDTH.lane : layer === 'transit-corridor' ? LINE_WIDTH.corridor : 2.5,
      ...(cfg.dashed && !selected ? { 'line-dasharray': [...LANE_DASH] } : {}),
    },
  };
}

/** Curated layers (base then selection highlights), visible or hidden per `visibility`. */
export function curatedLayers(visibility: MapLayerVisibility, selectedFeatureId: string | null): LayerSpecification[] {
  const base: LayerSpecification[] = [];
  const highlight: LayerSpecification[] = [];
  for (const l of MAP_LAYER_LIST) {
    for (const kind of l.geometryKinds) {
      base.push(paintLayer(l.id, kind, false, null, visibility[l.id]));
      highlight.push(paintLayer(l.id, kind, true, selectedFeatureId, visibility[l.id]));
    }
  }
  return [...base, ...highlight];
}

/** Ids of all curated layers that can be clicked. */
export const CLICKABLE_LAYER_IDS: readonly string[] = MAP_LAYER_LIST.flatMap((l) => l.geometryKinds.map((k) => layerId(l.id, k)));

/**
 * Minimal inline fallback style: plain background, bundled Natural Earth land (when `landUrl` is given)
 * and the curated layers. No remote request. No glyphs or sprite are needed because it has no labels.
 */
export function buildFallbackStyle(
  features: readonly MapFeature[],
  visibility: MapLayerVisibility,
  selectedFeatureId: string | null,
  landUrl?: string,
): StyleSpecification {
  const sources: Record<string, SourceSpecification> = {};
  const layers: LayerSpecification[] = [{ id: 'ripple-background', type: 'background', paint: { 'background-color': MAP_COLORS.bg } }];
  if (landUrl) {
    sources[FALLBACK_LAND_SOURCE_ID] = { type: 'geojson', data: landUrl };
    layers.push({
      id: FALLBACK_LAND_LAYER_ID,
      type: 'fill',
      source: FALLBACK_LAND_SOURCE_ID,
      paint: { 'fill-color': MAP_COLORS.surface, 'fill-outline-color': MAP_COLORS.interactive },
    });
  }
  Object.assign(sources, curatedSources(features));
  layers.push(...curatedLayers(visibility, selectedFeatureId));
  return { version: 8, sources, layers };
}
