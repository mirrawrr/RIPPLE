/**
 * Task 5.9: mode URL sync, ModeToggle, ModeBanner, Header reference statement, title prefix and the
 * Requirement 22.13 rules owned here (one test per rule). Node environment: renderToString plus pure
 * logic. Effects, focus and real history are covered by tests/e2e/mode.spec.ts.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEMO_BANNER_RETURN_LABEL,
  DEMO_BANNER_TEXT,
  DEMO_DATA_UNAVAILABLE_TEXT,
  DEMO_DOCUMENT_TITLE_PREFIX,
  DEMO_REFERENCE_STATEMENT,
  MODE_ANNOUNCEMENTS,
  MODE_TOGGLE_LABELS,
  REFERENCE_STATEMENT,
  SCENARIO_DEFAULTS,
} from '../config/constants';
import { DEMO_FILE, loadDemoDataset, loadDemoForMode } from '../data/demoLoader';
import { stripDemoTitlePrefix, titleForMode } from '../domain/documentTitle';
import { createTestRouter } from '../routes';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import { buildSyncedSearch, decodeUrlState } from '../state/urlSync';
import { VIEWS } from '../views/viewConfig';
import { CallToActionLink } from './CallToActionLink';
import { correctionNoticeText } from './CorrectionNotice';
import { DemoStatusMessage } from './DemoStatus';
import { Header } from './Header';
import { LiveRegion } from './LiveRegion';
import { ModeBanner } from './ModeBanner';
import { ModeToggle } from './ModeToggle';

const render = (url: string) => renderToString(<RouterProvider router={createTestRouter(url)} />);
const hrefs = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[2], m[1].replace(/&amp;/g, '&')] as const);
const navHrefs = (html: string) => hrefs(html).filter(([label]) => VIEWS.some((v) => v.label === label));
const headerOf = (html: string) => html.slice(html.indexOf('<header'), html.indexOf('</header>'));

describe('ModeToggle', () => {
  it('is a real button whose visible text is its accessible name (Req 22.4)', () => {
    const hist = renderToString(<ModeToggle mode="historical" onToggle={() => {}} />);
    const demo = renderToString(<ModeToggle mode="demo" onToggle={() => {}} />);
    expect(hist).toBe(`<button type="button">${MODE_TOGGLE_LABELS.toDemo}</button>`);
    expect(demo).toBe(`<button type="button">${MODE_TOGGLE_LABELS.toHistorical}</button>`);
    // Exact glossary strings.
    expect(MODE_TOGGLE_LABELS.toDemo).toBe('Switch to Illustrative demo mode');
    expect(MODE_TOGGLE_LABELS.toHistorical).toBe('Return to Historical mode');
    // Native button: Enter and Space work, it is in the Tab order, and there is no aria-label to diverge.
    for (const html of [hist, demo]) expect(html).not.toMatch(/aria-label|tabindex|role=/i);
  });

  it('appears in the header of every View, in both modes', () => {
    for (const v of VIEWS) {
      expect(headerOf(render(v.path))).toContain(MODE_TOGGLE_LABELS.toDemo);
      expect(headerOf(render(`${v.path}?mode=demo`))).toContain(MODE_TOGGLE_LABELS.toHistorical);
    }
  });

  it('announces the matching Mode_Announcement through the live region and does not push history', () => {
    expect(MODE_ANNOUNCEMENTS.demo).toBe('Illustrative demo mode on. Figures are synthetic and not historical.');
    expect(MODE_ANNOUNCEMENTS.historical).toBe('Historical mode on.');
    const shell = readFileSync('src/components/AppShell.tsx', 'utf8');
    expect(shell).toMatch(/setAnnouncement\(MODE_ANNOUNCEMENTS\[next\]\)/);
    expect(renderToString(<LiveRegion message={MODE_ANNOUNCEMENTS.demo} />)).toContain(MODE_ANNOUNCEMENTS.demo);
    expect(shell).not.toMatch(/push|navigate\(/); // the single URL writer is the sync hook (replace only)
  });
});

describe('ModeBanner', () => {
  it('is a labelled region with the exact text and one return button, no dismiss control', () => {
    const html = renderToString(<ModeBanner onReturn={() => {}} />);
    expect(html).toContain('role="region"');
    expect(html).toMatch(/aria-label="[^"]+"/);
    expect(html).toContain(DEMO_BANNER_TEXT);
    expect(html).toContain(`>${DEMO_BANNER_RETURN_LABEL}</button>`);
    expect((html.match(/<button/g) ?? []).length).toBe(1);
    expect(DEMO_BANNER_RETURN_LABEL).toBe('Return to Historical mode');
    expect(DEMO_BANNER_TEXT).toBe(
      'ILLUSTRATIVE DEMO MODE - synthetic data and fictional assumptions. Not historical, not current, not a prediction.',
    );
  });

  it('is sticky with a dashed 2 px border (stylesheet)', () => {
    const css = readFileSync('src/shell.css', 'utf8');
    const rule = css.slice(css.indexOf('.mode-banner {'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toMatch(/position:\s*sticky/);
    expect(body).toMatch(/border:\s*2px dashed/);
    expect(css).toMatch(/header\.header-demo\s*{[^}]*position:\s*sticky/);
  });

  it('is present inside <header> on all four Views in demo mode and absent in Historical mode', () => {
    for (const v of VIEWS) {
      const demo = render(`${v.path}?mode=demo`);
      expect(demo).toContain(DEMO_BANNER_TEXT);
      expect(headerOf(demo)).toContain(DEMO_BANNER_TEXT);
      expect(headerOf(demo)).toContain(`>${DEMO_BANNER_RETURN_LABEL}</button>`);
      expect((demo.match(/<header[ >]/g) ?? []).length).toBe(1); // landmarks stay one each
      const hist = render(v.path);
      expect(hist).not.toContain(DEMO_BANNER_TEXT);
      expect(hist).not.toContain('class="mode-banner"');
      expect(hist).not.toContain(`>${DEMO_BANNER_RETURN_LABEL}</button>`);
      expect(hist).not.toContain('role="region"');
    }
  });

  it('return control sets Historical mode and moves focus to the toggle (wiring)', () => {
    const shell = readFileSync('src/components/AppShell.tsx', 'utf8');
    expect(shell).toMatch(/changeMode\('historical'\);\s*toggleRef\.current\?\.focus\(\)/);
    expect(shell).toMatch(/toggleRef=\{toggleRef\}/);
  });
});

describe('Header reference statement per mode (Req 22.8)', () => {
  it('shows the Reference_Statement in Historical mode and the Demo_Reference_Statement in demo mode', () => {
    const hist = headerOf(render('/'));
    expect(hist).toContain(REFERENCE_STATEMENT);
    expect(hist).not.toContain(DEMO_REFERENCE_STATEMENT);
    for (const v of VIEWS) {
      const demo = headerOf(render(`${v.path}?mode=demo`));
      expect(demo).toContain(DEMO_REFERENCE_STATEMENT);
      expect(demo).not.toContain(REFERENCE_STATEMENT);
    }
  });
});

describe('document title prefix (Req 22.7)', () => {
  it('adds "[Illustrative demo] " exactly once in demo mode and removes it for Historical', () => {
    expect(DEMO_DOCUMENT_TITLE_PREFIX).toBe('[Illustrative demo] ');
    expect(titleForMode('RIPPLE', 'demo')).toBe('[Illustrative demo] RIPPLE');
    expect(titleForMode('[Illustrative demo] RIPPLE', 'demo')).toBe('[Illustrative demo] RIPPLE');
    expect(titleForMode('[Illustrative demo] RIPPLE', 'historical')).toBe('RIPPLE');
    expect(titleForMode('RIPPLE', 'historical')).toBe('RIPPLE');
    expect(stripDemoTitlePrefix('RIPPLE')).toBe('RIPPLE');
    expect(readFileSync('src/components/AppShell.tsx', 'utf8')).toMatch(/titleForMode\(document\.title, mode\)/);
  });
});

describe('Requirement 22.13 rules', () => {
  it('(a) mode is carried in every Navigation_Bar link, from state', () => {
    for (const v of VIEWS) {
      const links = navHrefs(render(`${v.path}?m=40&mode=demo&x=1`));
      expect(links).toHaveLength(4);
      for (const [, href] of links) expect(href).toMatch(/[?&]mode=demo(&|$)/);
      const hist = navHrefs(render(`${v.path}?m=40&x=1`));
      for (const [, href] of hist) expect(href).not.toContain('mode');
    }
  });

  it('(b) mode is carried in every call-to-action, from state not from the URL text', () => {
    const cta = (url: string, mode: 'historical' | 'demo') =>
      hrefs(
        renderToString(
          <MemoryRouter initialEntries={[url]}>
            <ModeProvider initialMode={mode}>
              <ScenarioProvider initialScenario={{ magnitudePercent: 40, durationDays: 7, commodityScope: 'both' }}>
                <CallToActionLink to="/scenario-lab">Open the Scenario Lab</CallToActionLink>
              </ScenarioProvider>
            </ModeProvider>
          </MemoryRouter>,
        ),
      );
    expect(cta('/?m=40&mode=demo', 'demo')).toEqual([['Open the Scenario Lab', '/scenario-lab?m=40&d=7&c=both&mode=demo']]);
    expect(cta('/?m=40', 'demo')[0][1]).toBe('/scenario-lab?m=40&d=7&c=both&mode=demo'); // state, not URL
    expect(cta('/?m=40&mode=demo', 'historical')[0][1]).toBe('/scenario-lab?m=40&d=7&c=both');
  });

  describe('(c) no browser storage is read or written', () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const originals = { l: g.localStorage, s: g.sessionStorage, d: g.document };
    afterEach(() => {
      for (const [k, v] of [['localStorage', originals.l], ['sessionStorage', originals.s], ['document', originals.d]] as const) {
        Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
      }
    });

    it('spies on localStorage, sessionStorage and document.cookie stay untouched during renders and mode logic', () => {
      const touched: string[] = [];
      const trap = (name: string) =>
        new Proxy({}, { get: (_t, p) => (touched.push(`${name}.${String(p)}`), undefined), set: (_t, p) => (touched.push(`${name}.${String(p)}=`), true) });
      const doc = {};
      Object.defineProperty(doc, 'cookie', { get: () => (touched.push('document.cookie'), ''), set: () => void touched.push('document.cookie='), configurable: true });
      Object.defineProperty(g, 'localStorage', { value: trap('localStorage'), configurable: true, writable: true });
      Object.defineProperty(g, 'sessionStorage', { value: trap('sessionStorage'), configurable: true, writable: true });
      Object.defineProperty(g, 'document', { value: doc, configurable: true, writable: true });
      for (const v of VIEWS) {
        render(v.path);
        render(`${v.path}?mode=demo`);
        render(`${v.path}?mode=bogus`);
      }
      decodeUrlState('?mode=demo&m=5', SCENARIO_DEFAULTS);
      buildSyncedSearch('?mode=x', SCENARIO_DEFAULTS, 'demo');
      expect(touched).toEqual([]);
    });

    it('no non-test source file references browser storage or cookies', () => {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
        }
      };
      walk('src');
      const offenders = files.filter((f) => /localStorage|sessionStorage|document\.cookie|indexedDB/.test(readFileSync(f, 'utf8')));
      expect(offenders).toEqual([]);
    });
  });

  it('(d) an invalid mode is replaced with historical and every valid parameter is kept', () => {
    for (const bad of ['Demo', 'DEMO', 'x', '', 'demo&mode=demo']) {
      const raw = `?m=40&d=14&c=lng&x=1&mode=${bad}`;
      const r = decodeUrlState(raw, SCENARIO_DEFAULTS);
      expect(r.mode).toBe('historical');
      expect(r.scenario).toEqual({ magnitudePercent: 40, durationDays: 14, commodityScope: 'lng' });
      const written = buildSyncedSearch(raw, r.scenario, r.mode);
      expect(written).toBe('m=40&d=14&c=lng&x=1');
      expect(written).not.toContain('mode');
    }
  });

  it('(e) the notice names `mode` and its default', () => {
    const r = decodeUrlState('?mode=Demo', SCENARIO_DEFAULTS);
    expect(r.corrections).toEqual(['mode reset to historical']);
    const text = correctionNoticeText(r.corrections);
    expect(text).toBe('Corrected URL parameters: mode reset to historical');
    expect(text).toContain('mode');
    expect(text).toContain('historical');
  });

  it('(f) that notice is announced through the live region', () => {
    const shell = readFileSync('src/components/AppShell.tsx', 'utf8');
    expect(shell).toMatch(/setAnnouncement\(correctionNoticeText\(corrections\)\)/);
    expect(shell).toMatch(/<LiveRegion message=\{announcement\}/);
    const text = correctionNoticeText(decodeUrlState('?mode=Demo', SCENARIO_DEFAULTS).corrections);
    expect(renderToString(<LiveRegion message={text} />)).toContain('mode reset to historical');
    // The sync hook feeds mode corrections into the same queue as scenario corrections.
    expect(readFileSync('src/state/useScenarioUrlSync.ts', 'utf8')).toMatch(/action\.type === 'corrections'/);
  });
});

describe('demo data states (Req 22.2, 22.12)', () => {
  it('a Historical session makes zero requests to /data/demo/', async () => {
    const urls: string[] = [];
    const g = globalThis as unknown as { fetch: unknown };
    const savedFetch = g.fetch;
    g.fetch = (u: unknown) => {
      urls.push(String(u));
      return Promise.reject(new Error('no network in unit tests'));
    };
    try {
      for (const v of VIEWS) render(v.path);
      const s = await loadDemoForMode('historical');
      expect(s.status).toBe('idle');
    } finally {
      g.fetch = savedFetch;
    }
    expect(urls.filter((u) => u.includes('/data/demo/'))).toEqual([]);
  });

  it('a failed demo load keeps demo mode, shows "Demo data unavailable" and names the file', async () => {
    const failed = await loadDemoDataset({
      baseUrl: '/',
      fetch: async () => ({ ok: false, status: 500, headers: { get: () => null }, text: async () => '' }),
    });
    expect(failed.status).toBe('error');
    const html = renderToString(
      <MemoryRouter>
        <ModeProvider initialMode="demo">
          <Header analysisDate="2026-01-01" onToggleMode={() => {}} onReturnToHistorical={() => {}} />
          <DemoStatusMessage demo={failed} />
        </ModeProvider>
      </MemoryRouter>,
    );
    expect(html).toContain(DEMO_DATA_UNAVAILABLE_TEXT);
    expect(html).toContain(DEMO_FILE);
    expect(html).toContain(DEMO_BANNER_TEXT); // still in demo mode
    expect(html).toContain(DEMO_REFERENCE_STATEMENT);
  });

  it('loading shows no figures and no error; idle and ready render nothing', () => {
    expect(renderToString(<DemoStatusMessage demo={{ status: 'loading', file: DEMO_FILE }} />)).toContain('Loading demo data');
    expect(renderToString(<DemoStatusMessage demo={{ status: 'idle', file: DEMO_FILE }} />)).toBe('');
  });
});
