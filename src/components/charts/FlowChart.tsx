import type { AppMode } from '../../config/constants';
import { formatClassLabel } from '../../domain/formatters';
import {
  rateOfTimeBasis,
  type CalculatedFigure,
  type ChartText,
  type DemoBaselineUnavailable,
  type DemoCalculatedFigure,
} from '../../domain/viewModel';
import { SourceUnavailable } from '../display';
import { BarChartSvg, ChartDataTable, FigureLabels, type BarDatum } from './chartParts';

/** The figures a flow chart reads: Historical, demo, or the demo-not-ready placeholder. */
export type FlowFigure = CalculatedFigure | DemoCalculatedFigure | DemoBaselineUnavailable;

/** Narrow slice of the per-commodity view-model (Historical, demo ready, or demo not ready). */
export interface FlowChartCommodity {
  commodityId: string;
  baseline: { status: 'available' } | { status: 'unavailable'; text: string };
  baselineDailyFlow: FlowFigure;
  dailyReducedFlow: FlowFigure;
  flowChart: ChartText;
}

export interface FlowChartProps {
  /** The view-model's `mode`. Selects the Class_Label branch only. */
  mode: AppMode;
  commodity: FlowChartCommodity;
}

const hasResult = (f: FlowFigure): f is CalculatedFigure | DemoCalculatedFigure => 'result' in f;

/**
 * Baseline daily flow versus the hypothetical daily flow reduction (amount removed) for ONE commodity, in that
 * commodity's own unit per day (Req 8.1). Never combines commodities. Every displayed value is the
 * view-model text. Parallel data table always present (Req 8.6).
 */
export function FlowChart({ mode, commodity }: FlowChartProps) {
  const { flowChart, baselineDailyFlow, dailyReducedFlow, baseline } = commodity;
  const series: { key: string; label: string; figure: FlowFigure; hatched: boolean }[] = [
    { key: 'baseline', label: 'Baseline daily flow', figure: baselineDailyFlow, hatched: false },
    { key: 'reduced', label: 'Hypothetical daily flow reduction', figure: dailyReducedFlow, hatched: true },
  ];

  const plotted: BarDatum[] = [];
  let unit: string | null = null;
  for (const s of series) {
    if (!hasResult(s.figure) || s.figure.result.status !== 'calculated') continue;
    if (unit === null) unit = s.figure.result.unit;
    plotted.push({
      key: s.key,
      label: s.label,
      magnitude: s.figure.result.value,
      valueText: s.figure.text,
      classLabelText: formatClassLabel(s.figure.label),
      markerText: 'marker' in s.figure ? s.figure.marker : null,
      hatched: s.hatched,
    });
  }

  const chartId = `flow-chart-${commodity.commodityId}`;
  const notPlotted = series.find((s) => !plotted.some((p) => p.key === s.key));

  return (
    <figure className="chart chart-flow" data-commodity={commodity.commodityId}>
      <figcaption className="chart-title">{flowChart.title}</figcaption>
      {plotted.length > 0 && unit !== null ? (
        <BarChartSvg
          chartId={chartId}
          title={flowChart.title}
          description="Horizontal bar chart of baseline daily flow and the hypothetical daily flow reduction. The reduction bar is the hypothetical amount removed from the baseline, not the flow that is left. The data table below lists every plotted value with its label and unit."
          categoryAxisTitle="Series"
          valueAxisTitle={`Daily flow (${unit} ${rateOfTimeBasis('per-day')})`}
          bars={plotted}
        />
      ) : (
        <p className="chart-note">
          {baseline.status === 'unavailable' ? (
            mode === 'historical' ? (
              <SourceUnavailable />
            ) : (
              baseline.text
            )
          ) : (
            notPlotted?.figure.text
          )}
        </p>
      )}
      <ChartDataTable
        caption={flowChart.tableCaption}
        headers={['Series', 'Value', 'Class label']}
        rows={series.map((s) => ({
          key: s.key,
          header: s.label,
          cells: [s.figure.text, <FigureLabels key="l" mode={mode} figure={s.figure} />],
        }))}
      />
    </figure>
  );
}
