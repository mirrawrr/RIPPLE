import { EVIDENCE_PENDING_SECTION_TEXT, EVIDENCE_PENDING_TEXT } from '../../investigations/hormuz';

/** Evidence-pending state (Req 23.4): says plainly that no verified source is recorded. Text, not colour alone. */
export function EvidencePending() {
  return <span className="evidence-pending">{EVIDENCE_PENDING_TEXT}</span>;
}

/**
 * The same state stated once for a whole section, used when every statement in it is evidence-pending.
 * Each statement still carries its own classification badge.
 */
export function SectionEvidencePending() {
  return (
    <p className="evidence-pending evidence-pending-section" data-evidence-scope="section">
      {EVIDENCE_PENDING_SECTION_TEXT}
    </p>
  );
}
