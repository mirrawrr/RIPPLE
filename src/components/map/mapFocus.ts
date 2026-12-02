/**
 * Focus helper for the map's Escape exit (Req 3.2, 14.11). The map canvas is one Tab stop. MapLibre's
 * zoom buttons and attribution links keep their default tab order and are reached after the canvas.
 */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

const isTabbable = (el: HTMLElement): boolean => el.tabIndex >= 0 && !el.hidden && el.getClientRects().length > 0;

/** Moves focus to the first tabbable element that follows `from` in document order and is not inside it. */
export function focusNextAfter(from: HTMLElement): boolean {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE));
  const next = candidates.find(
    (el) => !from.contains(el) && Boolean(from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && isTabbable(el),
  );
  if (!next) return false;
  next.focus();
  return true;
}
