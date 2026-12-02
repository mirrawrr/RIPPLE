import { useRef } from 'react';
import { EVIDENCE_PANEL_ID, EVIDENCE_PANEL_LABELS } from '../../config/constants';
import { useEvidence } from './EvidenceContext';

/**
 * The Evidence_Panel open control a View renders (Req 10.1). It is a toggle: its visible text is its
 * accessible name ("Open evidence panel" or "Close evidence panel"), `aria-expanded` mirrors the
 * panel state and `aria-controls` names the panel region. Native <button>, so Enter and Space work.
 * It is the opener: on close, focus returns to it while it is still on the page (Req 10.9).
 */
export function EvidenceOpenButton() {
  const { isOpen, open, close } = useEvidence();
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className="evidence-open-button"
      aria-expanded={isOpen}
      aria-controls={EVIDENCE_PANEL_ID}
      onClick={() => {
        if (isOpen) close();
        else open(ref.current);
      }}
    >
      {isOpen ? EVIDENCE_PANEL_LABELS.close : EVIDENCE_PANEL_LABELS.open}
    </button>
  );
}
