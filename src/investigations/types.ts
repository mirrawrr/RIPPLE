import { SOURCE_UNAVAILABLE_TEXT, type AppMode } from '../config/constants';

/**
 * Investigation content model (Task 23.2; Req 23). A case study is data: a title, a summary, the region
 * it concerns and an ordered list of sections. Components render any Investigation, so a new region is a
 * new content module, not new components. No field holds a measured number, price or correlation.
 */

/** The five labels of Req 23 criterion 3. Every claim on an investigation page carries exactly one. */
export const INVESTIGATION_CLASSIFICATIONS = [
  'Verified historical data',
  'Illustrative demo',
  'Analytical interpretation',
  'Hypothetical scenario',
  SOURCE_UNAVAILABLE_TEXT,
] as const;

export type InvestigationClassification = (typeof INVESTIGATION_CLASSIFICATIONS)[number];

/**
 * Labels the page legend defines in a mode. Demo mode shows no Historical classification (Req 22.6):
 * "Verified historical data" is dropped there, and no demo-mode item may carry it.
 */
export function legendClassifications(mode: AppMode): readonly InvestigationClassification[] {
  return mode === 'demo'
    ? INVESTIGATION_CLASSIFICATIONS.filter((c) => c !== 'Verified historical data')
    : INVESTIGATION_CLASSIFICATIONS;
}

/** `pending` means no verified Source_Record exists yet (Req 23.4). `verified` needs at least one id. */
export interface InvestigationEvidence {
  status: 'verified' | 'pending';
  sourceRecordIds: string[];
}

/** An external citation. It is a pointer to a publication, never a copy of its figures. */
export interface InvestigationCitation {
  label: string;
  href: string;
}

/** One claim, question or relationship. */
export interface InvestigationItem {
  id: string;
  text: string;
  classification: InvestigationClassification;
  evidence: InvestigationEvidence;
  citation?: InvestigationCitation;
}

/** A call to action. `internal` links keep the scenario and mode; `forceMode` opens the target in that mode. */
export type InvestigationLink =
  | { kind: 'internal'; label: string; description: string; path: string; forceMode?: 'demo' }
  | { kind: 'external'; label: string; description: string; href: string };

/** Items grouped under a heading, for the known / uncertain / disputed block. */
export interface InvestigationGroup {
  id: string;
  title: string;
  items: InvestigationItem[];
}

/** A clearly labelled placeholder for a part that does not exist yet. It never draws fake content. */
export interface InvestigationUpcoming {
  title: string;
  text: string;
}

export interface InvestigationSectionData {
  id: string;
  /** Question-style heading. */
  heading: string;
  /** Semantic colour of the section: earth (geography), economic, alert (open questions), action. */
  accent: 'earth' | 'economic' | 'orbital' | 'alert' | 'action';
  lead?: string;
  items: InvestigationItem[];
  groups?: InvestigationGroup[];
  links?: InvestigationLink[];
  upcoming?: InvestigationUpcoming;
  /** Extra read-only widget the page renders after the items. */
  widget?: 'scenario-summary' | 'consequence-network';
}

/* ---------- Consequence network (Task 23.3; Req 23.5 to 23.8) ---------- */

export const NETWORK_DOMAINS = ['maritime', 'trade', 'energy', 'economy', 'finance', 'exposure'] as const;
export type NetworkDomain = (typeof NETWORK_DOMAINS)[number];

/** How a relationship is known. `observed` needs verified evidence; `modelled` only what the Scenario Engine computes. */
export const NETWORK_RELATIONSHIPS = ['observed', 'modelled', 'hypothetical', 'not-yet-established'] as const;
export type NetworkRelationship = (typeof NETWORK_RELATIONSHIPS)[number];

/** A normalised point of a layout: both coordinates in 0..1. */
export interface NetworkPosition {
  x: number;
  y: number;
}

export interface NetworkNode {
  id: string;
  label: string;
  domain: NetworkDomain;
  /** One-sentence description. */
  summary: string;
  whyItMatters: string;
  /** Factors that could change the outcome, phrased as factors and not as facts. */
  otherFactors: string[];
  evidence: InvestigationEvidence;
  classification: InvestigationClassification;
  /** Wide layout. */
  position: NetworkPosition;
  /** Narrow (single column flow) layout. Falls back to `position` when absent. */
  positionNarrow?: NetworkPosition;
  /** Width of the node in the narrow layout, as a fraction of the drawing width. Default 0.3. */
  widthNarrow?: number;
  /** The node shows the Scenario Engine's figures for this commodity (view-model text only). */
  scenarioLink?: 'oil' | 'lng';
}

export interface NetworkEdge {
  id: string;
  from: string;
  to: string;
  /** Plain-language "could" or "may" sentence. */
  mechanism: string;
  relationship: NetworkRelationship;
  evidence: InvestigationEvidence;
  otherFactors: string[];
}

