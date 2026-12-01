import { useId } from 'react';
import {
  COMMODITY_DISPLAY_LABELS,
  DEMO_DATA_ERROR_EXPLANATION,
  DEMO_DATA_LOADING_EXPLANATION,
  DEMO_MARKER,
  NO_VERIFIED_BASELINE_EXPLANATION,
  type CommodityId,
} from '../config/constants';
import type {
  DemoCommodityViewModel,
  DemoInput,
  DemoUnavailableCommodityViewModel,
  HistoricalCommodityViewModel,
  HistoricalInput,
  ViewModel,
} from '../domain/viewModel';
import { ExposureChart, FlowChart } from './charts';
import { FigureLabels } from './charts/chartParts';
import { needsDemoMarker, SourceUnavailable } from './display';

type AnyCommodity = HistoricalCommodityViewModel | DemoCommodityViewModel | DemoUnavailableCommodityViewModel;

/** Formula keys shown per commodity, in calculation order. The baseline step depends on the time basis. */
const BASELINE_FORMULAS = {
  'per-year': ['annualToDailyStep'],
  'per-day': ['baselineDailyPassthrough'],
  unknown: ['baselineDailyPassthrough', 'annualToDailyStep'],
} as const;

interface FormulaLike {
  text: string;
  inputs: readonly { field: string; term: string; classLabel: string }[];
  resultClassLabel: string;
}

/** A Class_Label with the Demo_Marker beside Hypothetical and Calculated labels in demo mode (Req 22.6). */
function Labelled({ mode, label, marker }: { mode: ViewModel['mode']; label: string; marker?: string }) {
  const withMarker = marker ?? (mode === 'demo' && needsDemoMarker({ kind: 'demo', label } as never) ? DEMO_MARKER : undefined);
  return <FigureLabels mode={mode} figure={{ label, marker: withMarker }} />;
}

function FormulaItem({ mode, formula }: { mode: ViewModel['mode']; formula: FormulaLike }) {
  return (
    <li className="formula">
      <p className="formula-text">{formula.text}</p>
      <ul>
        {formula.inputs.map((input) => (
          <li key={input.field}>
            {input.term} <Labelled mode={mode} label={input.classLabel} />
          </li>
        ))}
        <li>
          Result <Labelled mode={mode} label={formula.resultClassLabel} />
        </li>
      </ul>
    </li>
  );
}

function InputSource({ input }: { input: HistoricalInput | DemoInput }) {
  if ('noSourceText' in input) {
    return (
      <>
        <span className="no-source">{input.noSourceText}</span>. <span className="fictional-assumption">{input.fictionalAssumption}</span>
      </>
    );
  }
  return (
    <>
      Source: <span className="source-titles">{input.sourceTitles.join('; ')}</span>. Reference period:{' '}
      {input.referencePeriodText}. <span className="observation-age">{input.observationAgeText}</span>
      {input.olderPeriodNotice !== null && (
        <>
          {' '}
          <span className="older-period-notice">{input.olderPeriodNotice}</span>
        </>
      )}
    </>
  );
}

function InputItem({
  mode,
  name,
  input,
}: {
  mode: ViewModel['mode'];
  name: string;
  input: HistoricalInput | DemoInput;
}) {
  return (
    <li className="panel-input">
      {name}: <strong>{input.text}</strong> <Labelled mode={mode} label={input.label} />
      <br />
      <small>
        Unit: {input.unit}. <InputSource input={input} />
      </small>
    </li>
  );
}

interface ResultFigure {
  text: string;
  label?: string;
  marker?: string;
  result?: { status: string };
}

function ResultItem({
  mode,
  name,
  figure,
  explanation,
}: {
  mode: ViewModel['mode'];
  name: string;
  figure: ResultFigure;
  explanation: string | null;
}) {
  // A not-calculable or unavailable figure is a message, not a labelled number.
  const labelled = figure.label !== undefined && figure.result?.status === 'calculated';
  return (
    <li className="panel-result">
      {name}: <strong>{figure.text}</strong>
      {labelled && (
        <>
          {' '}
          <Labelled mode={mode} label={figure.label as string} marker={figure.marker} />
        </>
      )}
      {explanation !== null && !labelled && <span className="figure-explanation">{explanation}</span>}
    </li>
  );
}

/**
 * One commodity's formulas, inputs, results, assumptions and charts (Req 5.5, 7.1, 7.6, 7.10, 8.1, 8.2,
 * 8.5, 14.9, 22.6, 22.7, 22.12). Every displayed value, label and marker is read from the view-model;
 * nothing is calculated, rounded or reformatted here. One commodity only: oil and LNG are never combined.
 */
