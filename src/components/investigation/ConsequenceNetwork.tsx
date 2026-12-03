import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { EVIDENCE_VERIFIED_TEXT } from '../../investigations/hormuz';
import {
  DETAIL_EMPTY_HEADING,
  DETAIL_EMPTY_TEXT,
  DETAIL_EVIDENCE,
  DETAIL_FACTORS,
  DETAIL_MECHANISM,
  DETAIL_RELATIONSHIPS,
  DETAIL_SHOW_EVIDENCE,
  DETAIL_SHOW_NODE,
  DETAIL_SHOW_RELATIONSHIP,
  DETAIL_WHY,
  DOMAIN_LABEL,
  INCOMING_PREFIX,
  NETWORK_ALL_PENDING_TEXT,
  NETWORK_DOMAINS_HEADING,
  NETWORK_EMPTY_TEXT,
  NETWORK_HINT,
  NETWORK_LEGEND_HEADING,
  NETWORK_NONE_OBSERVED_TEXT,
  NETWORK_PENDING_TAG,
  NETWORK_PENDING_TAG_MEANING,
  NETWORK_RELATIONSHIP_COLUMN,
  OUTGOING_PREFIX,
  RELATIONSHIP_DEFINITION,
  RELATIONSHIP_LABEL,
  RELATIONSHIP_LINE_STYLE,
  TEXT_LIST_EDGES,
  TEXT_LIST_NODES,
  TEXT_LIST_SUMMARY,
} from '../../investigations/networkText';
import {
  NETWORK_RELATIONSHIPS,
  incidentEdges,
  type ConsequenceNetwork,
  type InvestigationEvidence,
  type NetworkDomain,
  type NetworkEdge,
  type NetworkNode,
} from '../../investigations/types';
import { useMode } from '../../state/ModeProvider';
import { useAnnounce } from '../AnnouncerContext';
import { useEvidence } from '../evidence';
import {
  LAYOUTS,
  edgeById,
  edgeGeometry,
  evidenceItemFromEdge,
  evidenceItemFromNode,
  highlightFor,
  initialNetworkState,
  layoutForWidth,
  networkReducer,
  nodeBox,
  nodeById,
  type Highlight,
  type LayoutId,
  type NetworkAction,
  type Selection,
} from './networkModel';
import { NetworkScenarioLink } from './NetworkScenarioLink';

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z]+/g, '-');

/** Two border colours carry meaning; the area name is always also text (detail panel, text list). */
export const DOMAIN_GROUP: Record<NetworkDomain, 'earth' | 'economic'> = {
  maritime: 'earth',
  trade: 'earth',
  energy: 'economic',
  economy: 'economic',
  finance: 'economic',
  exposure: 'economic',
};

const DOMAIN_GROUPS: ReadonlyArray<{ group: 'earth' | 'economic'; domains: NetworkDomain[] }> = [
  { group: 'earth', domains: ['maritime', 'trade'] },
  { group: 'economic', domains: ['energy', 'economy', 'finance', 'exposure'] },
];

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const nodeAccessibleName = (n: NetworkNode): string =>
  `${n.label}, ${n.classification}${n.evidence.status === 'pending' ? ', evidence pending' : ''}`;

const edgeTitle = (network: ConsequenceNetwork, e: NetworkEdge): string =>
  `${nodeById(network, e.from)?.label ?? e.from} to ${nodeById(network, e.to)?.label ?? e.to}`;

/* ---------- Pieces ---------- */

function EvidenceStatus({ evidence, subject }: { evidence: InvestigationEvidence; subject: 'node' | 'relationship' }) {
  return evidence.status === 'pending' ? (
    <p className="evidence-pending" data-evidence="pending">
      Evidence pending: no verified source is recorded for this {subject}.
    </p>
  ) : (
    <p className="evidence-verified" data-evidence="verified">
      {EVIDENCE_VERIFIED_TEXT} {evidence.sourceRecordIds.join(', ')}
    </p>
  );
}

function FactorList({ factors }: { factors: readonly string[] }) {
  return (
    <ul className="network-factors">
      {factors.map((f) => (
        <li key={f}>{f}</li>
      ))}
    </ul>
  );
}

function RelationshipBadge({ relationship }: { relationship: NetworkEdge['relationship'] }) {
  return (
    <span className="relationship-badge" data-relationship={relationship}>
      {RELATIONSHIP_LABEL[relationship]}
    </span>
  );
}

