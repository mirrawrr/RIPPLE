import type { ReactNode } from 'react';
import type { InvestigationSectionData } from '../../investigations/types';
import { ClassifiedStatement } from './ClassifiedStatement';
import { SectionEvidencePending } from './EvidencePending';
import { InvestigationLinkView } from './InvestigationLinkView';
import { KnownUncertainDisputed } from './KnownUncertainDisputed';

/** True when the section has statements and every one of them is evidence-pending. */
export function isSectionPending(section: InvestigationSectionData): boolean {
  const items = [...section.items, ...(section.groups ?? []).flatMap((g) => g.items)];
  return items.length > 0 && items.every((i) => i.evidence.status === 'pending');
}

/**
 * One question-style section of an investigation: lead, classified items, optional known/uncertain/
 * disputed block, optional labelled placeholder for a part that does not exist yet, links.
 * `widget` is the read-only extra the page supplies (for example the scenario summary).
 * When every statement shares the pending status, the section says so once and items keep only their badge.
 */
export function InvestigationSection({ section, widget }: { section: InvestigationSectionData; widget?: ReactNode }) {
  const headingId = `investigation-${section.id}`;
  const pending = isSectionPending(section);
  return (
    <section className="investigation-section" data-accent={section.accent} data-section={section.id} aria-labelledby={headingId}>
      <h2 id={headingId}>{section.heading}</h2>
      {section.lead !== undefined && <p className="section-lead">{section.lead}</p>}
      {pending && <SectionEvidencePending />}
      {section.items.length > 0 && (
        <ul className="statement-list">
          {section.items.map((item) => (
            <ClassifiedStatement key={item.id} item={item} sectionPending={pending} />
          ))}
        </ul>
      )}
      {section.groups !== undefined && <KnownUncertainDisputed groups={section.groups} sectionPending={pending} />}
      {section.upcoming !== undefined && (
        <div className="investigation-upcoming" data-upcoming="true">
          <h3>{section.upcoming.title}</h3>
          <p>{section.upcoming.text}</p>
        </div>
      )}
      {widget}
      {section.links !== undefined && section.links.length > 0 && (
        <ul className="investigation-links">
          {section.links.map((link) => (
            <InvestigationLinkView key={link.label} link={link} />
          ))}
        </ul>
      )}
    </section>
  );
}
