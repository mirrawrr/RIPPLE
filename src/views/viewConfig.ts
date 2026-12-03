/**
 * The four Views (Req 1.1, 1.2): one name and one distinct URL path each. Paths are relative to the
 * router basename (`import.meta.env.BASE_URL`, see src/routes.tsx).
 */
export const VIEWS = [
  { id: 'overview', label: 'Overview', path: '/' },
  { id: 'explore', label: 'Explore', path: '/explore' },
  { id: 'scenario-lab', label: 'Scenario Lab', path: '/scenario-lab' },
  { id: 'intelligence-brief', label: 'Intelligence Brief', path: '/intelligence-brief' },
] as const;

export type ViewId = (typeof VIEWS)[number]['id'];

export type ViewConfig = (typeof VIEWS)[number];

/** Route `handle` carried by each View route, read with `useMatches` by the shell. */
export interface ViewHandle {
  viewId: ViewId;
  /**
   * Page name announced on arrival when it differs from the View label (Task 23.2: a case study sits under
   * the Overview, so its View id is unchanged but its page is new). Defaults to the View label.
   */
  pageTitle?: string;
}

export const viewById = (id: ViewId): ViewConfig => VIEWS.find((v) => v.id === id) as ViewConfig;

export const isViewHandle = (h: unknown): h is ViewHandle =>
  typeof h === 'object' && h !== null && VIEWS.some((v) => v.id === (h as { viewId?: unknown }).viewId);