/** Line sample for the legend: the same dash pattern as the drawn edge. */
function LineSample({ relationship }: { relationship: NetworkEdge['relationship'] }) {
  return (
    <svg className="legend-line" viewBox="0 0 48 8" width="48" height="8" aria-hidden="true" focusable="false">
      <line className="network-edge-line" data-relationship={relationship} x1="2" y1="4" x2="46" y2="4" />
    </svg>
  );
}

function Legend({ network }: { network: ConsequenceNetwork }) {
  const id = useId();
  const present = NETWORK_RELATIONSHIPS.filter((r) => network.edges.some((e) => e.relationship === r));
  const anyObserved = present.includes('observed');
  return (
    <section className="network-legend" aria-labelledby={`${id}-legend`}>
      <h3 id={`${id}-legend`}>{NETWORK_LEGEND_HEADING}</h3>
      <h4 className="legend-subheading">{NETWORK_RELATIONSHIP_COLUMN}</h4>
      <ul className="legend-relationships">
        {present.map((r) => (
          <li key={r} data-relationship={r}>
            <LineSample relationship={r} />
            <span>
              <strong>{RELATIONSHIP_LABEL[r]}</strong> ({RELATIONSHIP_LINE_STYLE[r].toLowerCase()}): {RELATIONSHIP_DEFINITION[r]}
            </span>
          </li>
        ))}
      </ul>
      {!anyObserved && <p className="legend-note">{NETWORK_NONE_OBSERVED_TEXT}</p>}
      <h4 className="legend-subheading">{NETWORK_DOMAINS_HEADING}</h4>
      <ul className="legend-domains">
        {DOMAIN_GROUPS.map(({ group, domains }) => (
          <li key={group}>
            <span className="legend-swatch" data-group={group} aria-hidden="true" />
            <span>{domains.map((d) => DOMAIN_LABEL[d]).join(', ')}</span>
          </li>
        ))}
      </ul>
      <p className="legend-note">{NETWORK_PENDING_TAG_MEANING}</p>
    </section>
  );
}

/** Opens the Evidence_Panel on the item the network put in focus (Req 10). */
function ShowEvidenceButton() {
  const { open } = useEvidence();
  return (
    <button type="button" className="network-button" onClick={(e) => open(e.currentTarget)}>
      {DETAIL_SHOW_EVIDENCE}
    </button>
  );
}

function RelationshipItem({
  network,
  edge,
  nodeId,
  dispatch,
  announce,
}: {
  network: ConsequenceNetwork;
  edge: NetworkEdge;
  nodeId: string;
  dispatch: (a: NetworkAction) => void;
  announce: (a: NetworkAction) => void;
}) {
  const outgoing = edge.from === nodeId;
  const other = nodeById(network, outgoing ? edge.to : edge.from);
  const heading = `${outgoing ? OUTGOING_PREFIX : INCOMING_PREFIX} ${other?.label ?? ''}`;
  return (
    <li className="network-relationship" data-edge-id={edge.id} data-relationship={edge.relationship}>
      <p className="network-relationship-head">
        <RelationshipBadge relationship={edge.relationship} /> <strong>{heading}</strong>
      </p>
      <p>{edge.mechanism}</p>
      <button
        type="button"
        className="network-button"
        aria-label={`${DETAIL_SHOW_RELATIONSHIP}: ${edgeTitle(network, edge)}`}
        onClick={() => {
          const a: NetworkAction = { type: 'select-edge', id: edge.id };
          dispatch(a);
          announce(a);
        }}
      >
        {DETAIL_SHOW_RELATIONSHIP}
      </button>
    </li>
  );
}

