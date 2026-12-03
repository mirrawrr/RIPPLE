/**
 * Task 23.3: the consequence network (Req 23.5 to 23.8, 9.9 parity, 12, 14, 22). Node environment, static markup and
 * pure functions. Browser behaviour (click, keys, touch, axe, layout) is in tests/e2e/consequence-network.spec.ts.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ConsequenceNetworkView } from '../components/investigation/ConsequenceNetwork';
import { NetworkScenarioBlock } from '../components/investigation/NetworkScenarioLink';
import {
  LAYOUTS,
  boxesOverlap,
  edgeGeometry,
  evidenceItemFromEdge,
  evidenceItemFromNode,
  highlightFor,
  initialNetworkState,
  layoutForWidth,
  networkReducer,
  nodeBox,
  type NetworkUiState,
} from '../components/investigation/networkModel';
import { DEMO_DATA_UNAVAILABLE_TEXT, DEMO_MARKER, SOURCE_UNAVAILABLE_TEXT } from '../config/constants';
import { DEMO_FILE, type DemoState } from '../data/demoLoader';
import { DemoDatasetSchema } from '../data/schema';
import { EMPTY_DATASET } from '../data/useViewModelInputs';
import { selectViewModel, type DemoReadyViewModel } from '../domain/viewModel';
import type { ActiveScenario } from '../engine/types';
import { ModeProvider } from '../state/ModeProvider';
import { ScenarioProvider } from '../state/ScenarioProvider';
import { HORMUZ_INVESTIGATION } from './hormuz';
import { GOLD_CAVEAT, HORMUZ_NETWORK } from './hormuzNetwork';
import * as NETWORK_TEXT from './networkText';
import {
  ENGINE_MODELLED_EDGE_IDS,
  INVESTIGATION_CLASSIFICATIONS,
  incidentEdges,
  validateNetwork,
  type ConsequenceNetwork,
} from './types';

const net = HORMUZ_NETWORK;
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const textOf = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

function render(ui: React.ReactElement, mode: 'historical' | 'demo' = 'historical', url = '/'): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <ModeProvider initialMode={mode}>
        <ScenarioProvider>{ui}</ScenarioProvider>
      </ModeProvider>
    </MemoryRouter>,
  );
}

/* ---------- Data ---------- */

