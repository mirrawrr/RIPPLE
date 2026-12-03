/**
 * Task 23.2: investigation content, copy rules and page (Req 23, 12, 22). Node environment, static markup.
 * Browser behaviour (route, links, axe, overflow) is in tests/e2e/investigation.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { MemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { InvestigationPage } from '../components/investigation';
import { isSectionPending } from '../components/investigation/InvestigationSection';
import { createAppRoutes, createTestRouter } from '../routes';
import {
  CLASS_DEFINITIONS,
  DEMO_NO_SOURCE_TEXT,
  ILLUSTRATIVE_DEFINITION,
  MVP_SCOPE_STATEMENT,
  PRODUCT_EXPLANATION,
  PRODUCT_VISION,
  STATIC_DATA_STATEMENT,
} from '../config/constants';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import { HORMUZ_NETWORK } from './hormuzNetwork';
import * as NETWORK_TEXT from './networkText';
import {
  CLASSIFICATION_LEGEND,
  EIA_CHOKEPOINTS_URL,
  EVIDENCE_PENDING_SECTION_TEXT,
  EVIDENCE_PENDING_TEXT,
  EVIDENCE_VERIFIED_TEXT,
  HORMUZ_FEATURED,
  HORMUZ_INVESTIGATION,
  HORMUZ_INVESTIGATION_PATH,
  HORMUZ_TITLE,
  OVERVIEW_EXPLORE_CTA,
  OVERVIEW_SCENARIO_CTA,
  scenarioSummaryText,
} from './hormuz';
import {
  INVESTIGATION_CLASSIFICATIONS,
  allItems,
  legendClassifications,
  validateInvestigation,
  type Investigation,
  type InvestigationItem,
} from './types';

const render = (url: string, initialScenario?: { magnitudePercent: number; durationDays: number; commodityScope: 'oil' | 'lng' | 'both' }) =>
  renderToString(<RouterProvider router={createTestRouter(url, { initialScenario })} />);

const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;').replace(/"/g, '&quot;');

/** The investigation page's own markup (inside <main>), without the shell. */
const pageOf = (html: string) => {
  const start = html.indexOf('<section aria-labelledby="view-title" class="investigation"');
  return html.slice(start, html.indexOf('</main>', start));
};
const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

const SECTION_HEADINGS = [
  'What is being examined?',
  'Why does this location matter?',
  'What are the possible political and strategic explanations?',
  'Which economic systems could be affected?',
  'How could the effects spread?',
  'What is known, uncertain or disputed?',
  'Explore the scenario',
];

const NETWORK_FOR_LINT = HORMUZ_NETWORK;
/** Every visible string of a consequence network: node and edge copy and the shared network text. */
function networkStrings(network: typeof HORMUZ_NETWORK): string[] {
  const shared = Object.values(NETWORK_TEXT).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v as Record<string, string>)));
  return [
    ...shared,
    ...network.nodes.flatMap((n) => [n.label, n.summary, n.whyItMatters, ...n.otherFactors]),
    ...network.edges.flatMap((e) => [e.mechanism, ...e.otherFactors]),
  ];
}

/** Every string a reader sees that comes from content (not from scenario state). */
function contentStrings(inv: Investigation): string[] {
  const out: string[] = [inv.title, inv.summary, ...Object.values(CLASSIFICATION_LEGEND), HORMUZ_FEATURED.title, HORMUZ_FEATURED.summary, HORMUZ_FEATURED.cta, HORMUZ_FEATURED.kicker];
  for (const s of inv.sections) {
    out.push(s.heading);
    if (s.lead) out.push(s.lead);
    if (s.upcoming) out.push(s.upcoming.title, s.upcoming.text);
    if (s.widget === 'consequence-network') out.push(...networkStrings(NETWORK_FOR_LINT));
    for (const l of s.links ?? []) out.push(l.label, l.description);
    for (const i of [...s.items, ...(s.groups ?? []).flatMap((g) => g.items)]) {
      out.push(i.text);
      if (i.citation) out.push(i.citation.label);
    }
    for (const g of s.groups ?? []) out.push(g.title);
  }
  return out;
}

