/**
 * Imperative MapLibre wrapper behind MapComponent (Req 3.1, 3.2, 3.9). Framework-free so it can be
 * unit-tested with a mocked 'maplibre-gl'. Requests: the basemap origin (BASEMAP.origins) and bundled
 * same-origin files only.
 */
import {
  AttributionControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
  type LngLatBoundsLike,
} from 'maplibre-gl';
import { BASEMAP } from '../../config/basemap';
import type { MapFeature } from '../../data/schema';
import { focusNextAfter } from './mapFocus';
import {
  DEFAULT_LAYER_VISIBILITY,
  INITIAL_CAMERA,
  attributionHtmlFor,
  detectWebGL as defaultDetectWebGL,
  featuresToGeoJSON,
  formatCenter,
  formatZoom,
  laneLabelPositions,
  sourceId,
  MAP_LAYER_LIST,
  type MapCameraConfig,
  type MapLayerVisibility,
} from './mapConfig';
import { ILLUSTRATIVE_ROUTE_LABEL, MAP_ACCESSIBLE_NAME, type MapStatus } from './mapConstants';
import { CLICKABLE_LAYER_IDS, buildFallbackStyle, curatedLayers, curatedSources } from './mapStyle';
import type { MapLayer } from '../../data/schema';

export interface MapControllerOptions {
  container: HTMLElement;
  features: readonly MapFeature[];
  visibility?: MapLayerVisibility;
  selectedId?: string | null;
  camera?: MapCameraConfig;
  /** Absolute URL of the bundled Natural Earth land file used by the fallback style. */
  landUrl?: string;
  onStatusChange: (status: MapStatus) => void;
  onSelect?: (featureId: string | null) => void;
  /** Injected for tests. Defaults to a real context probe. */
  detectWebGL?: () => boolean;
  /** Injected for tests. Defaults to a DOM element carrying the illustrative-route label. */
  createLabelElement?: () => HTMLElement;
  timeoutMs?: number;
}

const CURATED_PREFIX = 'ripple-';

/** Decorative text label for a lane (Req 3.6). The same text is in the visible note, so it is hidden from assistive technology. */
function defaultLabelElement(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'map-lane-label';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = ILLUSTRATIVE_ROUTE_LABEL;
  return el;
}

