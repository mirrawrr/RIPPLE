/**
 * Task 11.5 and Task 23.1: Explore View, FeatureDetailCard, MapTextAlternative and the theme foundation.
 * Node environment with a mocked 'maplibre-gl' (as in map.test.tsx). Real rendering, tiles and WebGL are
 * covered by tests/e2e/explore.spec.ts. Features here are synthetic test fixtures, never shown in the app.
 */
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => {
  class FakeMap {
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
    on = vi.fn();
    getCenter = () => ({ lng: 56.5, lat: 26.25 });
    getZoom = () => 8;
  }
  class Plain {}
  return { Map: FakeMap, AttributionControl: Plain, NavigationControl: Plain, Marker: Plain };
});

import { FeatureDetailCard } from '../../components/map/FeatureDetailCard';
import { MapTextAlternative } from '../../components/map/MapTextAlternative';
import { featureToEvidenceItem } from '../../components/map/featureEvidence';
import {
  EXPLORE_COVERAGE_NOTE,
  MAP_TEXT_ALTERNATIVE_EMPTY_TEXT,
  NO_FEATURE_SELECTED_TEXT,
  NO_SOURCE_RECORDS_TEXT,
  SHOW_EVIDENCE_LABEL,
} from '../../components/map/exploreConstants';
import { ILLUSTRATIVE_ROUTE_LABEL, MAP_LOADING_TEXT, NO_VERIFIED_MAP_FEATURES_TEXT } from '../../components/map/mapConstants';
import { MapFeatureSchema, type MapFeature } from '../../data/schema';
import { ExploreBody } from '../ExploreView';
import ExploreMapPanel from './ExploreMapPanel';

const feature = (id: string, extra: Record<string, unknown> = {}): MapFeature =>
  MapFeatureSchema.parse({
    id,
    name: `Test ${id} (synthetic test feature)`,
    featureType: 'Test type',
    layer: 'export-terminals',
    geometry: { type: 'Point', coordinates: [56.5, 26.25] },
    sourceRecordIds: [],
    ...extra,
  });

const withSources = feature('f-src', {
  sourceRecordIds: ['src-test-1'],
  figures: [{ label: 'Test figure', value: 1234, unit: 'test units', classLabel: 'Historical', sourceRecordIds: ['src-test-1'] }],
});
const noSources = feature('f-none');

describe('constants', () => {
  it('keeps the exact user-visible text', () => {
    expect(NO_SOURCE_RECORDS_TEXT).toBe('No Source_Records available for this feature');
    expect(NO_FEATURE_SELECTED_TEXT).toBe('Select a map feature to see its details.');
    expect(SHOW_EVIDENCE_LABEL).toBe('Show evidence');
    expect(MAP_TEXT_ALTERNATIVE_EMPTY_TEXT.startsWith('No verified map features are loaded yet.')).toBe(true);
    expect(EXPLORE_COVERAGE_NOTE).toBe(
      'The case-study region shown is the Strait of Hormuz. RIPPLE does not yet hold verified global feature data.',
    );
  });
});

describe('FeatureDetailCard', () => {
  const noop = () => {};
  it('shows the neutral prompt when nothing is selected', () => {
    const html = renderToString(<FeatureDetailCard feature={null} onShowEvidence={noop} />);
    expect(html).toContain(NO_FEATURE_SELECTED_TEXT);
    expect(html).not.toContain(SHOW_EVIDENCE_LABEL);
  });

  it('shows name, type, layer, a figure with its Class_Label, and the no-sources text', () => {
    const html = renderToString(<FeatureDetailCard feature={noSources} onShowEvidence={noop} />);
    expect(html).toContain('Test f-none (synthetic test feature)');
    expect(html).toContain('Test type');
    expect(html).toContain('Export terminals');
    expect(html).toContain(NO_SOURCE_RECORDS_TEXT);
    expect(html).toContain(SHOW_EVIDENCE_LABEL);
  });

  it('shows each figure with Class_Label "Historical" and omits the no-sources text when sources exist', () => {
    const html = renderToString(<FeatureDetailCard feature={withSources} onShowEvidence={noop} />);
    expect(html).toContain('Test figure');
    expect(html).toContain('test units');
    expect(html).toContain('data-class="Historical"');
    expect(html).not.toContain(NO_SOURCE_RECORDS_TEXT);
  });

  it('flags an illustrative lane', () => {
    const lane = feature('f-lane', {
      layer: 'shipping-lanes',
      illustrative: true,
      geometry: { type: 'LineString', coordinates: [[56, 26], [57, 26.5]] },
    });
    expect(renderToString(<FeatureDetailCard feature={lane} onShowEvidence={noop} />)).toContain(ILLUSTRATIVE_ROUTE_LABEL);
  });
});

