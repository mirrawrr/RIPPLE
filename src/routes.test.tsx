import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderToString } from 'react-dom/server';
import { RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CorrectionNotice } from './components/CorrectionNotice';
import { FooterContent, licenceRollUp } from './components/Footer';
import { DATASET_VERSION_UNAVAILABLE_TEXT, REFERENCE_STATEMENT } from './config/constants';
import { formatAnalysisDate } from './domain/analysisDate';
import { createTestRouter } from './routes';
import { VIEWS } from './views/viewConfig';

const render = (url: string, initialScenario?: { magnitudePercent: number; durationDays: number; commodityScope: 'oil' | 'lng' | 'both' }) =>
  renderToString(<RouterProvider router={createTestRouter(url, { initialScenario })} />);

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
const hrefs = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[2], m[1].replace(/&amp;/g, '&')] as const);

describe('shell structure per View', () => {
  for (const v of VIEWS) {
    it(`${v.label} (${v.path}): one h1, header, nav, main, footer; skip link first`, () => {
      const html = render(v.path);
      expect(count(html, /<h1[ >]/g)).toBe(1);
      expect(html).toContain(`>${v.label}</h1>`);
      for (const tag of ['header', 'nav', 'main', 'footer']) expect(count(html, new RegExp(`<${tag}[ >]`, 'g'))).toBe(1);
      expect(html.search(/<(a|button|input|select|textarea)\b/)).toBe(html.indexOf('<a href="#main-content"'));
      expect(html).toContain(REFERENCE_STATEMENT);
      expect(html).toContain(formatAnalysisDate(new Date()));
      expect(count(html, /aria-live="polite"/g)).toBe(1);
    });
  }

  // The rule (Header.tsx; Req 14.5) is that the app name is not a heading and each View owns the only h1.
  // Until Task 23.2 the Overview was a stub, so "no h2-h6 on /" stood in for it. The Overview now has
  // section headings, so the check targets the header itself, on every View and the investigation page.
  it('does not make the app name a heading', () => {
    for (const path of [...VIEWS.map((v) => v.path), '/investigations/hormuz']) {
      for (const url of [path, `${path}?mode=demo`]) {
        const html = render(url);
        const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
        expect(header, url).toContain('RIPPLE');
        expect(header, url).not.toMatch(/<h[1-6][ >]/);
        expect(html, url).not.toMatch(/<h[1-6][^>]*>RIPPLE</);
      }
    }
  });
});