export class MapController {
  private map: MapLibreMap | null = null;
  private status: MapStatus = 'loading';
  private features: readonly MapFeature[];
  private visibility: MapLayerVisibility;
  private selectedId: string | null;
  private fellBack = false;
  private destroyed = false;
  private attribution: AttributionControl | null = null;
  private laneMarkers: Marker[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly camera: MapCameraConfig;
  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      focusNextAfter(this.opts.container);
    }
  };

  constructor(private readonly opts: MapControllerOptions) {
    this.features = opts.features;
    this.visibility = opts.visibility ?? DEFAULT_LAYER_VISIBILITY;
    this.selectedId = opts.selectedId ?? null;
    this.camera = opts.camera ?? INITIAL_CAMERA;

    // WebGL is checked before any map is constructed (Req 3.9).
    if (!(opts.detectWebGL ?? defaultDetectWebGL)()) {
      this.setStatus('webgl-unavailable');
      return;
    }

    const { container } = opts;
    const map = new MapLibreMap({
      container,
      style: BASEMAP.styleUrl,
      bounds: this.camera.bounds as unknown as LngLatBoundsLike,
      fitBoundsOptions: { padding: this.camera.padding },
      minZoom: BASEMAP.minZoom,
      maxZoom: BASEMAP.maxZoom,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: {
        'Map.Title': MAP_ACCESSIBLE_NAME,
        'NavigationControl.ZoomIn': 'Zoom in',
        'NavigationControl.ZoomOut': 'Zoom out',
      },
    });
    this.map = map;
    this.mountAttribution();
    map.addControl(new NavigationControl({ showCompass: false, showZoom: true, visualizePitch: false }), 'top-right');
    map.keyboard.disableRotation();
    map.touchZoomRotate.disableRotation();

    container.addEventListener('keydown', this.onKeyDown);

    map.on('style.load', () => this.addCurated());
    map.on('load', () => this.onLoad());
    map.on('error', (e) => this.onError(e as unknown as { error?: { status?: number }; sourceId?: string }));
    map.on('click', (e) => this.onClick(e.point));
    map.on('moveend', () => this.updateAttributes());
    this.timer = setTimeout(() => this.fallBack(), opts.timeoutMs ?? BASEMAP.timeoutMs);
    this.syncLaneLabels();
  }

  /* ---------- public API ---------- */

  getStatus(): MapStatus {
    return this.status;
  }

  setFeatures(features: readonly MapFeature[]): void {
    this.features = features;
    const map = this.map;
    if (!map) return;
    for (const l of MAP_LAYER_LIST) {
      const src = map.getSource(sourceId(l.id)) as GeoJSONSource | undefined;
      src?.setData(featuresToGeoJSON(features, l.id) as unknown as Parameters<GeoJSONSource['setData']>[0]);
    }
    this.syncLaneLabels();
  }

  setLayerVisible(layer: MapLayer, visible: boolean): void {
    this.visibility = { ...this.visibility, [layer]: visible };
    const map = this.map;
    if (!map) return;
    this.syncLaneLabels();
    for (const spec of curatedLayers(this.visibility, this.selectedId)) {
      if (spec.id.includes(layer) && map.getLayer(spec.id)) {
        map.setLayoutProperty(spec.id, 'visibility', visible ? 'visible' : 'none');
      }
    }
  }

  setSelected(featureId: string | null): void {
    this.selectedId = featureId;
    const map = this.map;
    if (!map) return;
    for (const spec of curatedLayers(this.visibility, featureId)) {
      if (spec.id.startsWith('ripple-selected-') && map.getLayer(spec.id) && 'filter' in spec && spec.filter) {
        map.setFilter(spec.id, spec.filter);
      }
    }
  }

  /** Restores the initial camera (no animation). */
  reset(): void {
    this.map?.fitBounds(this.camera.bounds as unknown as LngLatBoundsLike, { padding: this.camera.padding, duration: 0 });
  }

  destroy(): void {
    this.destroyed = true;
    this.clearTimer();
    this.opts.container.removeEventListener('keydown', this.onKeyDown);
    for (const m of this.laneMarkers) m.remove();
    this.laneMarkers = [];
    this.map?.remove();
    this.map = null;
  }

  /* ---------- internals ---------- */

  private setStatus(status: MapStatus): void {
    if (this.destroyed || this.status === status) return;
    this.status = status;
    this.opts.onStatusChange(status);
  }

  /**
   * (Re)creates the attribution control for the current mode. MapLibre drops the hosted sources'
   * attribution when the fallback style replaces them, but a custom string stays, so the control is
   * replaced instead: OpenFreeMap credit while the hosted basemap is used, Natural Earth credit when
   * the bundled land is drawn instead. The control stays in the DOM, so its links stay Tab stops.
   */
  private mountAttribution(): void {
    const map = this.map;
    if (!map) return;
    if (this.attribution) map.removeControl(this.attribution);
    const html = attributionHtmlFor(this.fellBack ? 'tile-error' : 'loading', Boolean(this.opts.landUrl));
    this.attribution = new AttributionControl({ compact: false, customAttribution: html });
    map.addControl(this.attribution);
  }

  /** One decorative label at the midpoint of each visible shipping lane (Req 3.6). DOM markers work in both styles. */
  private syncLaneLabels(): void {
    const map = this.map;
    if (!map || this.destroyed) return;
    for (const m of this.laneMarkers) m.remove();
    this.laneMarkers = laneLabelPositions(this.features, this.visibility).map((p) => {
      const element = (this.opts.createLabelElement ?? defaultLabelElement)();
      const marker = new Marker({ element, anchor: 'center' }).setLngLat([p[0], p[1]]).addTo(map);
      // The label is decoration: not focusable, not announced (the visible note carries the same text).
      element.removeAttribute('tabindex');
      element.removeAttribute('role');
      element.removeAttribute('aria-label');
      element.setAttribute('aria-hidden', 'true');
      return marker;
    });
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private addCurated(): void {
    const map = this.map;
    if (!map || this.destroyed) return;
    const sources = curatedSources(this.features);
    for (const [id, spec] of Object.entries(sources)) {
      if (!map.getSource(id)) map.addSource(id, spec);
    }
    for (const layer of curatedLayers(this.visibility, this.selectedId)) {
      if (!map.getLayer(layer.id)) map.addLayer(layer);
    }
  }

  private onLoad(): void {
    if (this.fellBack || this.destroyed) return;
    this.clearTimer();
    this.setStatus('ready');
    this.updateAttributes();
  }

  private onError(e: { error?: { status?: number }; sourceId?: string }): void {
    if (this.fellBack || this.destroyed) return;
    if (e.sourceId?.startsWith(CURATED_PREFIX)) return; // bundled geometry problem, not the basemap
    if (this.status === 'ready' && e.error?.status === 404) return; // an empty tile is not a basemap failure
    this.fallBack();
  }

  /** Tile or style failure or timeout: plain background, bundled land, curated layers (Req 3.9). */
  private fallBack(): void {
    const map = this.map;
    if (!map || this.fellBack || this.destroyed) return;
    this.fellBack = true;
    this.clearTimer();
    this.setStatus('tile-error');
    this.mountAttribution();
    map.setStyle(buildFallbackStyle(this.features, this.visibility, this.selectedId, this.opts.landUrl), { diff: false });
  }

  private onClick(point: Parameters<MapLibreMap['queryRenderedFeatures']>[0]): void {
    const map = this.map;
    if (!map) return;
    const layers = CLICKABLE_LAYER_IDS.filter((id) => map.getLayer(id));
    const hit = layers.length ? map.queryRenderedFeatures(point, { layers })[0] : undefined;
    const id = hit?.properties?.id;
    this.opts.onSelect?.(typeof id === 'string' ? id : null);
  }

  private updateAttributes(): void {
    const map = this.map;
    if (!map) return;
    const c = map.getCenter();
    this.opts.container.dataset.zoom = formatZoom(map.getZoom());
    this.opts.container.dataset.center = formatCenter(c.lng, c.lat);
  }
}
