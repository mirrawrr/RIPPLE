/**
 * Document-title prefix helpers (Req 22.7). Pure; idempotent in both directions.
 */
import { DEMO_DOCUMENT_TITLE_PREFIX, type AppMode } from '../config/constants';

export function stripDemoTitlePrefix(title: string): string {
  let t = title;
  while (t.startsWith(DEMO_DOCUMENT_TITLE_PREFIX)) t = t.slice(DEMO_DOCUMENT_TITLE_PREFIX.length);
  return t;
}

/** Demo mode: begins with the Demo_Document_Title_Prefix exactly once. Historical: no prefix. */
export function titleForMode(title: string, mode: AppMode): string {
  const base = stripDemoTitlePrefix(title);
  return mode === 'demo' ? `${DEMO_DOCUMENT_TITLE_PREFIX}${base}` : base;
}
