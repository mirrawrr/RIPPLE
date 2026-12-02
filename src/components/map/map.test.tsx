/**
 * Task 11.4: MapComponent logic. Node environment with a mocked 'maplibre-gl'. Real rendering, keyboard
 * behaviour, tiles and WebGL are covered by tests/e2e/map.spec.ts. Synthetic fixtures only.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BASEMAP, NATURAL_EARTH_ATTRIBUTION_HTML, NATURAL_EARTH_ATTRIBUTION_TEXT } from '../../config/basemap';
import { ILLUSTRATIVE_MAP_LAYER, MAP_LAYERS, MapFeatureSchema, type MapFeature } from '../../data/schema';

interface FakeMapInstance {
  opts: Record<string, unknown>;
  on: (ev: string, fn: (e?: unknown) => void) => void;
  emit: (ev: string, payload?: unknown) => void;
  fitBounds: ReturnType<typeof vi.fn>;
  setStyle: ReturnType<typeof vi.fn>;
  setLayoutProperty: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
}

const h = vi.hoisted(() => ({
  instances: [] as unknown[],
  markers: [] as Array<{ lngLat: [number, number] | null; removed: boolean; options: { element: unknown } }>,
}));

vi.mock('maplibre-gl', () => {
  class FakeMap {
    handlers: Record<string, Array<(e?: unknown) => void>> = {};
    keyboard = { disableRotation: vi.fn() };
    touchZoomRotate = { disableRotation: vi.fn() };
    addControl = vi.fn();
    removeControl = vi.fn();
    fitBounds = vi.fn();
    setStyle = vi.fn();
    setFilter = vi.fn();
    setLayoutProperty = vi.fn();
    getLayer = vi.fn(() => ({}));
    getSource = vi.fn();
    remove = vi.fn();
    getCenter = () => ({ lng: 56.5, lat: 26.25 });
    getZoom = () => 8;
    constructor(public opts: Record<string, unknown>) {
      h.instances.push(this);
    }
    on(ev: string, fn: (e?: unknown) => void) {
      (this.handlers[ev] ??= []).push(fn);
    }
    emit(ev: string, payload?: unknown) {
      (this.handlers[ev] ?? []).forEach((fn) => fn(payload));
    }
  }
  class FakeAttributionControl {
    constructor(public options: { compact?: boolean; customAttribution?: string }) {}
  }
  class FakeMarker {
    lngLat: [number, number] | null = null;
    removed = false;
    constructor(public options: { element: unknown; anchor?: string }) {
      h.markers.push(this);
    }
    setLngLat(p: [number, number]) {
      this.lngLat = p;
      return this;
    }
    addTo() {
      return this;
    }
    remove() {
      this.removed = true;
      return this;
    }
  }
  return { Map: FakeMap, AttributionControl: FakeAttributionControl, NavigationControl: class {}, Marker: FakeMarker };
});

import { MapController } from './MapController';
import { MapView } from './MapComponent';
import {
  DEFAULT_LAYER_VISIBILITY,
  FALLBACK_LAND_LAYER_ID,
  INITIAL_CAMERA,
  MAP_COLORS,
  MAP_LAYER_CONFIG,
  MAP_LAYER_LIST,
  LANE_DASH,
  LINE_WIDTH,
  attributionHtmlFor,
  featuresToGeoJSON,
  laneLabelPositions,
  lineMidpoint,
  shouldShowIllustrativeLabel,
} from './mapConfig';
import {
  ILLUSTRATIVE_ROUTE_LABEL,
  NO_VERIFIED_MAP_FEATURES_TEXT,
  TILE_ERROR_NOTICE,
  WEBGL_UNAVAILABLE_NOTICE,
  type MapStatus,
} from './mapConstants';
import { buildFallbackStyle, curatedLayers } from './mapStyle';

const feature = (id: string, layer: MapFeature['layer'], extra: Record<string, unknown> = {}): MapFeature =>
  MapFeatureSchema.parse({
    id,
    name: `Test ${id} (fixture)`,
    featureType: 'Synthetic test',
    layer,
    geometry: { type: 'Point', coordinates: [56.5, 26.25] },
    sourceRecordIds: [],
    ...extra,
  });
const lane = feature('lane', 'shipping-lanes', { illustrative: true });
const terminal = feature('term', 'export-terminals');

const fakeContainer = () =>
  ({ addEventListener: vi.fn(), removeEventListener: vi.fn(), dataset: {}, querySelectorAll: () => [] }) as unknown as HTMLElement;
const lastMap = () => h.instances[h.instances.length - 1] as FakeMapInstance;

beforeEach(() => {
  h.instances.length = 0;
  h.markers.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('constants and config', () => {
  it('uses the exact required texts', () => {
    expect(NO_VERIFIED_MAP_FEATURES_TEXT).toBe('No verified map features are loaded yet.');
    expect(ILLUSTRATIVE_ROUTE_LABEL).toBe('Illustrative route, not live vessel position');
    expect(WEBGL_UNAVAILABLE_NOTICE).toContain('WebGL');
    expect(TILE_ERROR_NOTICE).toContain('basemap tiles');
  });

  it('layer config covers MAP_LAYERS exactly, with the four labels', () => {
    expect(MAP_LAYER_LIST.map((l) => l.id)).toEqual([...MAP_LAYERS]);
    expect(Object.keys(MAP_LAYER_CONFIG).sort()).toEqual([...MAP_LAYERS].sort());
    expect(MAP_LAYER_LIST.map((l) => l.label)).toEqual([
      'Transit corridor',
      'Coastlines and states',
      'Export terminals',
      'Illustrative shipping lanes',
    ]);
    for (const l of MAP_LAYER_LIST) expect(Object.values(MAP_COLORS)).toContain(l.color);
  });

  it('initial camera is the documented viewing extent and the zoom limits come from BASEMAP', () => {
    expect(INITIAL_CAMERA.bounds).toEqual([
      [54.5, 25.0],
      [58.5, 27.5],
    ]);
    expect([BASEMAP.minZoom, BASEMAP.maxZoom]).toEqual([5, 12]);
  });

  it('tokens.css contains each exact palette hex', () => {
    const css = readFileSync('src/tokens.css', 'utf8');
    for (const hex of ['#0B111B', '#182B40', '#E4EDF7', '#789FBE', '#87BBA5', '#D0B17B', '#B1A3DF', '#D28C86']) {
      expect(css).toContain(hex);
    }
    for (const hex of Object.values(MAP_COLORS)) expect(css).toContain(hex);
  });
});

describe('lane and corridor styling', () => {
  it('shipping lanes use Signal blue (not Orbital); Orbital is used by no map layer', () => {
    expect(MAP_LAYER_CONFIG['shipping-lanes'].color).toBe('#789FBE');
    expect(MAP_LAYER_CONFIG['shipping-lanes'].color).toBe(MAP_COLORS.interactive);
    for (const l of MAP_LAYER_LIST) expect(l.color).not.toBe(MAP_COLORS.orbital);
    const css = readFileSync('src/components/map/map.css', 'utf8');
    expect(css).not.toContain('--color-orbital');
  });

  it('paints the lane dashed and narrow, and the corridor solid and wide, so a shared blue stays distinguishable', () => {
    const layers = curatedLayers(DEFAULT_LAYER_VISIBILITY, null);
    const paintOf = (id: string) => (layers.find((l) => l.id === id) as { paint: Record<string, unknown> }).paint;
    const lane = paintOf('ripple-shipping-lanes-line');
    const corridor = paintOf('ripple-transit-corridor-line');
    expect(lane['line-color']).toBe('#789FBE');
    expect(lane['line-dasharray']).toEqual([...LANE_DASH]);
    expect(lane['line-width']).toBe(LINE_WIDTH.lane);
    expect(corridor['line-color']).toBe('#789FBE');
    expect(corridor['line-dasharray']).toBeUndefined();
    expect(corridor['line-width']).toBe(LINE_WIDTH.corridor);
    expect(LINE_WIDTH.corridor).toBeGreaterThan(LINE_WIDTH.lane);
  });
});

describe('attribution', () => {
  it('uses the exact Natural Earth wording and link', () => {
    expect(NATURAL_EARTH_ATTRIBUTION_TEXT).toBe('Made with Natural Earth');
    expect(NATURAL_EARTH_ATTRIBUTION_HTML).toBe('Made with <a href="https://www.naturalearthdata.com/" target="_blank">Natural Earth</a>');
  });

  it('ready: OpenFreeMap / OpenMapTiles / OpenStreetMap credit and no Natural Earth', () => {
    for (const status of ['loading', 'ready'] as const) {
      const html = attributionHtmlFor(status, true);
      expect(html).toBe(BASEMAP.attributionHtml);
      expect(html).toContain('OpenFreeMap');
      expect(html).toContain('OpenStreetMap');
      expect(html).not.toContain('Natural Earth');
    }
  });

  it('tile-error: Natural Earth credit only, none of the hosted credits; nothing when no land is drawn', () => {
    const html = attributionHtmlFor('tile-error', true);
    expect(html).toBe(NATURAL_EARTH_ATTRIBUTION_HTML);
    for (const hosted of ['OpenFreeMap', 'OpenMapTiles', 'OpenStreetMap']) expect(html).not.toContain(hosted);
    expect(attributionHtmlFor('tile-error', false)).toBe('');
  });
});

describe('lane label positions', () => {
  it('lineMidpoint is halfway along the length', () => {
    expect(lineMidpoint([[0, 0], [4, 0]])).toEqual([2, 0]);
    expect(lineMidpoint([[0, 0], [2, 0], [2, 2]])).toEqual([2, 0]);
    expect(lineMidpoint([[1, 1], [1, 1]])).toEqual([1, 1]);
  });

  it('labels each line lane while visible, none when hidden, and ignores other layers and points', () => {
    const line = feature('l1', 'shipping-lanes', { illustrative: true, geometry: { type: 'LineString', coordinates: [[55, 25], [57, 25]] } });
    const multi = feature('l2', 'shipping-lanes', {
      illustrative: true,
      geometry: { type: 'MultiLineString', coordinates: [[[0, 0], [1, 0]], [[56, 26], [58, 26]]] },
    });
    const corridor = feature('c1', 'transit-corridor', { geometry: { type: 'LineString', coordinates: [[55, 26], [56, 26]] } });
    expect(laneLabelPositions([line, multi, corridor, lane], DEFAULT_LAYER_VISIBILITY)).toEqual([[56, 25], [57, 26]]);
    expect(laneLabelPositions([line], { ...DEFAULT_LAYER_VISIBILITY, 'shipping-lanes': false })).toEqual([]);
    expect(laneLabelPositions([], DEFAULT_LAYER_VISIBILITY)).toEqual([]);
  });
});

describe('features to GeoJSON', () => {
  it('puts each feature only in its own layer collection', () => {
    const all = [lane, terminal];
    expect(featuresToGeoJSON(all, 'shipping-lanes').features.map((f) => f.properties.id)).toEqual(['lane']);
    expect(featuresToGeoJSON(all, 'export-terminals').features.map((f) => f.properties.id)).toEqual(['term']);
    expect(featuresToGeoJSON(all, 'transit-corridor').features).toEqual([]);
    expect(featuresToGeoJSON(all, 'shipping-lanes').features[0].properties.illustrative).toBe(true);
  });
});

describe('illustrative label rule', () => {
  it('shows only while the lane layer is visible and has features', () => {
    const off = { ...DEFAULT_LAYER_VISIBILITY, [ILLUSTRATIVE_MAP_LAYER]: false };
    expect(shouldShowIllustrativeLabel([lane], DEFAULT_LAYER_VISIBILITY)).toBe(true);
    expect(shouldShowIllustrativeLabel([lane], off)).toBe(false);
    expect(shouldShowIllustrativeLabel([terminal], DEFAULT_LAYER_VISIBILITY)).toBe(false);
    expect(shouldShowIllustrativeLabel([], DEFAULT_LAYER_VISIBILITY)).toBe(false);
  });
});

describe('MapView', () => {
  const view = (status: MapStatus, features: readonly MapFeature[] = []) =>
    renderToString(
      <MapView status={status} features={features} visibility={DEFAULT_LAYER_VISIBILITY} onToggleLayer={() => {}} onReset={() => {}}>
        <p>SLOT-CONTENT</p>
      </MapView>,
    );

  it('shows four toggles, the reset button, the empty note and the slot when there are no features', () => {
    const html = view('ready');
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(4);
    expect(html).toContain('Reset view');
    expect(html).toContain(NO_VERIFIED_MAP_FEATURES_TEXT);
    expect(html).toContain('SLOT-CONTENT');
    expect(html).not.toContain(ILLUSTRATIVE_ROUTE_LABEL);
  });

  it('loading is a status region', () => {
    expect(view('loading')).toMatch(/role="status"[^>]*>Loading map/);
  });

  it('WebGL unavailable: notice naming WebGL, slot kept, no toggles', () => {
    const html = view('webgl-unavailable');
    expect(html).toContain(WEBGL_UNAVAILABLE_NOTICE);
    expect(html).toContain('SLOT-CONTENT');
    expect(html).not.toContain('type="checkbox"');
    expect(html).toContain('data-status="webgl-unavailable"');
  });

  it('tile error: notice naming the basemap tiles, slot kept, toggles kept', () => {
    const html = view('tile-error', [terminal]);
    expect(html).toContain(TILE_ERROR_NOTICE);
    expect(html).toContain('SLOT-CONTENT');
    expect(html).toContain('type="checkbox"');
    expect(html).not.toContain(NO_VERIFIED_MAP_FEATURES_TEXT);
  });

  it('shows the illustrative label when lanes are visible and present', () => {
    expect(view('ready', [lane])).toContain(ILLUSTRATIVE_ROUTE_LABEL);
  });

  it('legend: lane swatch is a Signal blue dashed line, the other three are filled squares', () => {
    const html = view('ready');
    expect((html.match(/map-layer-swatch-dashed/g) ?? []).length).toBe(1);
    expect(html).toContain('border-top-color:#789FBE');
    expect(html).not.toContain('#B1A3DF');
  });
});

describe('MapController', () => {
  const make = (over: Partial<ConstructorParameters<typeof MapController>[0]> = {}) => {
    const statuses: MapStatus[] = [];
    const controller = new MapController({
      container: fakeContainer(),
      features: [],
      detectWebGL: () => true,
      onStatusChange: (s) => statuses.push(s),
      ...over,
    });
    return { controller, statuses };
  };

  it('WebGL unavailable: reports the status and constructs no map', () => {
    const { statuses } = make({ detectWebGL: () => false });
    expect(statuses).toEqual(['webgl-unavailable']);
    expect(h.instances).toHaveLength(0);
  });

  it('builds the map from BASEMAP with zoom limits 5 to 12 and the initial bounds', () => {
    make();
    const m = lastMap();
    expect(m.opts.style).toBe(BASEMAP.styleUrl);
    expect(m.opts.minZoom).toBe(5);
    expect(m.opts.maxZoom).toBe(12);
    expect(m.opts.bounds).toEqual(INITIAL_CAMERA.bounds);
  });

  it('load makes the map ready and cancels the timeout', () => {
    vi.useFakeTimers();
    const { statuses } = make();
    lastMap().emit('load');
    vi.advanceTimersByTime(BASEMAP.timeoutMs * 2);
    expect(statuses).toEqual(['ready']);
    expect(lastMap().setStyle).not.toHaveBeenCalled();
  });

  it('a style or tile error switches to tile-error and the inline fallback style', () => {
    const { statuses } = make({ features: [terminal], landUrl: 'http://localhost/basemap/land.geojson' });
    lastMap().emit('error', { error: new Error('Failed to fetch') });
    expect(statuses).toEqual(['tile-error']);
    const style = lastMap().setStyle.mock.calls[0][0] as { layers: { id: string }[]; sources: Record<string, unknown> };
    expect(style.layers[0].id).toBe('ripple-background');
    expect(style.layers.map((l) => l.id)).toContain(FALLBACK_LAND_LAYER_ID);
    expect(style.layers.some((l) => l.id === 'ripple-export-terminals-circle')).toBe(true);
    // Later errors do not switch again.
    lastMap().emit('error', { error: new Error('again') });
    expect(lastMap().setStyle).toHaveBeenCalledTimes(1);
  });

  it('no load within BASEMAP.timeoutMs switches to tile-error', () => {
    vi.useFakeTimers();
    const { statuses } = make();
    vi.advanceTimersByTime(BASEMAP.timeoutMs - 1);
    expect(statuses).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(statuses).toEqual(['tile-error']);
    expect(lastMap().setStyle).toHaveBeenCalledTimes(1);
  });

  it('ignores errors from bundled curated sources', () => {
    const { statuses } = make();
    lastMap().emit('error', { sourceId: 'ripple-export-terminals', error: new Error('x') });
    expect(statuses).toEqual([]);
  });

  it('leaves the zoom buttons and attribution links in the tab order and adds an Escape handler', () => {
    const control = { setAttribute: vi.fn(), removeAttribute: vi.fn() };
    const container = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dataset: {},
      querySelectorAll: vi.fn(() => [control]),
    } as unknown as HTMLElement;
    make({ container });
    expect(control.setAttribute).not.toHaveBeenCalled();
    expect(control.removeAttribute).not.toHaveBeenCalled();
    expect((container.addEventListener as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0])).toEqual(['keydown']);
  });

  it('mounts the OpenFreeMap attribution first and replaces it by Natural Earth only after falling back', () => {
    make({ landUrl: 'http://localhost/basemap/land.geojson' });
    const m = lastMap() as unknown as { addControl: ReturnType<typeof vi.fn>; removeControl: ReturnType<typeof vi.fn> };
    const attributions = () =>
      m.addControl.mock.calls.map((c) => c[0] as { options?: { customAttribution?: string; compact?: boolean } }).filter((c) => c.options);
    expect(attributions()).toHaveLength(1);
    expect(attributions()[0].options?.customAttribution).toBe(BASEMAP.attributionHtml);
    expect(attributions()[0].options?.compact).toBe(false);
    lastMap().emit('error', { error: new Error('Failed to fetch') });
    expect(attributions()).toHaveLength(2);
    expect(attributions()[1].options?.customAttribution).toBe(NATURAL_EARTH_ATTRIBUTION_HTML);
    expect(m.removeControl).toHaveBeenCalledWith(attributions()[0]);
  });

  it('draws one label marker per visible lane and removes them when the lane layer is hidden or on destroy', () => {
    const label = () => ({ removeAttribute: vi.fn(), setAttribute: vi.fn() }) as unknown as HTMLElement;
    const line = feature('l1', 'shipping-lanes', { illustrative: true, geometry: { type: 'LineString', coordinates: [[55, 25], [57, 25]] } });
    const { controller } = make({ features: [line, terminal], createLabelElement: label });
    expect(h.markers.map((m) => m.lngLat)).toEqual([[56, 25]]);
    expect(h.markers.every((m) => !m.removed)).toBe(true);
    controller.setLayerVisible('shipping-lanes', false);
    expect(h.markers[0].removed).toBe(true);
    expect(h.markers).toHaveLength(1);
    controller.setLayerVisible('shipping-lanes', true);
    expect(h.markers).toHaveLength(2);
    expect(h.markers[1].removed).toBe(false);
    controller.destroy();
    expect(h.markers[1].removed).toBe(true);
  });

  it('draws no label marker when there are no lane features', () => {
    make({ features: [terminal], createLabelElement: () => ({}) as HTMLElement });
    expect(h.markers).toHaveLength(0);
  });

  it('Reset view calls fitBounds with the initial extent', () => {
    const { controller } = make();
    controller.reset();
    expect(lastMap().fitBounds).toHaveBeenCalledWith(INITIAL_CAMERA.bounds, { padding: INITIAL_CAMERA.padding, duration: 0 });
  });

  it('layer toggles set the visibility of that layer only', () => {
    const { controller } = make();
    controller.setLayerVisible('shipping-lanes', false);
    const calls = lastMap().setLayoutProperty.mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    for (const [id, prop, value] of calls) {
      expect(id).toContain('shipping-lanes');
      expect(prop).toBe('visibility');
      expect(value).toBe('none');
    }
  });

  it('click on a rendered feature reports its id, click on nothing reports null', () => {
    const onSelect = vi.fn();
    make({ onSelect });
    const m = lastMap() as unknown as { queryRenderedFeatures?: unknown; emit: FakeMapInstance['emit'] };
    m.queryRenderedFeatures = vi.fn().mockReturnValueOnce([{ properties: { id: 'term' } }]).mockReturnValueOnce([]);
    m.emit('click', { point: { x: 1, y: 1 } });
    m.emit('click', { point: { x: 2, y: 2 } });
    expect(onSelect.mock.calls).toEqual([['term'], [null]]);
  });
});

describe('fallback style', () => {
  it('has a plain background and no remote URL when no land file is given', () => {
    const style = buildFallbackStyle([terminal], DEFAULT_LAYER_VISIBILITY, null);
    expect(JSON.stringify(style)).not.toContain('http');
    expect(style.layers[0]).toMatchObject({ type: 'background' });
  });
});

describe('isolation', () => {
  it('map sources never import a demo loader or provider', () => {
    const dir = 'src/components/map';
    for (const file of readdirSync(dir).filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('.test.'))) {
      const text = readFileSync(join(dir, file), 'utf8');
      expect(text, file).not.toMatch(/demoLoader|DemoDatasetProvider|demo-dataset|useDemoDataset/);
    }
  });
});