describe('featureToEvidenceItem', () => {
  it('builds a curated map-feature item with the feature source ids unchanged', () => {
    const item = featureToEvidenceItem(withSources);
    expect(item).toMatchObject({ source: 'curated', kind: 'map-feature', id: 'f-src', sourceRecordIds: ['src-test-1'] });
    expect(item.label).toBe(withSources.name);
  });

  it('keeps an empty source list empty', () => {
    expect(featureToEvidenceItem(noSources).sourceRecordIds).toEqual([]);
  });
});

describe('MapTextAlternative', () => {
  it('lists every feature name and type as a button', () => {
    const html = renderToString(
      <MapTextAlternative features={[withSources, noSources]} selectedId="f-src" onSelect={() => {}} visible={false} />,
    );
    expect((html.match(/<button/g) ?? []).length).toBe(2);
    expect(html).toContain('Test f-src (synthetic test feature)');
    expect(html).toContain('Test f-none (synthetic test feature)');
    expect(html).toContain('(Test type)');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('map-text-alternative-hidden');
  });

  it('is visible when asked and states honestly that there are no features', () => {
    const html = renderToString(<MapTextAlternative features={[]} selectedId={null} onSelect={() => {}} visible />);
    expect(html).toContain(MAP_TEXT_ALTERNATIVE_EMPTY_TEXT);
    expect(html).not.toContain('map-text-alternative-hidden');
    expect(html).not.toContain('<button');
  });
});

describe('ExploreView', () => {
  it('renders the heading, the evidence control, a visible loading state and the coverage note', () => {
    const html = renderToString(<ExploreBody features={[]} />);
    expect(html).toContain('>Explore</h1>');
    expect(html).toContain('Open evidence panel');
    expect(html).toContain(MAP_LOADING_TEXT);
    expect(html).toContain(EXPLORE_COVERAGE_NOTE);
  });

  it('the map panel passes dataset features to the map, with the empty card and the empty text alternative', () => {
    const empty = renderToString(<ExploreMapPanel features={[]} />);
    expect(empty).toContain(NO_VERIFIED_MAP_FEATURES_TEXT);
    expect(empty).toContain(NO_FEATURE_SELECTED_TEXT);
    expect(empty).toContain(MAP_TEXT_ALTERNATIVE_EMPTY_TEXT);
    expect(empty).toContain('data-map-container');
    const full = renderToString(<ExploreMapPanel features={[withSources]} />);
    expect(full).not.toContain(NO_VERIFIED_MAP_FEATURES_TEXT);
    expect(full).toContain('Test f-src (synthetic test feature)');
  });
});

describe('source rules', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  it('the new Explore files import no demo code', () => {
    for (const p of [
      'src/views/ExploreView.tsx',
      'src/views/explore/ExploreMapPanel.tsx',
      'src/components/map/FeatureDetailCard.tsx',
      'src/components/map/MapTextAlternative.tsx',
      'src/components/map/featureEvidence.ts',
    ]) {
      expect(read(p)).not.toMatch(/^\s*import[^;]*demo/im);
    }
  });

  it('the map module is loaded lazily from the View', () => {
    const view = read('src/views/ExploreView.tsx');
    expect(view).toMatch(/lazy\(\(\) => import\('\.\/explore\/ExploreMapPanel'\)\)/);
    expect(view).not.toMatch(/^import[^;]*MapComponent/m);
  });
});

describe('theme foundation (Task 23.1)', () => {
  const css = readFileSync('src/shell.css', 'utf8');
  const tokens = readFileSync('src/tokens.css', 'utf8');
  it('uses the palette tokens, not system colours', () => {
    expect(css).not.toMatch(/\bCanvas(Text)?\b/);
    expect(css).toMatch(/body\s*{[^}]*background:\s*var\(--color-bg\)/);
    expect(css).toMatch(/body\s*{[^}]*color:\s*var\(--color-text\)/);
    expect(css).toMatch(/\.mode-banner\s*{[^}]*border:\s*2px dashed var\(--color-alert\)/);
    expect(css).toMatch(/a\[aria-current='page'\]\s*{[^}]*var\(--color-interactive\)/);
  });
  it('defines the type scale, muted text and focus ring', () => {
    expect(css).toMatch(/font-size:\s*1rem/);
    expect(css).toMatch(/line-height:\s*1\.5/);
    expect(css).toContain('tabular-nums');
    expect(tokens).toContain('--font-sans');
    expect(tokens).toContain('--color-text-muted');
    expect(tokens).toMatch(/--focus-ring-width:\s*3px/);
  });
  it('defines no animation or transition', () => {
    expect(css).not.toMatch(/@keyframes|animation:|transition:/);
  });
  it('the shell stylesheet has no hard-coded colours outside tokens', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
