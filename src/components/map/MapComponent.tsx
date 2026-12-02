/**
 * MapComponent (task 11.4; Req 3.1, 3.2, 3.3, 3.6, 3.7, 3.9, 14.11): MapLibre map of the Strait of Hormuz
 * region with four layer toggles, feature selection, a Reset view button and failure notices.
 * It draws only the curated `features` it is given and the basemap. It never reads demo data.
 * `children` is a slot that is always rendered (the text alternative of task 11.5), also when the map fails.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import './map.css';
import type { MapFeature, MapLayer } from '../../data/schema';
import { MapController } from './MapController';
import {
  DEFAULT_LAYER_VISIBILITY,
  MAP_LAYER_LIST,
  shouldShowIllustrativeLabel,
  type MapCameraConfig,
  type MapLayerVisibility,
} from './mapConfig';
import {
  ILLUSTRATIVE_ROUTE_LABEL,
  MAP_LAYERS_LEGEND,
  MAP_LOADING_TEXT,
  MAP_RESET_LABEL,
  NO_VERIFIED_MAP_FEATURES_TEXT,
  TILE_ERROR_NOTICE,
  WEBGL_UNAVAILABLE_NOTICE,
  type MapStatus,
} from './mapConstants';

export interface MapComponentProps {
  /** Curated features only. */
  features: readonly MapFeature[];
  selectedId?: string | null;
  onSelect?: (feature: MapFeature | null) => void;
  initialCamera?: MapCameraConfig;
  onStatusChange?: (status: MapStatus) => void;
  /** Always rendered below the map, also in failure states. */
  children?: ReactNode;
}

export interface MapViewProps {
  status: MapStatus;
  features: readonly MapFeature[];
  visibility: MapLayerVisibility;
  onToggleLayer: (layer: MapLayer, visible: boolean) => void;
  onReset: () => void;
  hostRef?: RefObject<HTMLDivElement>;
  children?: ReactNode;
}

/** Presentational part: statuses, notices, toggles, the illustrative label and the slot. */
export function MapView({ status, features, visibility, onToggleLayer, onReset, hostRef, children }: MapViewProps) {
  const unavailable = status === 'webgl-unavailable';
  return (
    <div className="map-root">
      {status === 'loading' && (
        <p role="status" className="map-notice">
          {MAP_LOADING_TEXT}
        </p>
      )}
      {status === 'tile-error' && (
        <p role="status" className="map-notice map-notice-alert">
          {TILE_ERROR_NOTICE}
        </p>
      )}
      {unavailable && (
        <p role="status" className="map-notice map-notice-alert">
          {WEBGL_UNAVAILABLE_NOTICE}
        </p>
      )}
      <div
        ref={hostRef}
        className={unavailable ? 'map-container map-container-unavailable' : 'map-container'}
        data-map-container=""
        data-status={status}
      />
      {!unavailable && (
        <div className="map-controls">
          <button type="button" className="map-reset" onClick={onReset}>
            {MAP_RESET_LABEL}
          </button>
          <fieldset className="map-layers">
            <legend>{MAP_LAYERS_LEGEND}</legend>
            {MAP_LAYER_LIST.map((l) => (
              <label key={l.id} className="map-layer-toggle">
                <input
                  type="checkbox"
                  checked={visibility[l.id]}
                  onChange={(e) => onToggleLayer(l.id, e.currentTarget.checked)}
                />
                <span
                  className={l.dashed ? 'map-layer-swatch map-layer-swatch-dashed' : 'map-layer-swatch'}
                  style={l.dashed ? { borderTopColor: l.color } : { backgroundColor: l.color }}
                  aria-hidden="true"
                />
                {l.label}
              </label>
            ))}
          </fieldset>
        </div>
      )}
      {features.length === 0 && <p className="map-note">{NO_VERIFIED_MAP_FEATURES_TEXT}</p>}
      {shouldShowIllustrativeLabel(features, visibility) && <p className="map-note map-illustrative">{ILLUSTRATIVE_ROUTE_LABEL}</p>}
      <div className="map-slot">{children}</div>
    </div>
  );
}

export function MapComponent({ features, selectedId = null, onSelect, initialCamera, onStatusChange, children }: MapComponentProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<MapController | null>(null);
  const [status, setStatus] = useState<MapStatus>('loading');
  const [visibility, setVisibility] = useState<MapLayerVisibility>(DEFAULT_LAYER_VISIBILITY);

  // Latest props for callbacks and the one-time map construction.
  const latest = useRef({ features, visibility, selectedId, onSelect, onStatusChange, initialCamera });
  latest.current = { features, visibility, selectedId, onSelect, onStatusChange, initialCamera };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    const cur = latest.current;
    const controller = new MapController({
      container: host,
      features: cur.features,
      visibility: cur.visibility,
      selectedId: cur.selectedId,
      camera: cur.initialCamera,
      landUrl: new URL(`${import.meta.env.BASE_URL}basemap/natural-earth-hormuz-land.geojson`, window.location.href).href,
      onStatusChange: (s) => {
        setStatus(s);
        latest.current.onStatusChange?.(s);
      },
      onSelect: (id) => {
        const f = id === null ? null : (latest.current.features.find((x) => x.id === id) ?? null);
        latest.current.onSelect?.(f);
      },
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => controllerRef.current?.setFeatures(features), [features]);
  useEffect(() => controllerRef.current?.setSelected(selectedId), [selectedId]);

  const toggle = useCallback((layer: MapLayer, visible: boolean) => {
    setVisibility((v) => ({ ...v, [layer]: visible }));
    controllerRef.current?.setLayerVisible(layer, visible);
  }, []);

  return (
    <MapView
      status={status}
      features={features}
      visibility={visibility}
      onToggleLayer={toggle}
      onReset={() => controllerRef.current?.reset()}
      hostRef={hostRef}
    >
      {children}
    </MapView>
  );
}