describe('network data (Req 23.5 to 23.8)', () => {
  it('the Hormuz network is valid and has at least eight nodes', () => {
    expect(validateNetwork(net)).toEqual([]);
    expect(net.nodes.length).toBeGreaterThanOrEqual(8);
    expect(net.edges.length).toBeGreaterThanOrEqual(8);
  });

  it('keeps crude oil and LNG as separate nodes, each linked to its own commodity', () => {
    const links = net.nodes.filter((n) => n.scenarioLink !== undefined).map((n) => [n.id, n.scenarioLink]);
    expect(links).toEqual([
      ['node-crude', 'oil'],
      ['node-lng', 'lng'],
    ]);
  });

  it('every node and link has a class, a could/may mechanism or reason, other factors and pending evidence', () => {
    for (const n of net.nodes) {
      expect(INVESTIGATION_CLASSIFICATIONS).toContain(n.classification);
      expect(n.classification).not.toBe('Verified historical data');
      expect(n.evidence).toEqual({ status: 'pending', sourceRecordIds: [] });
      expect(n.otherFactors.length).toBeGreaterThan(0);
      expect(incidentEdges(net, n.id).length).toBeGreaterThan(0);
    }
    for (const e of net.edges) {
      expect(e.mechanism, e.id).toMatch(/\b(could|may)\b/i);
      expect(e.otherFactors.length, e.id).toBeGreaterThan(0);
      expect(e.evidence).toEqual({ status: 'pending', sourceRecordIds: [] });
    }
  });

  it('with no source packaged nothing is observed; only the two engine-computed links are modelled', () => {
    expect(net.edges.filter((e) => e.relationship === 'observed')).toEqual([]);
    expect(net.edges.filter((e) => e.relationship === 'modelled').map((e) => e.id)).toEqual([...ENGINE_MODELLED_EDGE_IDS]);
    for (const e of net.edges.filter((x) => x.relationship === 'modelled')) {
      expect(e.from).toBe('node-maritime');
      expect(['node-crude', 'node-lng']).toContain(e.to);
      expect(e.mechanism).toContain('illustrative inputs');
      expect(e.mechanism).toContain('not a forecast');
    }
  });

  it('gold joins the network only through Financial markets, as not yet established, and carries the caveat', () => {
    const gold = net.nodes.find((n) => n.label === 'Gold');
    expect(gold).toBeDefined();
    const edges = incidentEdges(net, gold!.id);
    expect(edges.map((e) => [e.from, e.to, e.relationship])).toEqual([['node-markets', gold!.id, 'not-yet-established']]);
    expect(GOLD_CAVEAT).toBe(
      'Oil disruptions do not automatically raise gold prices. Gold is influenced by real yields, monetary policy, currency movements and risk preferences.',
    );
    expect(gold!.whyItMatters).toContain(GOLD_CAVEAT);
    expect(edges[0].mechanism).toContain(GOLD_CAVEAT);
    expect(net.edges.some((e) => e.to === gold!.id && ['node-crude', 'node-lng', 'node-energy', 'node-maritime'].includes(e.from))).toBe(false);
  });

  it('the validator rejects each kind of broken content', () => {
    const edge = net.edges[0];
    const bad = (patch: Partial<ConsequenceNetwork>): string[] => validateNetwork({ ...net, ...patch });
    expect(bad({ nodes: [net.nodes[0], net.nodes[0], ...net.nodes.slice(1)] })).toContain('duplicate node id node-maritime');
    expect(bad({ edges: [{ ...edge, to: 'nowhere' }] })).toContain(`${edge.id}: unknown node nowhere`);
    expect(bad({ edges: [{ ...edge, to: edge.from }] })).toContain(`${edge.id}: connects a node to itself`);
    expect(bad({ edges: [{ ...edge, relationship: 'observed' }] })).toContain(`${edge.id}: an observed relationship needs verified evidence`);
    expect(bad({ edges: [{ ...edge, relationship: 'observed', evidence: { status: 'verified', sourceRecordIds: ['s-1'] } }] })).toEqual([]);
    expect(bad({ edges: [{ ...edge, id: 'edge-other', relationship: 'modelled' }] })).toContain(
      'edge-other: only relationships the Scenario Engine computes may be modelled',
    );
    expect(bad({ edges: [{ ...edge, evidence: { status: 'verified', sourceRecordIds: [] } }] })).toHaveLength(1);
    expect(bad({ nodes: [{ ...net.nodes[0], classification: 'Observed' as never }, ...net.nodes.slice(1)] })).toHaveLength(1);
    expect(bad({ nodes: [{ ...net.nodes[0], position: { x: 1.2, y: 0.5 } }, ...net.nodes.slice(1)] })).toContain(
      'node-maritime: position outside 0..1',
    );
  });
});

/* ---------- Copy ---------- */

describe('network copy (Req 12, 23.8)', () => {
  const shared = Object.values(NETWORK_TEXT).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v as Record<string, string>)));
  const strings = [
    ...shared,
    ...net.nodes.flatMap((n) => [n.label, n.summary, n.whyItMatters, ...n.otherFactors]),
    ...net.edges.flatMap((e) => [e.mechanism, ...e.otherFactors]),
  ];

  it('has no digit, currency, price figure, forbidden term, investor behaviour or direction of effect', () => {
    for (const s of strings) {
      expect(s, s).not.toMatch(/\d|[$\u20AC\u00A3\u00A5]/);
      expect(s, s).not.toMatch(/loss|shortfall|at risk of losing|\bimpacts?\b/i);
      expect(s, s).not.toMatch(/\b(usd|eur|dollars?|euros?|million|billion|barrels?|bcm|percent)\b/i);
      expect(s, s).not.toMatch(/\b(investors?|hedge funds?|speculators?|bought|sold|sell-?off|rall(y|ied)|crash(ed)?|safe haven)\b/i);
      expect(s, s).not.toMatch(/\b(will rise|will fall|will increase|will decrease|surge|plunge|spike|caused|drove up|pushed up)\b/i);
      expect(s, s).not.toMatch(/\b(correlat\w*|guaranteed|certain(ly)?)\b/i);
      expect(s, s).not.toMatch(/\b(iran|iranian|israel|united states|navy|attack|seiz|war)\b/i);
    }
  });

  it('states that the links are possible mechanisms and not predictions', () => {
    expect(NETWORK_TEXT.NETWORK_LEAD).toContain('possible transmission mechanisms, not predictions');
    const section = HORMUZ_INVESTIGATION.sections.find((s) => s.id === 'network');
    expect(section?.lead).toBe(NETWORK_TEXT.NETWORK_LEAD);
    expect(section?.widget).toBe('consequence-network');
    // Between the economic systems and the "known" block, with its own heading.
    expect(HORMUZ_INVESTIGATION.sections.map((s) => s.id)).toEqual(['event', 'location', 'motives', 'economy', 'network', 'known', 'scenario']);
  });
});