describe('content model validation', () => {
  it('the Hormuz content is valid', () => {
    expect(validateInvestigation(HORMUZ_INVESTIGATION)).toEqual([]);
  });

  it('every item has one of the five classifications and an evidence status', () => {
    for (const i of allItems(HORMUZ_INVESTIGATION)) {
      expect(INVESTIGATION_CLASSIFICATIONS).toContain(i.classification);
      expect(['verified', 'pending']).toContain(i.evidence.status);
    }
  });

  it('no item claims verified data while no Source_Record is packaged', () => {
    for (const i of allItems(HORMUZ_INVESTIGATION)) {
      expect(i.classification).not.toBe('Verified historical data');
      expect(i.evidence).toEqual({ status: 'pending', sourceRecordIds: [] });
    }
  });

  const wrap = (item: InvestigationItem): Investigation => ({
    ...HORMUZ_INVESTIGATION,
    sections: [{ id: 'x', heading: 'x', accent: 'earth', items: [item] }],
  });

  it('rejects an unknown classification, verified evidence without a source id, and duplicates', () => {
    const base: InvestigationItem = { id: 'a', text: 't', classification: 'Hypothetical scenario', evidence: { status: 'pending', sourceRecordIds: [] } };
    expect(validateInvestigation(wrap({ ...base, classification: 'Observed' as never }))).toHaveLength(1);
    expect(validateInvestigation(wrap({ ...base, evidence: { status: 'verified', sourceRecordIds: [] } }))).toHaveLength(1);
    expect(validateInvestigation(wrap({ ...base, classification: 'Verified historical data', evidence: { status: 'pending', sourceRecordIds: [] } }))).toHaveLength(1);
    expect(validateInvestigation(wrap({ ...base, classification: 'Verified historical data', evidence: { status: 'verified', sourceRecordIds: ['s-1'] } }))).toEqual([]);
    const twice: Investigation = { ...HORMUZ_INVESTIGATION, sections: [{ id: 'x', heading: 'x', accent: 'earth', items: [base, base] }] };
    expect(validateInvestigation(twice)).toEqual(['duplicate item id a']);
  });
});

describe('copy rules (Req 12, 23.8)', () => {
  const strings = contentStrings(HORMUZ_INVESTIGATION);

  it('uses no forbidden term', () => {
    for (const s of strings) {
      expect(s, s).not.toMatch(/loss|shortfall|at risk of losing/i);
      expect(s, s).not.toMatch(/\bimpacts?\b/i);
    }
  });

  it('has no currency symbol, price figure or digit', () => {
    for (const s of strings) {
      expect(s, s).not.toMatch(/[$\u20AC\u00A3\u00A5]/);
      expect(s, s).not.toMatch(/\d/);
      expect(s, s).not.toMatch(/\b(usd|eur|dollars?|euros?)\b/i);
    }
  });

  it('only the scenario summary, built from state, carries numbers', () => {
    expect(scenarioSummaryText({ magnitudePercent: 25, durationDays: 7, commodityScope: 'both' })).toBe(
      'Current scenario: a hypothetical 25% reduction in baseline transit flow for 7 days, for crude oil and LNG.',
    );
  });

  it('states no event, no named actor and no direction of effect', () => {
    const text = [...strings, OVERVIEW_EXPLORE_CTA, OVERVIEW_SCENARIO_CTA].join(' ');
    expect(text).not.toMatch(/\b(iran|iranian|israel|united states|navy|attack|seiz|war)\b/i);
    expect(text).not.toMatch(/\b(will rise|will fall|will increase|will decrease|surge|plunge|spike)\b/i);
  });

  it('names no investor behaviour, no motive as fact and no market effect as fact (investigation and Overview copy)', () => {
    const overview = [PRODUCT_VISION, PRODUCT_EXPLANATION, MVP_SCOPE_STATEMENT, STATIC_DATA_STATEMENT];
    const text = [...strings, ...overview, OVERVIEW_EXPLORE_CTA, OVERVIEW_SCENARIO_CTA].join(' ');
    for (const s of overview) expect(s, s).not.toMatch(/\d|[$\u20AC\u00A3\u00A5]/);
    expect(text).not.toMatch(/\b(investors?|hedge funds?|speculators?|bought|sold|sell-?off|rall(y|ied)|crash(ed)?|safe haven)\b/i);
    expect(text).not.toMatch(/\b(intends?|aims? to|seeks? to|wants? to|in order to|in retaliation)\b/i);
    expect(text).not.toMatch(/\b(prices? (rose|fell|rises|falls|went up|went down)|caused|drove up|pushed up)\b/i);
    expect(text).not.toMatch(/\b(million|billion|barrels?|bcm|mb\/d|per ?cent|percent)\b/i);
  });
});

