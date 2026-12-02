/**
 * Evidence_Panel data model (Task 10.1; Req 10, 22.14). Pure types and functions: no React, no DOM.
 *
 * An EvidenceItem is what a View puts in focus (a commodity figure, a map feature, a graph node or
 * edge, a Calculated_Outcome). It is a union on `source`:
 *  - `curated`: Source_Record ids plus data reference periods. May be empty; the panel then says so.
 *  - `demo`: a Demo_Dataset item. It has no Source_Record ids and no reference periods at the type
 *    level, so a demo item cannot be shown with a source link, Verification_Status, licence,
 *    attribution or Observation_Age (Req 22.14). A map feature is never a demo item (Req 22.16).
 */
import type { AppMode } from '../../config/constants';
import type { SourceRecord } from '../../data/schema';

export type EvidenceItemKind = 'commodity-figure' | 'map-feature' | 'graph-node' | 'graph-edge' | 'calculated-outcome';

/** A data reference period of a Curated item, with what it describes (for example "Baseline transit flow"). */
export interface EvidenceReferencePeriod {
  label: string;
  start: string;
  end: string;
}

interface EvidenceItemCommon {
  /** Stable id of the item (record id or a View-defined id). */
  id: string;
  /** Short human-readable name, shown as "Evidence for: <label>". */
  label: string;
  /** Curated: Hypothetical_Assumptions of the item. Demo: the item's fictional assumptions. */
  assumptions: readonly string[];
  /** Item-specific limitations, shown after the general limitations of Req 10.8. */
  limitations: readonly string[];
}

export interface CuratedEvidenceItem extends EvidenceItemCommon {
  source: 'curated';
  kind: EvidenceItemKind;
  /** May be empty: the panel then states that no sources are recorded for this item (Req 10.3). */
  sourceRecordIds: readonly string[];
  referencePeriods: readonly EvidenceReferencePeriod[];
}

export interface DemoEvidenceItem extends EvidenceItemCommon {
  source: 'demo';
  kind: Exclude<EvidenceItemKind, 'map-feature'>;
}

export type EvidenceItem = CuratedEvidenceItem | DemoEvidenceItem;

/**
 * A Source_Record as the panel displays it. Publication date and data reference period are optional
 * so a record that lacks one shows "not available" (Req 10.5; design: dateKind amendment).
 */
export interface SourceRecordView {
  id: string;
  publisher: string;
  title: string;
  url: string;
  publicationDate?: string;
  referencePeriod?: { start: string; end: string };
  unit: string;
  licence: string;
  attributionRequirement: string;
  verificationStatus: string;
}

export function toSourceRecordView(s: SourceRecord): SourceRecordView {
  return {
    id: s.id,
    publisher: s.publisher,
    title: s.title,
    url: s.url,
    publicationDate: s.publicationDate,
    referencePeriod: { start: s.referencePeriodStart, end: s.referencePeriodEnd },
    unit: s.unit,
    licence: s.licence,
    attributionRequirement: s.attributionRequirement,
    verificationStatus: s.verificationStatus,
  };
}

/** What the panel shows, given the App_Mode and the focused item. */
export type EvidenceDisplayMode = 'general-historical' | 'general-demo' | 'curated-item' | 'demo-item';

/**
 * Chooses the panel content. A demo item is shown only in demo mode, and a Curated item only in
 * Historical_Mode, except a map feature, which keeps its Curated behaviour in demo mode (Req 22.16).
 * An item that does not fit the mode is ignored and the general content is shown, so Curated data
 * never appears in demo mode and demo content never appears in Historical_Mode (Req 22.2, 22.6).
 */
export function evidenceDisplayMode(mode: AppMode, item: EvidenceItem | null): EvidenceDisplayMode {
  if (item !== null) {
    if (item.source === 'demo' && mode === 'demo') return 'demo-item';
    if (item.source === 'curated' && (mode === 'historical' || item.kind === 'map-feature')) return 'curated-item';
  }
  return mode === 'demo' ? 'general-demo' : 'general-historical';
}

export interface ResolvedSources {
  found: SourceRecordView[];
  /** Ids the item cites that the loaded dataset does not hold. Shown with the SourceUnavailable text. */
  missingIds: string[];
}

/** Looks up an item's Source_Record ids in the loaded records, keeping the item's order. */
export function resolveSourceRecords(ids: readonly string[], records: readonly SourceRecordView[]): ResolvedSources {
  const byId = new Map(records.map((r) => [r.id, r]));
  const found: SourceRecordView[] = [];
  const missingIds: string[] = [];
  for (const id of ids) {
    const record = byId.get(id);
    if (record) found.push(record);
    else missingIds.push(id);
  }
  return { found, missingIds };
}
