import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import {
  DEMO_DATA_NOTICE,
  DEMO_NO_SOURCE_TEXT,
  EVIDENCE_DEMO_GENERAL_INTRO,
  EVIDENCE_FOCUSED_ITEM_PREFIX,
  EVIDENCE_GENERAL_INTRO,
  EVIDENCE_NEW_TAB_HINT,
  EVIDENCE_NONE_RECORDED,
  EVIDENCE_NOT_AVAILABLE_TEXT,
  EVIDENCE_NO_SOURCES_IN_DATASET_TEXT,
  EVIDENCE_PANEL_ID,
  EVIDENCE_PANEL_LABELS,
  EVIDENCE_SECTION_HEADINGS,
  EVIDENCE_SOURCES_LOADING_TEXT,
  EVIDENCE_SOURCE_FIELD_LABELS,
  type AppMode,
} from '../../config/constants';
import { COLLECTION_SPECS } from '../../data/files';
import { useDataset } from '../../data/DatasetProvider';
import { formatReferencePeriod } from '../../domain/formatters';
import { useMode } from '../../state/ModeProvider';
import { useAnalysisDate } from '../AnalysisDateContext';
import { LicenceAttribution, ObservationAgeNote, SourceUnavailable } from '../display';
import { useEvidence } from './EvidenceContext';
import {
  evidenceDisplayMode,
  resolveSourceRecords,
  toSourceRecordView,
  type CuratedEvidenceItem,
  type DemoEvidenceItem,
  type EvidenceItem,
  type SourceRecordView,
} from './evidenceTypes';
import { DEMO_LIMITATIONS, GENERAL_LIMITATIONS, withItemLimitations } from './limitations';

/** Whether the Curated Source_Records can be listed. */
export type SourcesState = 'ready' | 'loading' | 'unavailable';

/* ---------- Content pieces (pure) ---------- */

function TextList({ items }: { items: readonly string[] }) {
  return (
    <ul>
      {items.map((text, i) => (
        <li key={`${i}-${text}`}>{text}</li>
      ))}
    </ul>
  );
}

/** One Source_Record with every field of Req 10.4. A missing publication date or period reads "not available" (Req 10.5). */
export function SourceRecordEntry({ record }: { record: SourceRecordView }) {
  const L = EVIDENCE_SOURCE_FIELD_LABELS;
  return (
    <li className="evidence-source" data-source-id={record.id}>
      <dl>
        <dt>{L.publisher}</dt>
        <dd>{record.publisher}</dd>
        <dt>{L.title}</dt>
        <dd>{record.title}</dd>
        <dt>{L.publicationDate}</dt>
        <dd>{record.publicationDate ?? EVIDENCE_NOT_AVAILABLE_TEXT}</dd>
        <dt>{L.referencePeriod}</dt>
        <dd>{record.referencePeriod ? formatReferencePeriod(record.referencePeriod) : EVIDENCE_NOT_AVAILABLE_TEXT}</dd>
        <dt>{L.units}</dt>
        <dd>{record.unit}</dd>
        <dt>{L.licenceAttribution}</dt>
        <dd>
          <LicenceAttribution licence={record.licence} attribution={record.attributionRequirement} />
        </dd>
        <dt>{L.verificationStatus}</dt>
        <dd>{record.verificationStatus}</dd>
        <dt>{L.link}</dt>
        <dd>
          {/* A plain external link: no handler, so it cannot change the Active_Scenario (Req 10.6). */}
          <a href={record.url} target="_blank" rel="noopener noreferrer">
            {record.title} ({EVIDENCE_NEW_TAB_HINT})
          </a>
        </dd>
      </dl>
    </li>
  );
}

function SourceList({ records, missingIds = [] }: { records: readonly SourceRecordView[]; missingIds?: readonly string[] }) {
  return (
    <ul className="evidence-sources">
      {records.map((r) => (
        <SourceRecordEntry key={r.id} record={r} />
      ))}
      {missingIds.map((id) => (
        <li key={id} className="evidence-source" data-source-id={id}>
          <SourceUnavailable /> ({id})
        </li>
      ))}
    </ul>
  );
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="evidence-section">
      <h3>{heading}</h3>
      {children}
    </section>
  );
}

