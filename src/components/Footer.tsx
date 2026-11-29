import { DATASET_VERSION_UNAVAILABLE_TEXT } from '../config/constants';
import { useDataset } from '../data/DatasetProvider';
import type { DatasetVersion } from '../data/loader';
import type { SourceRecord } from '../data/schema';

export interface LicenceEntry {
  licence: string;
  attribution: string;
}

/** Distinct licence/attribution pairs of the loaded Source_Records, in first-seen order. */
export function licenceRollUp(sources: ReadonlyArray<Pick<SourceRecord, 'licence' | 'attributionRequirement'>>): LicenceEntry[] {
  const seen = new Set<string>();
  const out: LicenceEntry[] = [];
  for (const s of sources) {
    const key = JSON.stringify([s.licence, s.attributionRequirement]);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ licence: s.licence, attribution: s.attributionRequirement });
  }
  return out;
}

/** Pure footer (Req 12.7, 12.11). With no licence entries (link-only dataset) no roll-up is rendered. */
export function FooterContent({ version, licences }: { version: DatasetVersion; licences: readonly LicenceEntry[] }) {
  return (
    <footer>
      {version.available ? (
        <p>
          Dataset version <span>{version.schemaVersion}</span>, build date <time dateTime={version.buildDate}>{version.buildDate}</time>
        </p>
      ) : (
        <p>{DATASET_VERSION_UNAVAILABLE_TEXT}</p>
      )}
      {licences.length > 0 && (
        <ul aria-label="Source licences and attribution">
          {licences.map((l) => (
            <li key={`${l.licence}|${l.attribution}`}>
              {`${l.licence}. ${l.attribution}`}
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}

export function Footer() {
  const state = useDataset();
  if (state.status === 'loading') {
    return <FooterContent version={{ available: false, text: DATASET_VERSION_UNAVAILABLE_TEXT }} licences={[]} />;
  }
  return <FooterContent version={state.version} licences={licenceRollUp(state.dataset.sourceRecords)} />;
}
