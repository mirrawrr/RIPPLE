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
  widget?: 'scenario-summary';
}

export interface Investigation {
  id: string;
  title: string;
  summary: string;
  /** The region the case study concerns, and where the existing map shows it. */
  region: { name: string; mapPath: string };
  sections: InvestigationSectionData[];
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
