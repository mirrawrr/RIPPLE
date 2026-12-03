import {
  EVIDENCE_VERIFIED_TEXT,
  NEW_TAB_HINT,
  SOURCE_UNAVAILABLE_CITATION_NOTE,
} from '../../investigations/hormuz';
import type { InvestigationItem } from '../../investigations/types';
import { EvidencePending } from './EvidencePending';

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z]+/g, '-');

/**
 * One claim, question or relationship with exactly one visible classification badge (Req 23.3) and its
 * evidence status (Req 23.4). Renders as a list item. The citation, when present, is an external link
 * to a publication: it opens in a new tab and carries no figure.
 */
export function ClassifiedStatement({ item, sectionPending = false }: { item: InvestigationItem; sectionPending?: boolean }) {
  // `sectionPending`: the section already states once that every statement in it is evidence-pending,
  // so the item keeps its badge and does not repeat the notice. Verified items always show their sources.
  return (
    <li
      className="classified-statement"
      data-item-id={item.id}
      data-classification={slug(item.classification)}
      data-evidence={item.evidence.status}
    >
      <p className="classified-meta">
        <span className="classification-badge" data-classification={slug(item.classification)}>
          {item.classification}
        </span>
        {item.evidence.status === 'pending' ? (
          sectionPending ? null : <EvidencePending />
        ) : (
          <span className="evidence-verified">
            {EVIDENCE_VERIFIED_TEXT} {item.evidence.sourceRecordIds.join(', ')}
          </span>
        )}
      </p>
      <p className="classified-text">{item.text}</p>
      {item.citation !== undefined && (
        <p className="classified-citation">
          {SOURCE_UNAVAILABLE_CITATION_NOTE}{' '}
          <a href={item.citation.href} target="_blank" rel="noopener noreferrer">
            {item.citation.label}
          </a>{' '}
          <span className="muted">{NEW_TAB_HINT}</span>
        </p>
      )}
    </li>
  );
}
