import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CLASS_LABELS, DEMO_MARKER, DEMO_REFERENCE_STATEMENT, ILLUSTRATIVE_LABEL, OLDER_PERIOD_NOTICE,
  REFERENCE_STATEMENT, SCENARIO_EXPOSURE_DISCLAIMER, SOURCE_UNAVAILABLE_TEXT,
} from '../../config/constants';
import {
  ClassLabel, DemoMarker, ExposureDisclaimer, LabelledFigure, LicenceAttribution,
  ObservationAgeNote, ReferenceStatement, SourceUnavailable,
} from './index';

const r = renderToString;
const count = (s: string, sub: string) => s.split(sub).length - 1;

describe('ClassLabel', () => {
  it('renders each label as visible text', () => {
    for (const l of Object.values(CLASS_LABELS)) {
      expect(r(<ClassLabel kind="historical" label={l} />)).toContain(`>${l}</span>`);
    }
    expect(r(<ClassLabel kind="demo" label="Illustrative" />)).toContain('>Illustrative</span>');
    expect(r(<ClassLabel kind="demo" label="Calculated" />)).toContain('data-class="Calculated"');
  });
  it('rejects Illustrative on the historical branch (types and runtime)', () => {
    // @ts-expect-error Illustrative is not a Historical view-model label
    expect(() => r(<ClassLabel kind="historical" label={ILLUSTRATIVE_LABEL} />)).toThrow(RangeError);
    // @ts-expect-error Historical is not a demo label
    expect(() => r(<ClassLabel kind="demo" label="Historical" />)).toThrow();
  });
});

describe('LabelledFigure', () => {
  it('has exactly one Class_Label and no marker for Historical', () => {
    const html = r(<LabelledFigure value={1234.5} unit="barrels" classLabel={{ kind: 'historical', label: 'Historical' }} />);
    expect(count(html, 'class="class-label"')).toBe(1);
    expect(html).toContain('1,234.5 barrels');
    expect(html).not.toContain(DEMO_MARKER);
  });
  it('adds the Demo_Marker only for demo Hypothetical/Calculated', () => {
    const f = (label: 'Illustrative' | 'Hypothetical' | 'Calculated') =>
      r(<LabelledFigure value={10} unit="demo units" classLabel={{ kind: 'demo', label }} />);
    expect(f('Illustrative')).not.toContain(DEMO_MARKER);
    for (const l of ['Hypothetical', 'Calculated'] as const) {
      const html = f(l);
      expect(html).toContain(DEMO_MARKER);
      expect(count(html, 'class="class-label"')).toBe(1);
    }
  });
  it('requires exactly one label at the type level', () => {
    // @ts-expect-error classLabel is required
    <LabelledFigure value={1} unit="u" />;
    // @ts-expect-error an array of labels is not accepted
    <LabelledFigure value={1} unit="u" classLabel={[{ kind: 'historical', label: 'Historical' }]} />;
    expect(true).toBe(true);
  });
});

describe('DemoMarker', () => {
  it('renders exactly the marker, not as a class label', () => {
    const html = r(<DemoMarker />);
    expect(html).toContain(`>${DEMO_MARKER}</span>`);
    expect(html).not.toContain('class-label');
  });
});

describe('ExposureDisclaimer', () => {
  it('always renders the disclaimer and one Calculated label', () => {
    for (const mode of ['historical', 'demo'] as const) {
      const html = r(<ExposureDisclaimer value={12.5} mode={mode} />);
      expect(html).toContain(SCENARIO_EXPOSURE_DISCLAIMER);
      expect(html).toContain('12.5 %');
      expect(count(html, 'class="class-label"')).toBe(1);
      expect(html).toContain('>Calculated</span>');
      expect(html.includes(DEMO_MARKER)).toBe(mode === 'demo');
    }
  });
  it('renders preformatted text unchanged with Calculated label and one disclaimer', () => {
    const html = r(<ExposureDisclaimer text="80 percent" mode="demo" />);
    expect(html).toContain('>80 percent<');
    expect(html).not.toContain('%');
    expect(count(html, SCENARIO_EXPOSURE_DISCLAIMER)).toBe(1);
    expect(count(html, 'class="class-label"')).toBe(1);
    expect(html).toContain(DEMO_MARKER);
  });
  it('is the only component that formats an exposure index', () => {
    const dir = __dirname;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.tsx') && !n.endsWith('.test.tsx'))) {
      if (f === 'ExposureDisclaimer.tsx') continue;
      expect(readFileSync(join(dir, f), 'utf8')).not.toMatch(/exposure/i);
    }
  });
});

describe('ReferenceStatement', () => {
  it('renders each mode exactly', () => {
    expect(r(<ReferenceStatement mode="historical" />)).toBe(`<p>${REFERENCE_STATEMENT}</p>`);
    expect(r(<ReferenceStatement mode="demo" />)).toBe(`<p>${DEMO_REFERENCE_STATEMENT}</p>`);
  });
});

describe('ObservationAgeNote', () => {
  const forbidden = /inaccurate|outdated|unreliable|wrong|incorrect/i;
  it('shows no notice at 12 months and the notice at 13', () => {
    const at12 = r(<ObservationAgeNote referencePeriodEnd="2024-01-31" analysisDate="2025-01-31" />);
    expect(at12).toContain('reference period ended 1 years and 0 months before the analysis date');
    expect(at12).not.toContain(OLDER_PERIOD_NOTICE);
    const at13 = r(<ObservationAgeNote referencePeriodEnd="2024-01-31" analysisDate="2025-02-28" />);
    expect(at13).toContain('1 years and 1 months');
    expect(at13).toContain(OLDER_PERIOD_NOTICE);
    expect(at12 + at13).not.toMatch(forbidden);
  });
});

describe('SourceUnavailable and LicenceAttribution', () => {
  it('SourceUnavailable renders exact text', () => {
    expect(r(<SourceUnavailable />)).toContain(`>${SOURCE_UNAVAILABLE_TEXT}</span>`);
  });
  it('LicenceAttribution renders licence and attribution', () => {
    const html = r(<LicenceAttribution licence="CC BY 4.0" attribution="Data: Example Org" />);
    expect(html).toContain('CC BY 4.0');
    expect(html).toContain('Data: Example Org');
  });
});
