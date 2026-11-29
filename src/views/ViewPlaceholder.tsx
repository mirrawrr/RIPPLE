import { viewById, type ViewId } from './viewConfig';

/** Placeholder body of a View (task 5.5): the single h1 and one line. Replaced by later tasks. */
export function ViewPlaceholder({ viewId }: { viewId: ViewId }) {
  return (
    <section aria-labelledby="view-title">
      <h1 id="view-title">{viewById(viewId).label}</h1>
      <p>This View is a placeholder.</p>
    </section>
  );
}
