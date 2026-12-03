/**
 * Pure logic of the consequence network (Task 23.3): selection and roving-focus reducer, the set of
 * highlighted elements, drawing geometry and the Evidence_Panel items. No React, no DOM.
 */
import type { CuratedEvidenceItem } from '../evidence/evidenceTypes';
import { incidentEdges, type ConsequenceNetwork, type NetworkEdge, type NetworkNode } from '../../investigations/types';

/* ---------- Selection ---------- */

export type Selection = { kind: 'node'; id: string } | { kind: 'edge'; id: string } | null;

export interface NetworkUiState {
  selection: Selection;
  /** The node that is the single Tab stop of the node set (roving tabindex). */
  focusId: string | null;
}

export type NetworkAction =
  | { type: 'select-node'; id: string }
  | { type: 'select-edge'; id: string }
  | { type: 'move'; delta: 1 | -1 }
  | { type: 'first' }
  | { type: 'last' }
  | { type: 'focus'; id: string }
  | { type: 'clear' };

export function initialNetworkState(network: ConsequenceNetwork): NetworkUiState {
  return { selection: null, focusId: network.nodes[0]?.id ?? null };
}

/** Arrow keys move the roving focus only; Enter or Space selects; Escape clears the selection. */
export function networkReducer(network: ConsequenceNetwork, state: NetworkUiState, action: NetworkAction): NetworkUiState {
  const ids = network.nodes.map((n) => n.id);
  const at = (i: number): string | null => ids[Math.min(Math.max(i, 0), ids.length - 1)] ?? null;
  const current = state.focusId === null ? -1 : ids.indexOf(state.focusId);
  switch (action.type) {
    case 'select-node':
      return ids.includes(action.id) ? { selection: { kind: 'node', id: action.id }, focusId: action.id } : state;
    case 'select-edge':
      return network.edges.some((e) => e.id === action.id) ? { ...state, selection: { kind: 'edge', id: action.id } } : state;
    case 'focus':
      return ids.includes(action.id) ? { ...state, focusId: action.id } : state;
    case 'move':
      return { ...state, focusId: at(current < 0 ? 0 : current + action.delta) };
    case 'first':
      return { ...state, focusId: at(0) };
    case 'last':
      return { ...state, focusId: at(ids.length - 1) };
    case 'clear':
      return { ...state, selection: null };
  }
}

export interface Highlight {
  /** True when something is selected: everything not highlighted is dimmed. */
  active: boolean;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  /** Nodes joined to the selection, not including a selected node itself. */
  relatedNodeIds: ReadonlySet<string>;
  highlightedEdgeIds: ReadonlySet<string>;
}

/** The selected node (or edge) and everything incident to it. */
export function highlightFor(network: ConsequenceNetwork, selection: Selection): Highlight {
  if (selection === null) {
    return { active: false, selectedNodeId: null, selectedEdgeId: null, relatedNodeIds: new Set(), highlightedEdgeIds: new Set() };
  }
  if (selection.kind === 'node') {
    const edges = incidentEdges(network, selection.id);
    const related = new Set<string>();
    for (const e of edges) related.add(e.from === selection.id ? e.to : e.from);
    return {
      active: true,
      selectedNodeId: selection.id,
      selectedEdgeId: null,
      relatedNodeIds: related,
      highlightedEdgeIds: new Set(edges.map((e) => e.id)),
    };
  }
  const edge = network.edges.find((e) => e.id === selection.id);
  return {
    active: true,
    selectedNodeId: null,
    selectedEdgeId: selection.id,
    relatedNodeIds: new Set(edge ? [edge.from, edge.to] : []),
    highlightedEdgeIds: new Set([selection.id]),
  };
}

export const nodeById = (network: ConsequenceNetwork, id: string): NetworkNode | undefined => network.nodes.find((n) => n.id === id);
export const edgeById = (network: ConsequenceNetwork, id: string): NetworkEdge | undefined => network.edges.find((e) => e.id === id);

/* ---------- Geometry ---------- */

export type LayoutId = 'wide' | 'narrow';

export interface LayoutSpec {
  /** viewBox size. */
  width: number;
  height: number;
  /** Node size in viewBox units for the default width. */
  nodeW: number;
  nodeH: number;
}

