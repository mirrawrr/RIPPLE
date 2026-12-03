import type { InvestigationGroup } from '../../investigations/types';
import { ClassifiedStatement } from './ClassifiedStatement';

/** Three lists side by side from a medium width, stacked below: what is known, uncertain and disputed. */
export function KnownUncertainDisputed({
  groups,
  sectionPending = false,
}: {
  groups: readonly InvestigationGroup[];
  /** The enclosing section already states that every statement is evidence-pending. */
  sectionPending?: boolean;
}) {
  return (
    <div className="kud">
      {groups.map((group) => (
        <section key={group.id} className="kud-group" aria-labelledby={`kud-${group.id}`}>
          <h3 id={`kud-${group.id}`}>{group.title}</h3>
          <ul className="statement-list">
            {group.items.map((item) => (
              <ClassifiedStatement key={item.id} item={item} sectionPending={sectionPending} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
