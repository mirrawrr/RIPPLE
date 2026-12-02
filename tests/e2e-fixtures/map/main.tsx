/**
 * TEST-ONLY fixture (never part of the production build). Mounts MapComponent on its own.
 * `?fixture=empty` (default): no features. `?fixture=synthetic`: clearly synthetic test geometry that
 * does NOT depict any real corridor, terminal or lane. Served by the Playwright fixture web server
 * (tests/e2e-fixtures/map/vite.config.ts, port 4175).
 */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MapComponent } from '../../../src/components/map/MapComponent';
import { MapFeatureSchema, type MapFeature } from '../../../src/data/schema';
import '../../../src/tokens.css';

const SUFFIX = '(synthetic test feature)';
const SYNTHETIC_BANNER = 'SYNTHETIC TEST FEATURES — not real corridors, terminals, routes or vessel positions';

const SYNTHETIC: MapFeature[] = [
  MapFeatureSchema.parse({
    id: 'test-corridor',
    name: `Test corridor ${SUFFIX}`,
    featureType: 'Synthetic test polygon',
    layer: 'transit-corridor',
    geometry: {
      type: 'Polygon',
      coordinates: [[[56.25, 26.0], [56.75, 26.0], [56.75, 26.5], [56.25, 26.5], [56.25, 26.0]]],
    },
    sourceRecordIds: [],
  }),
  MapFeatureSchema.parse({
    id: 'test-terminal',
    name: `Test terminal ${SUFFIX}`,
    featureType: 'Synthetic test point',
    layer: 'export-terminals',
    geometry: { type: 'Point', coordinates: [55.5, 26.9] },
    sourceRecordIds: [],
  }),
  MapFeatureSchema.parse({
    id: 'test-lane',
    name: `Test lane ${SUFFIX}`,
    featureType: 'Synthetic test line',
    layer: 'shipping-lanes',
    illustrative: true,
    geometry: { type: 'LineString', coordinates: [[55.0, 25.4], [57.0, 25.6], [58.0, 25.3]] },
    sourceRecordIds: [],
  }),
];

const params = new URLSearchParams(window.location.search);
const features: MapFeature[] = params.get('fixture') === 'synthetic' ? SYNTHETIC : [];

function Fixture() {
  const [selected, setSelected] = useState<MapFeature | null>(null);
  return (
    <>
      {features.length > 0 && (
        <p
          data-testid="synthetic-banner"
          style={{
            margin: '0 0 0.5rem',
            padding: '0.5rem 0.75rem',
            background: 'var(--color-surface)',
            color: 'var(--color-text)',
            border: '3px solid var(--color-alert)',
            fontWeight: 700,
          }}
        >
          {SYNTHETIC_BANNER}
        </p>
      )}
      <MapComponent features={features} selectedId={selected?.id ?? null} onSelect={setSelected}>
        <p data-testid="slot">Map text alternative slot (fixture)</p>
        <p data-testid="selected">{selected ? selected.name : 'Nothing selected'}</p>
      </MapComponent>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
);
