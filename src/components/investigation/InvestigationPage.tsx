import {
  BACK_TO_OVERVIEW_LABEL,
  CLASSIFICATION_LEGEND,
  LEGEND_HEADING,
  scenarioSummaryText,
} from '../../investigations/hormuz';
import { legendClassifications, type Investigation } from '../../investigations/types';
import { useMode } from '../../state/ModeProvider';
import { useScenario } from '../../state/ScenarioProvider';
import { CallToActionLink } from '../CallToActionLink';
import { EvidenceOpenButton } from '../evidence';
import { ConsequenceNetworkView } from './ConsequenceNetwork';
import { InvestigationSection } from './InvestigationSection';
import './investigation.css';

/** Read-only summary of the Active_Scenario. The controls and the engine stay in the Scenario Lab. */
function ScenarioSummary() {
  const { scenario } = useScenario();
  return <p className="scenario-summary">{scenarioSummaryText(scenario)}</p>;
}

/**
 * A case-study page built from content data (Req 23). One h1, the Evidence_Panel open control beside it,
 * a legend of the labels that apply in the mode (demo mode drops the Historical one), then the sections
 * in order. Any Investigation renders here.
 */
export function InvestigationPage({ investigation }: { investigation: Investigation }) {
  const { mode } = useMode();
  return (
    <section aria-labelledby="view-title" className="investigation" data-investigation={investigation.id}>
      <div className="view-heading">
        <h1 id="view-title">{investigation.title}</h1>
        <EvidenceOpenButton />
      </div>
      <p className="standfirst">{investigation.summary}</p>
      <section className="label-legend" aria-labelledby="investigation-legend">
        <h2 id="investigation-legend">{LEGEND_HEADING}</h2>
        <dl>
          {legendClassifications(mode).map((label) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{CLASSIFICATION_LEGEND[label]}</dd>
            </div>
          ))}
        </dl>
      </section>
      {investigation.sections.map((section) => (
        <InvestigationSection
          key={section.id}
          section={section}
              widget={
            section.widget === 'scenario-summary' ? (
              <ScenarioSummary />
            ) : section.widget === 'consequence-network' ? (
              <ConsequenceNetworkView network={investigation.network} />
            ) : undefined
          }
        />
      ))}
      <p className="investigation-back">
        <CallToActionLink to="/">{BACK_TO_OVERVIEW_LABEL}</CallToActionLink>
      </p>
    </section>
  );
}