export function CommodityResultPanel({
  viewModel,
  commodityId,
  exposureScaleMax,
}: {
  viewModel: ViewModel;
  commodityId: CommodityId;
  /** Shared exposure scale maximum (geometry only), supplied when several exposure charts are shown together. */
  exposureScaleMax?: number;
}) {
  const uid = useId();
  const mode = viewModel.mode;
  const commodity: AnyCommodity | undefined = viewModel.commodities[commodityId];
  if (!commodity) return null;
  const headingId = `${uid}-heading`;

  // Plain-language note beside (never instead of) an unavailable figure. Presentation only.
  let explanation: string | null = null;
  if (commodity.baseline.status === 'unavailable') {
    if (viewModel.mode === 'historical') explanation = NO_VERIFIED_BASELINE_EXPLANATION;
    else if ('demoStatus' in viewModel) {
      explanation = viewModel.demoStatus === 'loading' ? DEMO_DATA_LOADING_EXPLANATION : DEMO_DATA_ERROR_EXPLANATION;
    }
  }

  const formulas = viewModel.formulas as unknown as Record<string, FormulaLike>;
  const { baseline } = commodity;
  const baselineKeys =
    baseline.status === 'available' ? BASELINE_FORMULAS[baseline.timeBasis] : BASELINE_FORMULAS.unknown;
  const formulaKeys = [...baselineKeys, 'dailyReducedFlow', 'cumulativeReducedFlow', 'scenarioExposureIndex'];

  const scenarioParams = [
    { name: 'Disruption magnitude', figure: viewModel.scenario.magnitude },
    { name: 'Disruption duration', figure: viewModel.scenario.duration },
  ];

  return (
    <section className="commodity-panel" aria-labelledby={headingId} data-commodity={commodity.commodityId}>
      <h2 id={headingId}>{COMMODITY_DISPLAY_LABELS[commodityId]}</h2>

      <div className="results-section">
        <h3>Results</h3>
        <ul className="result-figures">
          <ResultItem mode={mode} name="Baseline daily flow" figure={commodity.baselineDailyFlow} explanation={explanation} />
          <ResultItem mode={mode} name="Hypothetical daily flow reduction" figure={commodity.dailyReducedFlow} explanation={explanation} />
          <ResultItem
            mode={mode}
            name="Hypothetical cumulative flow reduction"
            figure={commodity.cumulativeReducedFlow}
            explanation={explanation}
          />
        </ul>
      </div>

      <div className="charts-section">
        <h3>Charts</h3>
        <FlowChart mode={mode} commodity={commodity} />
        <ExposureChart mode={mode} commodity={commodity} scaleMax={exposureScaleMax} />
      </div>

      <div className="methodology">
      <h3>Formulas</h3>
      <ul className="formula-list">
        {formulaKeys.map((key) => (
          <FormulaItem key={key} mode={mode} formula={formulas[key]} />
        ))}
      </ul>

      <h3>Inputs</h3>
      <ul className="input-list">
        {baseline.status === 'available' ? (
          <>
            <InputItem mode={mode} name="Baseline transit flow" input={baseline} />
            {baseline.periodDayCount !== null && (
              <li className="panel-input">
                Period day count: <strong>{baseline.periodDayCount.text}</strong>{' '}
                <Labelled
                  mode={mode}
                  label={baseline.periodDayCount.label}
                  marker={'marker' in baseline.periodDayCount ? baseline.periodDayCount.marker : undefined}
                />
              </li>
            )}
          </>
        ) : (
          <li className="panel-input">
            Baseline transit flow: {mode === 'historical' ? <SourceUnavailable /> : <strong>{baseline.text}</strong>}
          </li>
        )}
        {scenarioParams.map(({ name, figure }) => (
          <li className="panel-input" key={name}>
            {name}: <strong>{figure.text}</strong>{' '}
            <Labelled mode={mode} label={figure.label} marker={'marker' in figure ? figure.marker : undefined} />
          </li>
        ))}
        {commodity.exposure.map((entry) => (
          <InputItem
            key={entry.economyId}
            mode={mode}
            name={`${entry.economyName} chokepoint-transit import share`}
            input={entry.input}
          />
        ))}
      </ul>

      <h3>Modelling assumptions</h3>
      <ul className="assumption-list">
        {viewModel.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      </div>
    </section>
  );
}
