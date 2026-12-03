import { useMemo } from 'react';
import { CallToActionLink } from '../components/CallToActionLink';
import { ReferenceStatement } from '../components/display';
import {
  CLASS_DEFINITIONS,
  CLASS_LABELS,
  ILLUSTRATIVE_DEFINITION,
  ILLUSTRATIVE_LABEL,
  MVP_SCOPE_STATEMENT,
  PRODUCT_EXPLANATION,
  PRODUCT_VISION,
  STATIC_DATA_STATEMENT,
  TAGLINE,
  type AppMode,
} from '../config/constants';
import { useViewModelInputs } from '../data/useViewModelInputs';
import { selectViewModel, type ViewModel } from '../domain/viewModel';
import { HORMUZ_FEATURED, HORMUZ_INVESTIGATION_PATH, OVERVIEW_EXPLORE_CTA, OVERVIEW_SCENARIO_CTA } from '../investigations/hormuz';
import { useScenario } from '../state/ScenarioProvider';
import { OverviewBaselines } from './overview/OverviewBaselines';
import { viewById } from './viewConfig';
import './overview/overview.css';

/** The class definitions shown in this mode. Demo mode shows no "Historical" definition (Req 22.6). */
export function classDefinitionsFor(mode: AppMode): Array<{ label: string; definition: string }> {
  const hypothetical = { label: CLASS_LABELS.hypothetical, definition: CLASS_DEFINITIONS.hypothetical };
  const calculated = { label: CLASS_LABELS.calculated, definition: CLASS_DEFINITIONS.calculated };
  return mode === 'demo'
    ? [{ label: ILLUSTRATIVE_LABEL, definition: ILLUSTRATIVE_DEFINITION }, hypothetical, calculated]
    : [{ label: CLASS_LABELS.historical, definition: CLASS_DEFINITIONS.historical }, hypothetical, calculated];
}

/**
 * Presentational body of the Overview (Req 2): vision and tagline, scope, the featured investigation,
 * per-commodity baselines, class definitions and the static-data statement. It must render inside the
 * router and the scenario and mode providers because its links keep the scenario and mode.
 */
export function OverviewBody({ viewModel, loading = false }: { viewModel: ViewModel; loading?: boolean }) {
  const mode = viewModel.mode;
  return (
    <section aria-labelledby="view-title" className="overview">
      <div className="overview-hero">
        <h1 id="view-title" className="overview-eyebrow">
          {viewById('overview').label}
        </h1>
        <p className="overview-vision">{PRODUCT_VISION}</p>
        <p className="overview-tagline">{TAGLINE}</p>
        <p className="overview-explanation">{PRODUCT_EXPLANATION}</p>
        <p className="overview-scope">{MVP_SCOPE_STATEMENT}</p>
      </div>

      <section className="featured-investigation" aria-labelledby="featured-title">
        <p className="featured-kicker">{HORMUZ_FEATURED.kicker}</p>
        <h2 id="featured-title">{HORMUZ_FEATURED.title}</h2>
        <p className="featured-summary">{HORMUZ_FEATURED.summary}</p>
        <p className="featured-actions">
          <CallToActionLink className="cta-primary" to={HORMUZ_INVESTIGATION_PATH}>
            {HORMUZ_FEATURED.cta}
          </CallToActionLink>
        </p>
      </section>

      <div className="overview-ctas">
        <CallToActionLink className="cta-secondary" to="/explore">
          {OVERVIEW_EXPLORE_CTA}
        </CallToActionLink>
        <CallToActionLink className="cta-secondary" to="/scenario-lab">
          {OVERVIEW_SCENARIO_CTA}
        </CallToActionLink>
      </div>

      <section className="overview-section" aria-labelledby="baselines-title">
        <h2 id="baselines-title">Baseline transit flow</h2>
        <OverviewBaselines viewModel={viewModel} loading={loading} />
        <ReferenceStatement mode={mode} />
      </section>

      <section className="overview-section" aria-labelledby="labels-title">
        <h2 id="labels-title">What the labels mean</h2>
        <dl className="class-definitions">
          {classDefinitionsFor(mode).map(({ label, definition }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="overview-section" aria-labelledby="data-title">
        <h2 id="data-title">About the data</h2>
        <p>{STATIC_DATA_STATEMENT}</p>
      </section>
    </section>
  );
}

/**
 * Overview (Req 2, Task 8.1 content). Reads the mode, the loaded data and the Active_Scenario, and
 * derives the baselines through selectViewModel with commodity scope "both" (the Overview shows both
 * commodities whatever the scope), so no value is calculated or formatted here.
 */
export function OverviewView() {
  const { scenario } = useScenario();
  // Same approved reader as the Scenario Lab: this View never imports the demo loader or provider.
  const { mode, dataset, demo, analysisDate, loading } = useViewModelInputs();
  const viewModel = useMemo(
    () => selectViewModel({ mode, dataset, demo, scenario: { ...scenario, commodityScope: 'both' }, analysisDate }),
    [mode, dataset, demo, scenario, analysisDate],
  );
  return <OverviewBody viewModel={viewModel} loading={loading} />;
}