describe('NavigationBar', () => {
  it('has four links and aria-current only on the active View', () => {
    for (const v of VIEWS) {
      const html = render(v.path);
      const links = hrefs(html).filter(([label]) => VIEWS.some((x) => x.label === label));
      expect(links).toHaveLength(4);
      expect(count(html, /aria-current="page"/g)).toBe(1);
      expect(html).toMatch(new RegExp(`aria-current="page"[^>]*>${v.label}</a>`));
    }
  });

  // Task 5.9: mode now comes from state (canonical position, right after m, d, c), not verbatim.
  it('carries the scenario, the mode (from state) and unrelated params', () => {
    const html = render('/explore?m=40&d=10&c=oil&x=1&mode=demo', { magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' });
    const links = hrefs(html).filter(([label]) => VIEWS.some((x) => x.label === label));
    expect(links.map(([, h]) => h)).toEqual([
      '/?m=40&d=10&c=oil&mode=demo&x=1',
      '/explore?m=40&d=10&c=oil&mode=demo&x=1',
      '/scenario-lab?m=40&d=10&c=oil&mode=demo&x=1',
      '/intelligence-brief?m=40&d=10&c=oil&mode=demo&x=1',
    ]);
  });

  it('does not carry a malformed mode param (state is historical; Task 5.9)', () => {
    const html = render('/scenario-lab?mode=DEMO');
    const links = hrefs(html).filter(([label]) => VIEWS.some((x) => x.label === label));
    expect(links).toHaveLength(4);
    expect(links.some(([, h]) => /mode/i.test(h))).toBe(false);
  });
});

describe('catch-all', () => {
  it('renders the Overview with a notice naming the path and keeps the query in links', () => {
    const html = render('/nope/here?m=40&x=1', { magnitudePercent: 40, durationDays: 7, commodityScope: 'both' });
    expect(count(html, /<h1[ >]/g)).toBe(1);
    expect(html).toContain('>Overview</h1>');
    expect(html).toContain('<code>/nope/here</code>');
    expect(html).toContain('was not found');
    expect(hrefs(html).some(([, h]) => h.startsWith('/explore?m=40&d=7&c=both&x=1'))).toBe(true);
    expect(count(html, /aria-current="page"/g)).toBe(1);
  });
});

describe('Footer', () => {
  it('shows the unavailable text while the dataset is loading', () => {
    const html = render('/');
    expect(html).toContain(DATASET_VERSION_UNAVAILABLE_TEXT);
  });

  it('shows version and build date when available, with a distinct licence roll-up', () => {
    const licences = licenceRollUp([
      { licence: 'L1', attributionRequirement: 'A1' },
      { licence: 'L1', attributionRequirement: 'A1' },
      { licence: 'L2', attributionRequirement: 'A2' },
    ]);
    expect(licences).toHaveLength(2);
    const html = renderToString(<FooterContent version={{ available: true, schemaVersion: '1.2.3', buildDate: '2026-01-02' }} licences={licences} />);
    expect(html).toContain('1.2.3');
    expect(html).toContain('2026-01-02');
    expect(html).toContain('L2. A2');
    expect(html).not.toContain(DATASET_VERSION_UNAVAILABLE_TEXT);
  });

  it('renders no roll-up list and the unavailable text when nothing is loaded', () => {
    const html = renderToString(<FooterContent version={{ available: false, text: DATASET_VERSION_UNAVAILABLE_TEXT }} licences={[]} />);
    expect(html).toContain(DATASET_VERSION_UNAVAILABLE_TEXT);
    expect(html).not.toContain('<ul');
  });
});

describe('CorrectionNotice', () => {
  it('renders corrections with a dismiss button, and nothing when empty', () => {
    const html = renderToString(<CorrectionNotice corrections={['m (x) reset to 25', 'd (y) reset to 7']} onDismiss={() => {}} />);
    expect(html).toContain('m (x) reset to 25; d (y) reset to 7');
    expect(html).toContain('Dismiss');
    expect(renderToString(<CorrectionNotice corrections={[]} onDismiss={() => {}} />)).toBe('');
  });
});

describe('source-level mounting rules', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk('src');

  it('calls useScenarioUrlSync exactly once outside tests and its own module', () => {
    const calls = files
      .filter((f) => !f.endsWith('useScenarioUrlSync.ts'))
      .flatMap((f) => readFileSync(f, 'utf8').match(/useScenarioUrlSync\(\)/g) ?? []);
    expect(calls).toHaveLength(1);
  });

  // Task 5.9: routes.tsx mounts DemoDatasetProvider and DemoStatus reads it; nothing else in the shell or
  // the Views touches the demo loader or provider (the Curated path never reaches demo code).
  it('only routes.tsx and DemoStatus import the demo loader or provider from the shell and Views', () => {
    const shell = files.filter((f) => /(routes|App|AppShell|Footer|Header|NavigationBar|ModeToggle|ModeBanner)\.tsx$/.test(f) || f.includes('views'));
    for (const f of shell) {
      if (f.endsWith('routes.tsx')) continue;
      // No View imports the demo loader or provider. Task 9.4 let the Scenario Lab do so; Task 23.2 moved that
      // access into the single approved hook src/data/useViewModelInputs.ts, which the Overview also uses.
      expect(readFileSync(f, 'utf8')).not.toMatch(/^\s*import[^;]*(demoLoader|DemoDatasetProvider)/m);
    }
    const importers = files.filter((f) => /^\s*import[^;]*(demoLoader|DemoDatasetProvider)/m.test(readFileSync(f, 'utf8')));
    expect(importers.map((f) => f.replace(/\\/g, '/')).sort()).toEqual(['src/components/DemoStatus.tsx', 'src/data/DemoDatasetProvider.tsx', 'src/data/useViewModelInputs.ts', 'src/routes.tsx']);
  });
});