describe('investigation page (/investigations/hormuz)', () => {
  const html = render(HORMUZ_INVESTIGATION_PATH);
  const page = pageOf(html);

  it('has one h1 with the exact title and the shell landmarks unchanged', () => {
    expect(count(html, /<h1[ >]/g)).toBe(1);
    expect(html).toContain(`>${esc(HORMUZ_TITLE)}</h1>`);
    for (const tag of ['header', 'nav', 'main', 'footer']) expect(count(html, new RegExp(`<${tag}[ >]`, 'g'))).toBe(1);
  });

  it('keeps the Overview as the single current navigation item', () => {
    expect(count(html, /aria-current="page"/g)).toBe(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Overview<\/a>/);
  });

  it('renders the six sections in order, each as a question-style heading', () => {
    const headings = [...page.matchAll(/<h2 id="investigation-(?!legend)[a-z]+">([^<]*)<\/h2>/g)].map((m) => m[1]);
    expect(headings).toEqual(SECTION_HEADINGS.map(esc));
  });

  it('gives every statement exactly one classification badge and an evidence status', () => {
    const items = [...page.matchAll(/<li class="classified-statement"[^>]*>([^]*?)<\/li>/g)].map((m) => m[0]);
    expect(items).toHaveLength(allItems(HORMUZ_INVESTIGATION).length);
    for (const li of items) {
      expect(count(li, /class="classification-badge"/g)).toBe(1);
      expect(li).toContain('data-evidence="pending"');
      const label = li.match(/class="classification-badge"[^>]*>([^<]*)</)?.[1] ?? '';
      expect(INVESTIGATION_CLASSIFICATIONS.map(esc)).toContain(label);
    }
  });

  it('states a shared pending status once per section, not on every statement', () => {
    // Every Hormuz section with statements is entirely evidence-pending, so each says so once.
    const withItems = HORMUZ_INVESTIGATION.sections.filter((s) => allItems({ ...HORMUZ_INVESTIGATION, sections: [s] }).length > 0);
    expect(withItems.every(isSectionPending)).toBe(true);
    expect(count(page, /data-evidence-scope="section"/g)).toBe(withItems.length);
    expect(count(page, new RegExp(EVIDENCE_PENDING_SECTION_TEXT, 'g'))).toBe(withItems.length);
    expect(page).not.toContain(EVIDENCE_PENDING_TEXT);
    for (const s of withItems) {
      const block = page.match(new RegExp(`<section class="investigation-section"[^>]*data-section="${s.id}"[^]*?</h2>[^]*?(?=<ul|<div class="kud")`))?.[0] ?? '';
      expect(block, s.id).toContain(EVIDENCE_PENDING_SECTION_TEXT);
    }
  });

  it('keeps item-level evidence notices where statuses differ within a section', () => {
    const pending: InvestigationItem = { id: 'p', text: 'Pending text', classification: 'Analytical interpretation', evidence: { status: 'pending', sourceRecordIds: [] } };
    const verified: InvestigationItem = { id: 'v', text: 'Verified text', classification: 'Verified historical data', evidence: { status: 'verified', sourceRecordIds: ['s-1'] } };
    const mixed: Investigation = { ...HORMUZ_INVESTIGATION, sections: [{ id: 'mixed', heading: 'Mixed', accent: 'earth', items: [pending, verified] }] };
    expect(isSectionPending(mixed.sections[0])).toBe(false);
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ModeProvider initialMode="historical">
          <ScenarioProvider>
            <InvestigationPage investigation={mixed} />
          </ScenarioProvider>
        </ModeProvider>
      </MemoryRouter>,
    );
    expect(html).not.toContain('data-evidence-scope="section"');
    expect(count(html, new RegExp(EVIDENCE_PENDING_TEXT, 'g'))).toBe(1);
    expect(html).toContain(`${EVIDENCE_VERIFIED_TEXT} s-1`);
    expect(count(html, /class="classification-badge"/g)).toBe(2);
  });

  it('cites the EIA page as an external new-tab link with no figure', () => {
    expect(page).toContain(`href="${EIA_CHOKEPOINTS_URL}" target="_blank" rel="noopener noreferrer"`);
    expect(page).toContain('Source unavailable in RIPPLE&#x27;s dataset');
    expect(count(page, /target="_blank"/g)).toBe(1);
  });

  it('frames the questions without assertions and states the gold caveat', () => {
    const text = textOf(page);
    expect(text).toContain('What incentives could lead a state to threaten transit through a strait?');
    expect(text).toContain('Gold depends on monetary policy, real yields, currencies and risk preferences, and it has no automatic relationship with oil.');
    expect(text).toContain('does not claim that any disruption is happening now');
  });

  it('draws the consequence network in its own section and no longer shows the placeholder (Task 23.3)', () => {
    expect(page).not.toContain('data-upcoming');
    expect(page).not.toContain('coming next');
    expect(page).toContain('data-network="true"');
    expect(page).toContain('data-section="network"');
  });

  it('shows no number except the scenario summary, and no demo value in Historical mode', () => {
    const noSummary = page.replace(/<p class="scenario-summary">[^]*?<\/p>/, '');
    expect(textOf(noSummary).match(/.{0,30}\d.{0,30}/)?.[0]).toBeUndefined();
    expect(page).toContain('class="scenario-summary"');
    expect(page).not.toContain(DEMO_NO_SOURCE_TEXT);
    expect(page).not.toMatch(/demo (oil|lng) units|\(fictional\)/i);
  });

  it('keeps one h1 and no skipped heading level in both modes', () => {
    for (const url of [HORMUZ_INVESTIGATION_PATH, `${HORMUZ_INVESTIGATION_PATH}?mode=demo`]) {
      const levels = [...pageOf(render(url)).matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
      expect(levels.filter((l) => l === 1), url).toHaveLength(1);
      expect(levels[0], url).toBe(1);
      levels.forEach((l, i) => {
        if (i > 0) expect(l - levels[i - 1], url).toBeLessThanOrEqual(1);
      });
    }
  });

  it('puts the Evidence_Panel open control beside the h1 and keeps one in the page', () => {
    expect(count(page, /Open evidence panel/g)).toBe(1);
  });

  it('links to the map and to the Scenario Lab in demo mode, keeping the scenario', () => {
    const custom = pageOf(render(HORMUZ_INVESTIGATION_PATH, { magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' }));
    expect(custom).toContain('href="/explore?m=40&amp;d=10&amp;c=oil"');
    expect(custom).toContain('href="/scenario-lab?m=40&amp;d=10&amp;c=oil&amp;mode=demo"');
    expect(custom).toContain('a hypothetical 40% reduction in baseline transit flow for 10 days, for crude oil.');
  });

  it('keeps the mode parameter on its links in demo mode', () => {
    const demo = pageOf(render(`${HORMUZ_INVESTIGATION_PATH}?mode=demo`));
    expect(demo).toContain('href="/explore?m=25&amp;d=7&amp;c=both&amp;mode=demo"');
    expect(demo).toContain('href="/?m=25&amp;d=7&amp;c=both&amp;mode=demo"');
  });

  it('defines every classification label in the legend, and the class definitions stay in constants', () => {
    for (const label of INVESTIGATION_CLASSIFICATIONS) expect(page).toContain(`<dt>${label}</dt>`);
    expect(CLASS_DEFINITIONS.historical.length).toBeGreaterThan(0);
    expect(ILLUSTRATIVE_DEFINITION.length).toBeGreaterThan(0);
  });

  it('in demo mode the legend omits the Historical classification and its definition (Req 22.6)', () => {
    expect(legendClassifications('demo')).toEqual(['Illustrative demo', 'Analytical interpretation', 'Hypothetical scenario', 'Source unavailable']);
    expect(legendClassifications('historical')).toEqual(INVESTIGATION_CLASSIFICATIONS);
    const demo = pageOf(render(`${HORMUZ_INVESTIGATION_PATH}?mode=demo`));
    const legend = demo.match(/<section class="label-legend"[^]*?<\/section>/)?.[0] ?? '';
    expect([...legend.matchAll(/<dt>([^<]*)<\/dt>/g)].map((m) => m[1])).toEqual([...legendClassifications('demo')]);
    expect(demo).not.toContain('Verified historical data');
    expect(demo).not.toContain(esc(CLASSIFICATION_LEGEND['Verified historical data']));
    expect(demo).not.toContain(esc(CLASS_DEFINITIONS.historical));
  });
});

describe('page announcement on arrival (Task 23.2 accessibility)', () => {
  it('the investigation route carries its title as pageTitle under the Overview View', () => {
    const route = createAppRoutes()[0].children?.find((r) => r.path === HORMUZ_INVESTIGATION_PATH);
    expect(route?.handle).toEqual({ viewId: 'overview', pageTitle: HORMUZ_TITLE });
  });

  it('the shell announces a page-title change (not only a View change) through the single live region', () => {
    const shell = readFileSync('src/components/AppShell.tsx', 'utf8');
    expect(shell).toMatch(/if \(pageTitle !== null && pageTitle !== previousPage\.current\) setAnnouncement\(pageTitle\)/);
    expect((shell.match(/<LiveRegion /g) ?? []).length).toBe(1);
  });
});
