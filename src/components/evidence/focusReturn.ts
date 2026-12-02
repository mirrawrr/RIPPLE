/**
 * Focus return for the Evidence_Panel close control (Req 10.9; design: Accessibility, focus management).
 * `resolveFocusReturnTarget` is the pure decision and is unit-tested; `returnFocus` applies it to the DOM.
 */

/** The only property the decision reads from an element. */
export interface Connectable {
  isConnected: boolean;
}

/**
 * The element that receives focus after the panel closes: the opener while it is still in the
 * document, otherwise the View's main heading, otherwise nothing.
 */
export function resolveFocusReturnTarget<T extends Connectable>(
  opener: T | null | undefined,
  mainHeading: () => T | null,
): T | null {
  if (opener && opener.isConnected) return opener;
  return mainHeading();
}

/** The View's main heading: the single h1 inside <main>. */
export function findMainHeading(doc: Document = document): HTMLElement | null {
  return doc.querySelector<HTMLElement>('main h1');
}

/** Moves focus to the opener or, when it is gone, to the View's h1 (made programmatically focusable). Returns the target. */
export function returnFocus(opener: HTMLElement | null, doc: Document = document): HTMLElement | null {
  const target = resolveFocusReturnTarget(opener, () => findMainHeading(doc));
  if (!target) return null;
  if (!target.hasAttribute('tabindex') && target !== opener) target.setAttribute('tabindex', '-1');
  target.focus();
  return target;
}
