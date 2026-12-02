import type { ReactNode } from 'react';
import { viewById, type ViewId } from './viewConfig';

/**
 * Placeholder body of a View (task 5.5): the single h1 and one line. Replaced by later tasks.
 * `children` render directly after the h1 (the Evidence_Panel open control, Task 10.1).
 */
export function ViewPlaceholder({ viewId, children }: { viewId: ViewId; children?: ReactNode }) {
  return (
    <section aria-labelledby="view-title">
      {children === undefined ? (
        <h1 id="view-title">{viewById(viewId).label}</h1>
      ) : (
        <div className="view-heading">
          <h1 id="view-title">{viewById(viewId).label}</h1>
          {children}
        </div>
      )}
      <p>This View is a placeholder.</p>
    </section>
  );
}