/** The detail panel: a node, a relationship or the prompt to select one. Its heading is the h3 of the group. */
export function NetworkDetail({
  network,
  selection,
  dispatch,
  announce,
}: {
  network: ConsequenceNetwork;
  selection: Selection;
  dispatch: (a: NetworkAction) => void;
  announce: (a: NetworkAction) => void;
}) {
  const uid = useId();
  const headingId = `${uid}-detail`;
  const node = selection?.kind === 'node' ? nodeById(network, selection.id) : undefined;
  const edge = selection?.kind === 'edge' ? edgeById(network, selection.id) : undefined;

  let content: ReactNode;
  let title = DETAIL_EMPTY_HEADING;
  if (node !== undefined) {
    title = node.label;
    const edges = incidentEdges(network, node.id);
    content = (
      <>
        <p className="network-detail-meta">
          <span className="classification-badge" data-classification={slug(node.classification)}>
            {node.classification}
          </span>{' '}
          <span className="network-area">Area: {DOMAIN_LABEL[node.domain]}</span>
        </p>
        <p>{node.summary}</p>
        <h4>{DETAIL_WHY}</h4>
        <p>{node.whyItMatters}</p>
        <h4>{DETAIL_RELATIONSHIPS}</h4>
        {edges.length === 0 ? (
          <p>This node has no recorded relationship.</p>
        ) : (
          <ul className="network-relationships">
            {edges.map((e) => (
              <RelationshipItem key={e.id} network={network} edge={e} nodeId={node.id} dispatch={dispatch} announce={announce} />
            ))}
          </ul>
        )}
        <h4>{DETAIL_FACTORS}</h4>
        <FactorList factors={node.otherFactors} />
        <h4>{DETAIL_EVIDENCE}</h4>
        <EvidenceStatus evidence={node.evidence} subject="node" />
        {node.scenarioLink !== undefined && <NetworkScenarioLink commodity={node.scenarioLink} />}
        <p>
          <ShowEvidenceButton />
        </p>
      </>
    );
  } else if (edge !== undefined) {
    title = edgeTitle(network, edge);
    const from = nodeById(network, edge.from);
    const to = nodeById(network, edge.to);
    content = (
      <>
        <p className="network-detail-meta">
          <RelationshipBadge relationship={edge.relationship} />{' '}
          <span className="network-area">{RELATIONSHIP_LINE_STYLE[edge.relationship]}</span>
        </p>
        <p>{RELATIONSHIP_DEFINITION[edge.relationship]}</p>
        <h4>{DETAIL_MECHANISM}</h4>
        <p>{edge.mechanism}</p>
        <h4>{DETAIL_FACTORS}</h4>
        <FactorList factors={edge.otherFactors} />
        <h4>{DETAIL_EVIDENCE}</h4>
        <EvidenceStatus evidence={edge.evidence} subject="relationship" />
        <p className="network-edge-nodes">
          {[from, to].map(
            (n) =>
              n !== undefined && (
                <button
                  key={n.id}
                  type="button"
                  className="network-button"
                  aria-label={`${DETAIL_SHOW_NODE}: ${n.label}`}
                  onClick={() => {
                    const a: NetworkAction = { type: 'select-node', id: n.id };
                    dispatch(a);
                    announce(a);
                  }}
                >
                  {DETAIL_SHOW_NODE}: {n.label}
                </button>
              ),
          )}
        </p>
        <p>
          <ShowEvidenceButton />
        </p>
      </>
    );
  } else {
    content = <p>{DETAIL_EMPTY_TEXT}</p>;
  }

  return (
    <section
      className="network-detail"
      aria-labelledby={headingId}
      data-selection={selection?.kind ?? 'none'}
      data-selected-id={selection?.id ?? ''}
    >
      <h3 id={headingId}>{title}</h3>
      {content}
    </section>
  );
}