/* ---------- Pure logic ---------- */

describe('selection, focus and highlight', () => {
  const start = initialNetworkState(net);
  const ids = net.nodes.map((n) => n.id);

  it('starts with nothing selected and the first node as the single Tab stop', () => {
    expect(start).toEqual({ selection: null, focusId: ids[0] });
  });

  it('arrow moves the roving focus only; select, clear and edge selection change the selection', () => {
    const moved = networkReducer(net, start, { type: 'move', delta: 1 });
    expect(moved).toEqual({ selection: null, focusId: ids[1] });
    const selected = networkReducer(net, moved, { type: 'select-node', id: ids[2] });
    expect(selected).toEqual({ selection: { kind: 'node', id: ids[2] }, focusId: ids[2] });
    const edge = networkReducer(net, selected, { type: 'select-edge', id: net.edges[0].id });
    expect(edge.selection).toEqual({ kind: 'edge', id: net.edges[0].id });
    expect(networkReducer(net, edge, { type: 'clear' }).selection).toBeNull();
  });

  it('clamps at both ends and supports first and last', () => {
    expect(networkReducer(net, start, { type: 'move', delta: -1 }).focusId).toBe(ids[0]);
    const last = networkReducer(net, start, { type: 'last' });
    expect(last.focusId).toBe(ids[ids.length - 1]);
    expect(networkReducer(net, last, { type: 'move', delta: 1 }).focusId).toBe(ids[ids.length - 1]);
    expect(networkReducer(net, last, { type: 'first' }).focusId).toBe(ids[0]);
  });

  it('ignores an unknown id', () => {
    const s: NetworkUiState = start;
    expect(networkReducer(net, s, { type: 'select-node', id: 'nope' })).toBe(s);
    expect(networkReducer(net, s, { type: 'select-edge', id: 'nope' })).toBe(s);
    expect(networkReducer(net, s, { type: 'focus', id: 'nope' })).toBe(s);
  });

  it('highlights the selected node, its incident edges and the nodes they join', () => {
    expect(highlightFor(net, null).active).toBe(false);
    const h = highlightFor(net, { kind: 'node', id: 'node-energy' });
    expect(h.active).toBe(true);
    expect([...h.highlightedEdgeIds].sort()).toEqual(
      ['edge-shipping-energy', 'edge-crude-energy', 'edge-lng-energy', 'edge-energy-inflation', 'edge-energy-exposure'].sort(),
    );
    expect([...h.relatedNodeIds].sort()).toEqual(['node-crude', 'node-exposure', 'node-inflation', 'node-lng', 'node-shipping']);
    const e = highlightFor(net, { kind: 'edge', id: 'edge-markets-gold' });
    expect([...e.highlightedEdgeIds]).toEqual(['edge-markets-gold']);
    expect([...e.relatedNodeIds].sort()).toEqual(['node-gold', 'node-markets']);
  });

  it('incident edges list each edge once, in data order', () => {
    expect(incidentEdges(net, 'node-maritime').map((e) => e.id)).toEqual(['edge-maritime-shipping', 'edge-maritime-crude', 'edge-maritime-lng']);
  });
});

