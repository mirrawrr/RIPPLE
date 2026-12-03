import { NO_VERIFIED_BASELINE_EXPLANATION, DEMO_DATA_ERROR_EXPLANATION, DEMO_DATA_LOADING_EXPLANATION, type CommodityId } from '../../config/constants';
import { useViewModelInputs } from '../../data/useViewModelInputs';
import { selectViewModel, type ViewModel } from '../../domain/viewModel';
import {
  DETAIL_SCENARIO,
  SCENARIO_CUMULATIVE_NAME,
  SCENARIO_DAILY_NAME,
  SCENARIO_DEMO_NOTE,
  SCENARIO_HISTORICAL_NOTE,
  SCENARIO_LOADING_TEXT,
  SCENARIO_OPEN_LAB,
  SCENARIO_OUT_OF_SCOPE_TEXT,
  SCENARIO_TRY_DEMO,
} from '../../investigations/networkText';
import { useScenario } from '../../state/ScenarioProvider';
import { CallToActionLink } from '../CallToActionLink';
import { FigureLabels } from '../charts/chartParts';
import { SourceUnavailable } from '../display';
import { DemoModeLink } from './InvestigationLinkView';

interface FigureLike {
  text: string;
  label?: string;
  marker?: string;
  result?: { status: string };
}

function Figure({ mode, name, figure }: { mode: ViewModel['mode']; name: string; figure: FigureLike }) {
  // A not-calculable or unavailable figure is a message, not a labelled number.
  const labelled = figure.label !== undefined && figure.result?.status === 'calculated';
  return (
    <li className="network-scenario-figure">
      {name}: <strong>{figure.text}</strong>
      {labelled && (
        <>
          {' '}
          <FigureLabels mode={mode} figure={figure} />
        </>
      )}
    </li>
  );
}

/**
 * The scenario link of an oil or LNG node (Task 23.3; Req 7.6, 22). Presentational: it shows only what the
 * view-model supplies for this commodity, never a calculation or a reformatted number. Oil and LNG stay separate.
 * Historical mode without a verified baseline shows the Source-unavailable message and no number.
 */
export function NetworkScenarioBlock({
  viewModel,
  commodity,
  loading = false,
}: {
  viewModel: ViewModel;
  commodity: CommodityId;
  loading?: boolean;
}) {
  const mode = viewModel.mode;
  const slice = viewModel.commodities[commodity];
  let body;
  if (loading) {
    body = <p className="notice-loading">{SCENARIO_LOADING_TEXT}</p>;
  } else if (slice === undefined) {
    body = <p>{SCENARIO_OUT_OF_SCOPE_TEXT}</p>;
  } else if (mode === 'historical' && slice.baseline.status === 'unavailable') {
    body = (
      <>
        <p>
          <SourceUnavailable />
        </p>
        <p>
          {NO_VERIFIED_BASELINE_EXPLANATION} {SCENARIO_HISTORICAL_NOTE}
        </p>
      </>
    );
  } else {
    const figures = slice as unknown as { dailyReducedFlow: FigureLike; cumulativeReducedFlow: FigureLike };
    const notReady = 'demoStatus' in viewModel && viewModel.demoStatus !== 'ready';
    body = (
      <>
        <ul className="network-scenario-figures">
          <Figure mode={mode} name={SCENARIO_DAILY_NAME} figure={figures.dailyReducedFlow} />
          <Figure mode={mode} name={SCENARIO_CUMULATIVE_NAME} figure={figures.cumulativeReducedFlow} />
        </ul>
        {notReady ? (
          <p className="muted">{viewModel.demoStatus === 'loading' ? DEMO_DATA_LOADING_EXPLANATION : DEMO_DATA_ERROR_EXPLANATION}</p>
        ) : (
          mode === 'demo' && <p className="muted">{SCENARIO_DEMO_NOTE}</p>
        )}
      </>
    );
  }
  return (
    <div className="network-scenario" data-commodity={commodity} data-scenario-mode={mode}>
      <h4>{DETAIL_SCENARIO}</h4>
      {body}
      <p className="network-scenario-links">
        {mode === 'demo' ? (
          <CallToActionLink className="cta-primary" to="/scenario-lab">
            {SCENARIO_OPEN_LAB}
          </CallToActionLink>
        ) : (
          <DemoModeLink to="/scenario-lab">{SCENARIO_TRY_DEMO}</DemoModeLink>
        )}
      </p>
    </div>
  );
}

/** Connected block: reads the approved view-model inputs and the Active_Scenario, as the Scenario Lab does. */
export function NetworkScenarioLink({ commodity }: { commodity: CommodityId }) {
  const { scenario } = useScenario();
  const { mode, dataset, demo, analysisDate, loading } = useViewModelInputs();
  const viewModel = selectViewModel({ mode, dataset, demo, scenario, analysisDate });
  return <NetworkScenarioBlock viewModel={viewModel} commodity={commodity} loading={loading} />;
}