/** Edges as lines with arrowheads. Decorative: the node buttons and the text list carry the content. */
function EdgeLayer({
  network,
  layout,
  highlight,
  onSelectEdge,
}: {
  network: ConsequenceNetwork;
  layout: LayoutId;
  highlight: Highlight;
  onSelectEdge: (id: string) => void;
}) {
  const spec = LAYOUTS[layout];
  return (
    <svg
      className="network-edges"
      viewBox={`0 0 ${spec.width} ${spec.height}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {network.edges.map((e) => {
        const from = nodeById(network, e.from);
        const to = nodeById(network, e.to);
        if (from === undefined || to === undefined) return null;
        const g = edgeGeometry(nodeBox(from, layout), nodeBox(to, layout));
        const highlighted = highlight.highlightedEdgeIds.has(e.id);
        return (
          <g
            key={e.id}
            className="network-edge"
            data-edge-id={e.id}
            data-relationship={e.relationship}
            data-highlighted={highlighted ? 'true' : undefined}
            data-dimmed={highlight.active && !highlighted ? 'true' : undefined}
          >
            <line className="network-edge-line" data-relationship={e.relationship} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />
            <polygon className="network-edge-arrow" data-relationship={e.relationship} points={g.arrow} />
            <line className="network-edge-hit" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} onClick={() => onSelectEdge(e.id)} />
          </g>
        );
      })}
    </svg>
  );
}

function TextList({
  network,
  dispatch,
  announce,
}: {
  network: ConsequenceNetwork;
  dispatch: (a: NetworkAction) => void;
  announce: (a: NetworkAction) => void;
}) {
  const send = (a: NetworkAction) => {
    dispatch(a);
    announce(a);
  };
  return (
    <details className="network-text-list">
      <summary>{TEXT_LIST_SUMMARY}</summary>
      <h3>{TEXT_LIST_NODES}</h3>
      <ul className="text-list-nodes">
        {network.nodes.map((n) => (
          <li key={n.id} data-node-id={n.id}>
            <button type="button" className="network-button" onClick={() => send({ type: 'select-node', id: n.id })}>
              {n.label}
            </button>{' '}
            <span className="muted">
              {n.classification}, area: {DOMAIN_LABEL[n.domain]}
              {n.evidence.status === 'pending' ? ', evidence pending' : ''}.
            </span>{' '}
            {n.summary}
          </li>
        ))}
      </ul>
      <h3>{TEXT_LIST_EDGES}</h3>
      <ul className="text-list-edges">
        {network.edges.map((e) => (
          <li key={e.id} data-edge-id={e.id} data-relationship={e.relationship}>
            <button type="button" className="network-button" onClick={() => send({ type: 'select-edge', id: e.id })}>
              {edgeTitle(network, e)}
            </button>{' '}
            <RelationshipBadge relationship={e.relationship} /> {e.mechanism}
          </li>
        ))}
      </ul>
    </details>
  );
}

/* ---------- The network ---------- */

/** Spoken when a node or relationship is selected, through the shell's single live region. */
function selectionMessage(network: ConsequenceNetwork, action: NetworkAction): string | null {
  if (action.type === 'select-node') {
    const n = nodeById(network, action.id);
    return n === undefined ? null : `Selected: ${n.label}, ${n.classification}.`;
  }
  if (action.type === 'select-edge') {
    const e = edgeById(network, action.id);
    return e === undefined ? null : `Selected relationship: ${edgeTitle(network, e)}, ${RELATIONSHIP_LABEL[e.relationship]}.`;
  }
  return null;
}

/**
 * The consequence network (Task 23.3; Req 23.5 to 23.8): nodes as native buttons over a decorative SVG of
 * edges, a detail panel, a legend and a parallel text list. Arrow keys move the roving focus, Enter or
 * Space selects, Escape clears. Nothing is predicted: each link is a possible mechanism with its class.
 *
 * `initialSelection` and `initialLayout` are test seams (static markup); production starts with nothing
 * selected and measures the available width.
 */
export function ConsequenceNetworkView({
  network,
  initialSelection = null,
  initialLayout = 'wide',
}: {
  network: ConsequenceNetwork | undefined;
  initialSelection?: Selection;
  initialLayout?: LayoutId;
}) {
  if (network === undefined || network.nodes.length === 0) {
    return (
      <p className="network-empty" data-network-state="empty">
        {NETWORK_EMPTY_TEXT}
      </p>
    );
  }
  return <NetworkBody network={network} initialSelection={initialSelection} initialLayout={initialLayout} />;
}

function NetworkBody({
  network,
  initialSelection,
  initialLayout,
}: {
  network: ConsequenceNetwork;
  initialSelection: Selection;
  initialLayout: LayoutId;
}) {
  const hintId = useId();
  const { mode } = useMode();
  const { announce } = useAnnounce();
  const { setFocusedItem } = useEvidence();
  const [state, dispatch] = useReducer(
    (s: ReturnType<typeof initialNetworkState>, a: NetworkAction) => networkReducer(network, s, a),
    network,
    (n) => ({ ...initialNetworkState(n), selection: initialSelection }),
  );
  const [layout, setLayout] = useState<LayoutId>(initialLayout);
  const stageRef = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  // Pick the layout from the width this block really has (the Evidence_Panel can take space from it).
  useIsomorphicLayoutEffect(() => {
    const el = stageRef.current;
    if (el === null) return;
    const apply = () => {
      if (el.clientWidth > 0) setLayout(layoutForWidth(el.clientWidth));
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The selection is the item the Evidence_Panel shows (Curated items only: demo mode has no network source).
  const { selection } = state;
  const item = useMemo(() => {
    if (mode !== 'historical' || selection === null) return null;
    if (selection.kind === 'node') {
      const n = nodeById(network, selection.id);
      return n === undefined ? null : evidenceItemFromNode(n);
    }
    const e = edgeById(network, selection.id);
    return e === undefined ? null : evidenceItemFromEdge(e, network, RELATIONSHIP_LABEL[e.relationship]);
  }, [mode, selection, network]);
  useEffect(() => {
    setFocusedItem(item);
    return () => setFocusedItem(null);
  }, [item, setFocusedItem]);

  const send = useCallback(
    (action: NetworkAction) => {
      dispatch(action);
    },
    [dispatch],
  );
  const speak = useCallback(
    (action: NetworkAction) => {
      const message = selectionMessage(network, action);
      if (message !== null) announce(message);
    },
    [network, announce],
  );

  const onNodeKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    let action: NetworkAction | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') action = { type: 'move', delta: 1 };
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') action = { type: 'move', delta: -1 };
    else if (e.key === 'Home') action = { type: 'first' };
    else if (e.key === 'End') action = { type: 'last' };
    if (action === null) return;
    e.preventDefault();
    const next = networkReducer(network, state, action);
    dispatch(action);
    if (next.focusId !== null) buttons.current.get(next.focusId)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && state.selection !== null) {
      e.stopPropagation();
      dispatch({ type: 'clear' });
    }
  };

  const highlight = highlightFor(network, selection);
  const spec = LAYOUTS[layout];
  const allPending = network.nodes.every((n) => n.evidence.status === 'pending') && network.edges.every((e) => e.evidence.status === 'pending');

  return (
    <div className="consequence-network" data-network="true" data-layout={layout} onKeyDown={onKeyDown}>
      {allPending && (
        <p className="evidence-pending evidence-pending-section" data-evidence-scope="network">
          {NETWORK_ALL_PENDING_TEXT}
        </p>
      )}
      <Legend network={network} />
      <p className="network-hint" id={hintId}>
        {NETWORK_HINT}
      </p>
      <div className="network-layout">
        <div className="network-stage" ref={stageRef}>
          <div
            className="network-canvas"
            data-layout={layout}
            role="group"
            aria-label="Consequence network, nodes"
            aria-describedby={hintId}
            style={{ aspectRatio: `${spec.width} / ${spec.height}` }}
          >
            <EdgeLayer
              network={network}
              layout={layout}
              highlight={highlight}
              onSelectEdge={(id) => {
                const a: NetworkAction = { type: 'select-edge', id };
                send(a);
                speak(a);
              }}
            />
            {network.nodes.map((n) => {
              const box = nodeBox(n, layout);
              const selected = highlight.selectedNodeId === n.id;
              const related = highlight.relatedNodeIds.has(n.id);
              return (
                <button
                  key={n.id}
                  ref={(el) => {
                    if (el === null) buttons.current.delete(n.id);
                    else buttons.current.set(n.id, el);
                  }}
                  type="button"
                  className="network-node"
                  data-node-id={n.id}
                  data-group={DOMAIN_GROUP[n.domain]}
                  data-evidence={n.evidence.status}
                  data-selected={selected ? 'true' : undefined}
                  data-related={related ? 'true' : undefined}
                  data-dimmed={highlight.active && !selected && !related ? 'true' : undefined}
                  aria-pressed={selected}
                  aria-label={nodeAccessibleName(n)}
                  tabIndex={state.focusId === n.id ? 0 : -1}
                  style={{
                    left: `${((box.cx - box.w / 2) / spec.width) * 100}%`,
                    top: `${((box.cy - box.h / 2) / spec.height) * 100}%`,
                    width: `${(box.w / spec.width) * 100}%`,
                    height: `${(box.h / spec.height) * 100}%`,
                  }}
                  onFocus={() => send({ type: 'focus', id: n.id })}
                  onKeyDown={onNodeKeyDown}
                  onClick={() => {
                    const a: NetworkAction = { type: 'select-node', id: n.id };
                    send(a);
                    speak(a);
                  }}
                >
                  <span className="network-node-label">{n.label}</span>
                  {/* Visual status tag drawn by CSS from data-tag: "evidence pending" is already in the
                      accessible name, and the button's text stays the label alone, which keeps the
                      visible label a contiguous part of the name (WCAG 2.5.3, label in name). */}
                  {n.evidence.status === 'pending' && (
                    <span className="network-node-tag" aria-hidden="true" data-tag={NETWORK_PENDING_TAG} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <NetworkDetail network={network} selection={selection} dispatch={send} announce={speak} />
      </div>
      <TextList network={network} dispatch={send} announce={speak} />
    </div>
  );
}