describe('layout geometry', () => {
  it('keeps every box inside the drawing and no two boxes overlapping, in both layouts', () => {
    for (const layout of ['wide', 'narrow'] as const) {
      const boxes = net.nodes.map((n) => nodeBox(n, layout));
      const spec = LAYOUTS[layout];
      for (const b of boxes) {
        expect(b.cx - b.w / 2, `${layout} ${b.id} left`).toBeGreaterThanOrEqual(0);
        expect(b.cx + b.w / 2, `${layout} ${b.id} right`).toBeLessThanOrEqual(spec.width);
        expect(b.cy - b.h / 2, `${layout} ${b.id} top`).toBeGreaterThanOrEqual(0);
        expect(b.cy + b.h / 2, `${layout} ${b.id} bottom`).toBeLessThanOrEqual(spec.height);
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(boxesOverlap(boxes[i], boxes[j]), `${layout} ${boxes[i].id}/${boxes[j].id}`).toBe(false);
    }
  });

  it('draws each edge between the borders of its nodes, never through another node', () => {
    for (const layout of ['wide', 'narrow'] as const) {
      const boxes = new Map(net.nodes.map((n) => [n.id, nodeBox(n, layout)]));
      for (const e of net.edges) {
        const g = edgeGeometry(boxes.get(e.from)!, boxes.get(e.to)!);
        for (const b of boxes.values()) {
          // Sample the segment: no point may lie inside a box (the end nodes are excluded at their own border).
          for (let t = 0.05; t < 1; t += 0.05) {
            const x = g.x1 + (g.x2 - g.x1) * t;
            const y = g.y1 + (g.y2 - g.y1) * t;
            const inside = Math.abs(x - b.cx) < b.w / 2 && Math.abs(y - b.cy) < b.h / 2;
            expect(inside, `${layout} ${e.id} crosses ${b.id}`).toBe(false);
          }
        }
        expect(g.arrow.split(' ')).toHaveLength(3);
      }
    }
  });

  it('chooses the narrow layout below 760 px of available width', () => {
    expect(layoutForWidth(759)).toBe('narrow');
    expect(layoutForWidth(760)).toBe('wide');
  });
});

describe('Evidence_Panel items', () => {
  it('builds a Curated graph-node item with no source record and the other factors as limitations', () => {
    const item = evidenceItemFromNode(net.nodes[0]);
    expect(item).toMatchObject({ source: 'curated', kind: 'graph-node', id: 'node-maritime', sourceRecordIds: [], referencePeriods: [] });
    expect(item.limitations).toHaveLength(net.nodes[0].otherFactors.length);
  });

  it('builds a Curated graph-edge item naming both nodes and the relationship type', () => {
    const item = evidenceItemFromEdge(net.edges[0], net, 'Hypothetical');
    expect(item).toMatchObject({ source: 'curated', kind: 'graph-edge', label: 'Maritime disruption to Shipping and trade', sourceRecordIds: [] });
    expect(item.assumptions[0]).toContain('Relationship type: Hypothetical.');
  });
});

/* ---------- Rendering ---------- */

describe('rendered network (nothing selected)', () => {
  const html = render(<ConsequenceNetworkView network={net} />);

  it('renders every node as a button with the accessible name "label, classification" and one Tab stop', () => {
    const buttons = [...html.matchAll(/<button[^>]*class="network-node"[^>]*>/g)].map((m) => m[0]);
    expect(buttons).toHaveLength(net.nodes.length);
    for (const n of net.nodes) {
      expect(html).toContain(`aria-label="${n.label}, ${n.classification}, evidence pending"`);
    }
    expect(buttons.filter((b) => b.includes('tabindex="0"'))).toHaveLength(1);
    expect(buttons.filter((b) => b.includes('tabindex="-1"'))).toHaveLength(net.nodes.length - 1);
    expect(buttons.every((b) => b.includes('aria-pressed="false"'))).toBe(true);
  });

  it('draws every edge with a line and an arrowhead, in a decorative SVG', () => {
    const svg = html.match(/<svg class="network-edges"[^]*?<\/svg>/)?.[0] ?? '';
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('viewBox="0 0 1000 600"');
    expect(count(svg, /<g class="network-edge"/g)).toBe(net.edges.length);
    expect(count(svg, /<polygon/g)).toBe(net.edges.length);
    expect(svg).not.toContain('<text');
    expect(svg).not.toContain('data-highlighted');
    expect(svg).not.toContain('data-dimmed');
  });

  it('distinguishes relationship types by line style in the legend, in text and not only colour', () => {
    const legend = html.match(/<section class="network-legend"[^]*?<\/section>/)?.[0] ?? '';
    const text = textOf(legend);
    for (const r of ['modelled', 'hypothetical', 'not-yet-established'] as const) {
      expect(text).toContain(NETWORK_TEXT.RELATIONSHIP_LABEL[r]);
      expect(text).toContain(NETWORK_TEXT.RELATIONSHIP_LINE_STYLE[r].toLowerCase());
      expect(text).toContain(NETWORK_TEXT.RELATIONSHIP_DEFINITION[r]);
    }
    expect(text).toContain(NETWORK_TEXT.NETWORK_NONE_OBSERVED_TEXT);
    expect(text).toContain(NETWORK_TEXT.NETWORK_PENDING_TAG_MEANING);
    expect(legend).not.toContain('data-relationship="observed"');
  });

  it('states evidence pending once for the whole network and tags each pending node', () => {
    expect(count(html, /data-evidence-scope="network"/g)).toBe(1);
    expect(html).toContain(NETWORK_TEXT.NETWORK_ALL_PENDING_TEXT);
    expect(count(html, /class="network-node-tag"/g)).toBe(net.nodes.length);
  });

  it('shows the prompt, no detail content and no number', () => {
    expect(html).toContain('data-selection="none"');
    expect(textOf(html)).toContain(NETWORK_TEXT.DETAIL_EMPTY_TEXT);
    expect(textOf(html)).not.toMatch(/\d/);
  });

  it('offers the whole network as a text list with the same selection buttons', () => {
    const list = html.match(/<details class="network-text-list"[^]*?<\/details>/)?.[0] ?? '';
    expect(count(list, /data-node-id=/g)).toBe(net.nodes.length);
    expect(count(list, /data-edge-id=/g)).toBe(net.edges.length);
    const text = textOf(list);
    for (const e of net.edges) expect(text).toContain(e.mechanism);
    for (const n of net.nodes) expect(text).toContain(n.summary);
    expect(count(list, /<button/g)).toBe(net.nodes.length + net.edges.length);
  });

  it('adds no second live region, no role=status or alert and no tree or graph role', () => {
    expect(html).not.toMatch(/aria-live|role="(status|alert|tree|graph|log)"/);
    for (const f of readdirSync('src/components/investigation').filter((x) => /Network/.test(x) && x.endsWith('.tsx'))) {
      const src = readFileSync(`src/components/investigation/${f}`, 'utf8');
      expect(src, f).not.toMatch(/aria-live|<LiveRegion|role="(status|alert)"/);
    }
  });

  it('draws the narrow layout from the narrow positions', () => {
    const narrow = render(<ConsequenceNetworkView network={net} initialLayout="narrow" />);
    expect(narrow).toContain('data-layout="narrow"');
    expect(narrow).toContain('viewBox="0 0 300 700"');
    expect(narrow).not.toBe(html);
  });

  it('shows an honest statement, and no drawing, when there is no network', () => {
    for (const empty of [undefined, { nodes: [], edges: [] }]) {
      const out = render(<ConsequenceNetworkView network={empty} />);
      expect(out).toContain(NETWORK_TEXT.NETWORK_EMPTY_TEXT);
      expect(out).not.toMatch(/<svg|<button/);
    }
  });
});

describe('detail of each node and relationship', () => {
  for (const node of net.nodes) {
    it(`${node.label}: heading, class, why, relationships, other factors, evidence`, () => {
      const html = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'node', id: node.id }} />);
      const detail = html.match(/<section class="network-detail"[^]*?<\/section>/)?.[0] ?? '';
      expect(detail).toContain('data-selection="node"');
      expect(detail).toMatch(new RegExp(`<h3 id="[^"]*">${node.label.replace(/&/g, '&amp;')}</h3>`));
      const text = textOf(detail);
      expect(text).toContain(node.classification);
      expect(text).toContain(NETWORK_TEXT.DETAIL_WHY);
      expect(text).toContain(node.whyItMatters);
      expect(text).toContain(NETWORK_TEXT.DETAIL_FACTORS);
      for (const f of node.otherFactors) expect(text).toContain(f);
      expect(text).toContain('Evidence pending: no verified source is recorded for this node.');
      expect(count(detail, /class="network-relationship"/g)).toBe(incidentEdges(net, node.id).length);
      for (const e of incidentEdges(net, node.id)) {
        const other = net.nodes.find((n) => n.id === (e.from === node.id ? e.to : e.from))!;
        expect(text).toContain(`${e.from === node.id ? 'May lead to' : 'Could be affected by'} ${other.label}`);
        expect(text).toContain(NETWORK_TEXT.RELATIONSHIP_LABEL[e.relationship]);
        expect(text).toContain(e.mechanism);
      }
      expect(text).toContain(NETWORK_TEXT.DETAIL_SHOW_EVIDENCE);
      // The selected node is pressed, its edges highlighted, other things dimmed.
      expect(html).toContain('aria-pressed="true"');
      expect(count(html, /<g class="network-edge"[^>]*data-highlighted="true"/g)).toBe(incidentEdges(net, node.id).length);
      expect(count(html, /<g class="network-edge"[^>]*data-dimmed="true"/g)).toBe(net.edges.length - incidentEdges(net, node.id).length);
      // No number on any node's detail except the scenario figures of the oil and LNG nodes (not rendered here: see below).
      if (node.scenarioLink === undefined) expect(text).not.toMatch(/\d/);
    });
  }

  it('the gold node shows the caveat exactly and the Financial markets to Gold link says not yet established', () => {
    const gold = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'node', id: 'node-gold' }} />);
    expect(textOf(gold)).toContain(GOLD_CAVEAT);
    const edge = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'edge', id: 'edge-markets-gold' }} />);
    const detail = edge.match(/<section class="network-detail"[^]*?<\/section>/)?.[0] ?? '';
    expect(detail).toContain('data-selection="edge"');
    expect(textOf(detail)).toContain('Financial markets to Gold');
    expect(textOf(detail)).toContain('Not yet established');
    expect(textOf(detail)).toContain(GOLD_CAVEAT);
    expect(textOf(detail)).toContain('Dotted line');
  });

  it('a relationship shows its type, mechanism, other factors and evidence, and buttons to its nodes', () => {
    const html = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'edge', id: 'edge-maritime-crude' }} />);
    const text = textOf(html.match(/<section class="network-detail"[^]*?<\/section>/)?.[0] ?? '');
    expect(text).toContain('Modelled');
    expect(text).toContain('Solid line');
    expect(text).toContain(net.edges[1].mechanism);
    for (const f of net.edges[1].otherFactors) expect(text).toContain(f);
    expect(text).toContain('Evidence pending: no verified source is recorded for this relationship.');
    expect(text).toContain('Show node: Maritime disruption');
    expect(text).toContain('Show node: Crude oil transit');
    expect(count(html, /<g class="network-edge"[^>]*data-highlighted="true"/g)).toBe(1);
  });

  it('the detail panel of a node has one h3 and h4 sub-headings only (no skipped level)', () => {
    const html = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'node', id: 'node-energy' }} />);
    const levels = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    expect(levels[0]).toBe(3);
    levels.forEach((l, i) => {
      if (i > 0) expect(l - levels[i - 1]).toBeLessThanOrEqual(1);
    });
  });
});