function GeneralSources({ records, state }: { records: readonly SourceRecordView[]; state: SourcesState }) {
  if (state === 'loading') return <p>{EVIDENCE_SOURCES_LOADING_TEXT}</p>;
  if (state === 'unavailable') {
    return (
      <p>
        <SourceUnavailable />
      </p>
    );
  }
  if (records.length === 0) return <p>{EVIDENCE_NO_SOURCES_IN_DATASET_TEXT}</p>;
  return <SourceList records={records} />;
}

function CuratedItemContent({
  item,
  records,
  sourcesState,
  analysisDate,
}: {
  item: CuratedEvidenceItem;
  records: readonly SourceRecordView[];
  sourcesState: SourcesState;
  analysisDate: string;
}) {
  const { found, missingIds } = resolveSourceRecords(item.sourceRecordIds, records);
  // A dataset that is loading or whose source file failed cannot resolve ids: never invent or hide them.
  const unresolved = sourcesState === 'ready' ? missingIds : item.sourceRecordIds;
  const shown = sourcesState === 'ready' ? found : [];
  return (
    <>
      <Section heading={EVIDENCE_SECTION_HEADINGS.sources}>
        {item.sourceRecordIds.length === 0 ? (
          <p>{EVIDENCE_NONE_RECORDED.sources}</p>
        ) : sourcesState === 'loading' ? (
          <p>{EVIDENCE_SOURCES_LOADING_TEXT}</p>
        ) : (
          <SourceList records={shown} missingIds={unresolved} />
        )}
      </Section>
      <Section heading={EVIDENCE_SECTION_HEADINGS.assumptions}>
        {item.assumptions.length === 0 ? <p>{EVIDENCE_NONE_RECORDED.assumptions}</p> : <TextList items={item.assumptions} />}
      </Section>
      <Section heading={EVIDENCE_SECTION_HEADINGS.referencePeriods}>
        {item.referencePeriods.length === 0 ? (
          <p>{EVIDENCE_NONE_RECORDED.referencePeriods}</p>
        ) : (
          <ul className="evidence-periods">
            {item.referencePeriods.map((p) => (
              <li key={`${p.label}|${p.start}|${p.end}`}>
                {p.label}: {formatReferencePeriod(p)}. <ObservationAgeNote referencePeriodEnd={p.end} analysisDate={analysisDate} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section heading={EVIDENCE_SECTION_HEADINGS.limitations}>
        <TextList items={withItemLimitations(GENERAL_LIMITATIONS, item.limitations)} />
      </Section>
    </>
  );
}

/**
 * A Demo_Dataset item (Req 22.14): the Demo_Data_Notice, the Demo_No_Source_Text in place of the
 * Source_Records, the item's fictional assumptions and the demo limitations. No Verification_Status,
 * licence, attribution, source link, reference period or Observation_Age is rendered, and the
 * component receives no Source_Record to render them from.
 */
function DemoItemContent({ item }: { item: DemoEvidenceItem }) {
  return (
    <>
      <p className="demo-data-notice">{DEMO_DATA_NOTICE}</p>
      <Section heading={EVIDENCE_SECTION_HEADINGS.sources}>
        <p>{DEMO_NO_SOURCE_TEXT}</p>
      </Section>
      <Section heading={EVIDENCE_SECTION_HEADINGS.assumptions}>
        {item.assumptions.length === 0 ? <p>{EVIDENCE_NONE_RECORDED.assumptions}</p> : <TextList items={item.assumptions} />}
      </Section>
      <Section heading={EVIDENCE_SECTION_HEADINGS.limitations}>
        <TextList items={withItemLimitations(DEMO_LIMITATIONS, item.limitations)} />
      </Section>
    </>
  );
}

/* ---------- Panel (presentational) ---------- */

export interface EvidencePanelViewProps {
  isOpen: boolean;
  mode: AppMode;
  item: EvidenceItem | null;
  /** All Curated Source_Records. Never read in demo mode except to resolve a Curated map feature. */
  records: readonly SourceRecordView[];
  sourcesState: SourcesState;
  analysisDate: string;
  onClose: () => void;
  /** Receives the heading, which takes focus when the panel opens. */
  headingRef?: Ref<HTMLHeadingElement>;
}

/**
 * The Evidence_Panel region (Req 10, 22.14). Always present in the DOM so the open controls' aria-controls
 * resolves, and `hidden` while closed: not rendered, not in the tab order, not in the accessibility tree.
 */
export function EvidencePanelView({
  isOpen,
  mode,
  item,
  records,
  sourcesState,
  analysisDate,
  onClose,
  headingRef,
}: EvidencePanelViewProps) {
  const display = evidenceDisplayMode(mode, item);
  return (
    <aside id={EVIDENCE_PANEL_ID} className="evidence-panel" aria-label={EVIDENCE_PANEL_LABELS.panel} hidden={!isOpen}>
      {isOpen && (
        <>
          <h2 ref={headingRef} tabIndex={-1} className="evidence-heading">
            {EVIDENCE_PANEL_LABELS.panel}
          </h2>
          <button type="button" className="evidence-close-button" onClick={onClose}>
            {EVIDENCE_PANEL_LABELS.close}
          </button>
          {(display === 'curated-item' || display === 'demo-item') && item !== null ? (
            <p className="evidence-focused-item">
              {EVIDENCE_FOCUSED_ITEM_PREFIX} {item.label}
            </p>
          ) : (
            <p className="evidence-intro">
              {display === 'general-demo' ? EVIDENCE_DEMO_GENERAL_INTRO : EVIDENCE_GENERAL_INTRO}
            </p>
          )}
          {display === 'curated-item' && item?.source === 'curated' && (
            <CuratedItemContent item={item} records={records} sourcesState={sourcesState} analysisDate={analysisDate} />
          )}
          {display === 'demo-item' && item?.source === 'demo' && <DemoItemContent item={item} />}
          {display === 'general-historical' && (
            <>
              <Section heading={EVIDENCE_SECTION_HEADINGS.limitations}>
                <TextList items={GENERAL_LIMITATIONS} />
              </Section>
              <Section heading={EVIDENCE_SECTION_HEADINGS.sources}>
                <GeneralSources records={records} state={sourcesState} />
              </Section>
            </>
          )}
          {display === 'general-demo' && (
            <>
              <p className="demo-data-notice">{DEMO_DATA_NOTICE}</p>
              <Section heading={EVIDENCE_SECTION_HEADINGS.limitations}>
                <TextList items={DEMO_LIMITATIONS} />
              </Section>
              <Section heading={EVIDENCE_SECTION_HEADINGS.sources}>
                <p>{DEMO_NO_SOURCE_TEXT}</p>
              </Section>
            </>
          )}
        </>
      )}
    </aside>
  );
}

/* ---------- Panel (connected) ---------- */

const SOURCE_RECORDS_FILE = COLLECTION_SPECS.find((s) => s.key === 'sourceRecords')?.file ?? 'source-records.json';

/**
 * The single Evidence_Panel, mounted once by AppShell. Reads the open state and focused item from
 * the EvidenceProvider, the mode from ModeProvider and the Curated Source_Records from the dataset
 * provider. It never reads the Demo_Dataset: a demo item arrives through `setFocusedItem`.
 * Opening moves focus to the panel heading, so a keyboard user reaches the content (it follows
 * <main> in the page order). Closing is handled by the provider, which restores focus.
 */
export function EvidencePanel() {
  const { isOpen, focusedItem, close } = useEvidence();
  const { mode } = useMode();
  const datasetState = useDataset();
  const analysisDate = useAnalysisDate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Focus the heading on the closed -> open transition only.
  useEffect(() => {
    if (isOpen) headingRef.current?.focus();
  }, [isOpen]);

  const sourcesState: SourcesState =
    datasetState.status === 'loading'
      ? 'loading'
      : datasetState.files[SOURCE_RECORDS_FILE]?.status === 'error' ||
          datasetState.fileErrors.some((e) => e.file === SOURCE_RECORDS_FILE)
        ? 'unavailable'
        : 'ready';
  const records: SourceRecordView[] =
    datasetState.status === 'loading' ? [] : datasetState.dataset.sourceRecords.map(toSourceRecordView);

  return (
    <EvidencePanelView
      isOpen={isOpen}
      mode={mode}
      item={focusedItem}
      records={records}
      sourcesState={sourcesState}
      analysisDate={analysisDate}
      onClose={close}
      headingRef={headingRef}
    />
  );
}