export interface ConsequenceNetwork {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}

/** Relationships whose Scenario Engine computes the link: maritime disruption to the transit of a commodity. */
export const ENGINE_MODELLED_EDGE_IDS: readonly string[] = ['edge-maritime-crude', 'edge-maritime-lng'];

/** Problems with a network's content. An empty list means the content is valid. */
export function validateNetwork(network: ConsequenceNetwork): string[] {
  const problems: string[] = [];
  const nodeIds = new Set<string>();
  for (const n of network.nodes) {
    if (nodeIds.has(n.id)) problems.push(`duplicate node id ${n.id}`);
    nodeIds.add(n.id);
    if (!(NETWORK_DOMAINS as readonly string[]).includes(n.domain)) problems.push(`${n.id}: unknown domain ${String(n.domain)}`);
    if (!(INVESTIGATION_CLASSIFICATIONS as readonly string[]).includes(n.classification)) {
      problems.push(`${n.id}: unknown classification ${String(n.classification)}`);
    }
    problems.push(...evidenceProblems(n.id, n.evidence));
    if (n.classification === 'Verified historical data' && n.evidence.status !== 'verified') {
      problems.push(`${n.id}: "Verified historical data" needs verified evidence`);
    }
    for (const p of [n.position, n.positionNarrow]) {
      if (p !== undefined && !(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)) problems.push(`${n.id}: position outside 0..1`);
    }
  }
  const edgeIds = new Set<string>();
  for (const e of network.edges) {
    if (edgeIds.has(e.id) || nodeIds.has(e.id)) problems.push(`duplicate id ${e.id}`);
    edgeIds.add(e.id);
    if (!nodeIds.has(e.from)) problems.push(`${e.id}: unknown node ${e.from}`);
    if (!nodeIds.has(e.to)) problems.push(`${e.id}: unknown node ${e.to}`);
    if (e.from === e.to) problems.push(`${e.id}: connects a node to itself`);
    if (!(NETWORK_RELATIONSHIPS as readonly string[]).includes(e.relationship)) {
      problems.push(`${e.id}: unknown relationship ${String(e.relationship)}`);
    }
    problems.push(...evidenceProblems(e.id, e.evidence));
    if (e.relationship === 'observed' && e.evidence.status !== 'verified') {
      problems.push(`${e.id}: an observed relationship needs verified evidence`);
    }
    if (e.relationship === 'modelled' && !ENGINE_MODELLED_EDGE_IDS.includes(e.id)) {
      problems.push(`${e.id}: only relationships the Scenario Engine computes may be modelled`);
    }
  }
  return problems;
}

function evidenceProblems(id: string, evidence: InvestigationEvidence): string[] {
  const out: string[] = [];
  if (evidence.status === 'verified' && evidence.sourceRecordIds.length === 0) {
    out.push(`${id}: verified evidence needs at least one source record id`);
  }
  if (evidence.status === 'pending' && evidence.sourceRecordIds.length > 0) {
    out.push(`${id}: pending evidence must not list source record ids`);
  }
  return out;
}

/** Edges that start or end at a node, in data order. */
export function incidentEdges(network: ConsequenceNetwork, nodeId: string): NetworkEdge[] {
  return network.edges.filter((e) => e.from === nodeId || e.to === nodeId);
}

export interface Investigation {
  id: string;
  title: string;
  summary: string;
  /** The region the case study concerns, and where the existing map shows it. */
  region: { name: string; mapPath: string };
  sections: InvestigationSectionData[];
  /** Drawn where a section has the `consequence-network` widget. */
  network?: ConsequenceNetwork;
}

/** Every item of an investigation, in page order (items first, then group items). */
export function allItems(investigation: Investigation): InvestigationItem[] {
  return investigation.sections.flatMap((s) => [...s.items, ...(s.groups ?? []).flatMap((g) => g.items)]);
}

/** Problems with an investigation's content. An empty list means the content is valid. */
export function validateInvestigation(investigation: Investigation): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const item of allItems(investigation)) {
    if (seen.has(item.id)) problems.push(`duplicate item id ${item.id}`);
    seen.add(item.id);
    if (!(INVESTIGATION_CLASSIFICATIONS as readonly string[]).includes(item.classification)) {
      problems.push(`${item.id}: unknown classification ${String(item.classification)}`);
    }
    if (item.evidence.status === 'verified' && item.evidence.sourceRecordIds.length === 0) {
      problems.push(`${item.id}: verified evidence needs at least one source record id`);
    }
    if (item.evidence.status === 'pending' && item.evidence.sourceRecordIds.length > 0) {
      problems.push(`${item.id}: pending evidence must not list source record ids`);
    }
    if (item.classification === 'Verified historical data' && item.evidence.status !== 'verified') {
      problems.push(`${item.id}: "Verified historical data" needs verified evidence`);
    }
  }
  return problems;
}