/* ---------- Scenario link of the oil and LNG nodes ---------- */

describe('scenario link (view-model figures only)', () => {
  const demoData = DemoDatasetSchema.parse(JSON.parse(readFileSync('public/data/demo/demo-dataset.json', 'utf8')));
  const READY: DemoState = { status: 'ready', demo: demoData, file: DEMO_FILE };
  const SCENARIO: ActiveScenario = { magnitudePercent: 25, durationDays: 7, commodityScope: 'both' };
  const DATE = '2026-11-27';
  const demoVm = (state: DemoState = READY, scenario = SCENARIO) =>
    selectViewModel({ mode: 'demo', dataset: EMPTY_DATASET, demo: state, scenario, analysisDate: DATE });
  const histVm = () => selectViewModel({ mode: 'historical', dataset: EMPTY_DATASET, demo: { status: 'idle', file: DEMO_FILE }, scenario: SCENARIO, analysisDate: DATE });

  it('demo mode, ready: shows exactly the view-model text for that commodity, with labels and the Demo_Marker', () => {
    const vm = demoVm() as DemoReadyViewModel;
    const oil = render(<NetworkScenarioBlock viewModel={vm} commodity="oil" />, 'demo', '/?mode=demo');
    const o = vm.commodities.oil;
    const l = vm.commodities.lng;
    expect(oil).toContain(`<strong>${o.dailyReducedFlow.text}</strong>`);
    expect(oil).toContain(`<strong>${o.cumulativeReducedFlow.text}</strong>`);
    expect(oil).toMatch(/demo oil units per day/);
    expect(oil).not.toContain(l.dailyReducedFlow.text);
    expect(oil).not.toMatch(/demo LNG units/i);
    expect(oil).toContain('class="class-label"');
    expect(oil).toContain('Calculated');
    expect(oil).toContain(`class="demo-marker">${DEMO_MARKER}`);
    expect(oil).toContain(NETWORK_TEXT.SCENARIO_DEMO_NOTE);
    expect(oil).toContain('href="/scenario-lab?m=25&amp;d=7&amp;c=both&amp;mode=demo"');
    const lng = render(<NetworkScenarioBlock viewModel={vm} commodity="lng" />, 'demo', '/?mode=demo');
    expect(lng).toContain(`<strong>${l.dailyReducedFlow.text}</strong>`);
    expect(lng).not.toContain(o.dailyReducedFlow.text);
  });

  it('keeps the scenario in the Scenario Lab link', () => {
    const vm = demoVm(READY, { magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' });
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/?m=40&d=10&c=oil&mode=demo']}>
        <ModeProvider initialMode="demo">
          <ScenarioProvider initialScenario={{ magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' }}>
            <NetworkScenarioBlock viewModel={vm} commodity="oil" />
          </ScenarioProvider>
        </ModeProvider>
      </MemoryRouter>,
    );
    expect(html).toContain('href="/scenario-lab?m=40&amp;d=10&amp;c=oil&amp;mode=demo"');
  });

  it('a commodity outside the scenario scope says so and shows no figure', () => {
    const vm = demoVm(READY, { magnitudePercent: 40, durationDays: 10, commodityScope: 'oil' });
    const html = render(<NetworkScenarioBlock viewModel={vm} commodity="lng" />, 'demo', '/?mode=demo');
    expect(textOf(html)).toContain(NETWORK_TEXT.SCENARIO_OUT_OF_SCOPE_TEXT);
    expect(html).not.toContain('<strong>');
  });

  it('demo mode, not ready: shows the view-model unavailable text and no number', () => {
    for (const status of ['loading', 'error'] as const) {
      const vm = demoVm({ status, file: DEMO_FILE, error: status === 'error' ? 'x' : undefined } as DemoState);
      const html = render(<NetworkScenarioBlock viewModel={vm} commodity="oil" />, 'demo', '/?mode=demo');
      expect(html).toContain(`<strong>${DEMO_DATA_UNAVAILABLE_TEXT}</strong>`);
      expect(textOf(html)).not.toMatch(/\d/);
      expect(html).not.toContain('demo-marker');
    }
  });

  it('Historical mode without a verified baseline: Source unavailable, no number, a link to try the demo', () => {
    const html = render(<NetworkScenarioBlock viewModel={histVm()} commodity="oil" />, 'historical', '/');
    expect(html).toContain(`<span class="source-unavailable">${SOURCE_UNAVAILABLE_TEXT}</span>`);
    expect(textOf(html.replace(/href="[^"]*"/g, ''))).not.toMatch(/\d/);
    expect(html).not.toMatch(/demo oil units|demo-marker|Illustrative/);
    expect(html).toContain('href="/scenario-lab?m=25&amp;d=7&amp;c=both&amp;mode=demo"');
    expect(textOf(html)).toContain(NETWORK_TEXT.SCENARIO_TRY_DEMO);
  });

  it('shows a loading note while the Historical dataset loads', () => {
    const html = render(<NetworkScenarioBlock viewModel={histVm()} commodity="oil" loading />, 'historical', '/');
    expect(html).toContain(NETWORK_TEXT.SCENARIO_LOADING_TEXT);
    expect(html).not.toContain('source-unavailable');
  });

  it('a node detail without a scenario link never renders the scenario block', () => {
    const html = render(<ConsequenceNetworkView network={net} initialSelection={{ kind: 'node', id: 'node-energy' }} />);
    expect(html).not.toContain('network-scenario');
  });
});

/* ---------- Boundaries ---------- */

describe('import boundary and contracts', () => {
  it('no network file imports the demo loader or provider; the approved reader is the only demo access', () => {
    for (const f of readdirSync('src/components/investigation').filter((x) => /\.(ts|tsx)$/.test(x))) {
      expect(readFileSync(`src/components/investigation/${f}`, 'utf8'), f).not.toMatch(/^\s*import[^;]*(demoLoader|DemoDatasetProvider)/m);
    }
    expect(readFileSync('src/components/investigation/NetworkScenarioLink.tsx', 'utf8')).toContain("from '../../data/useViewModelInputs'");
  });

  it('does not touch the engine, the URL codec or the datasets', () => {
    for (const f of ['ConsequenceNetwork.tsx', 'NetworkScenarioLink.tsx', 'networkModel.ts']) {
      const src = readFileSync(`src/components/investigation/${f}`, 'utf8');
      expect(src, f).not.toMatch(/from '[./]*\/engine\/|urlCodec|urlSync|from '[./]*\/data\/(loader|files)'/);
    }
  });
});