export const LAYOUTS: Record<LayoutId, LayoutSpec> = {
  wide: { width: 1000, height: 600, nodeW: 155, nodeH: 92 },
  // nodeH 82: three-line labels plus the "Pending" tag fit at a 320 px viewport without clipping.
  narrow: { width: 300, height: 700, nodeW: 90, nodeH: 82 },
};

/** Container widths below this (in CSS px) use the narrow layout. */
export const WIDE_MIN_WIDTH = 760;

export const layoutForWidth = (width: number): LayoutId => (width >= WIDE_MIN_WIDTH ? 'wide' : 'narrow');

export interface NodeBox {
  id: string;
  /** Centre and size in viewBox units. */
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export function nodeBox(node: NetworkNode, layout: LayoutId): NodeBox {
  const spec = LAYOUTS[layout];
  const pos = layout === 'narrow' ? (node.positionNarrow ?? node.position) : node.position;
  const w = layout === 'narrow' ? (node.widthNarrow ?? 0.3) * spec.width : spec.nodeW;
  return { id: node.id, cx: pos.x * spec.width, cy: pos.y * spec.height, w, h: spec.nodeH };
}

export interface EdgeGeometry {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Arrowhead polygon points at (x2, y2). */
  arrow: string;
}

/** Distance from a box centre to its border along the unit direction (ux, uy). */
function toBorder(box: NodeBox, ux: number, uy: number): number {
  const tx = ux === 0 ? Infinity : box.w / 2 / Math.abs(ux);
  const ty = uy === 0 ? Infinity : box.h / 2 / Math.abs(uy);
  return Math.min(tx, ty);
}

const ARROW_LENGTH = 11;
const ARROW_HALF_WIDTH = 5;
const GAP = 3;

/** A straight edge between two node borders with a gap, and an arrowhead at the end. */
export function edgeGeometry(from: NodeBox, to: NodeBox): EdgeGeometry {
  const dx = to.cx - from.cx;
  const dy = to.cy - from.cy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const start = toBorder(from, ux, uy) + GAP;
  const end = len - toBorder(to, ux, uy) - GAP;
  const x1 = from.cx + ux * start;
  const y1 = from.cy + uy * start;
  const x2 = from.cx + ux * end;
  const y2 = from.cy + uy * end;
  const bx = x2 - ux * ARROW_LENGTH;
  const by = y2 - uy * ARROW_LENGTH;
  const px = -uy * ARROW_HALF_WIDTH;
  const py = ux * ARROW_HALF_WIDTH;
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    x1: r(x1),
    y1: r(y1),
    // The line stops at the arrowhead base so a dashed line does not poke through the tip.
    x2: r(bx),
    y2: r(by),
    arrow: `${r(x2)},${r(y2)} ${r(bx + px)},${r(by + py)} ${r(bx - px)},${r(by - py)}`,
  };
}

/** True when two boxes overlap (used to check a layout). */
export function boxesOverlap(a: NodeBox, b: NodeBox): boolean {
  return Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2;
}

/* ---------- Evidence_Panel items ---------- */

/** A node as a Curated graph-node item: no source records exist, so the panel says so. */
export function evidenceItemFromNode(node: NetworkNode): CuratedEvidenceItem {
  return {
    id: node.id,
    label: node.label,
    source: 'curated',
    kind: 'graph-node',
    sourceRecordIds: node.evidence.sourceRecordIds,
    referencePeriods: [],
    assumptions: [`Classified as "${node.classification}". It is a possible mechanism, not an established effect.`],
    limitations: node.otherFactors.map((f) => `Other factor that could change the outcome: ${f}.`),
  };
}

/** A relationship as a Curated graph-edge item. */
export function evidenceItemFromEdge(edge: NetworkEdge, network: ConsequenceNetwork, relationshipLabel: string): CuratedEvidenceItem {
  const from = nodeById(network, edge.from)?.label ?? edge.from;
  const to = nodeById(network, edge.to)?.label ?? edge.to;
  return {
    id: edge.id,
    label: `${from} to ${to}`,
    source: 'curated',
    kind: 'graph-edge',
    sourceRecordIds: edge.evidence.sourceRecordIds,
    referencePeriods: [],
    assumptions: [`Relationship type: ${relationshipLabel}. ${edge.mechanism}`],
    limitations: edge.otherFactors.map((f) => `Other factor that could change the outcome: ${f}.`),
  };
}
