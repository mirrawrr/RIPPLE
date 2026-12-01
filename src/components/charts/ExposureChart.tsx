import {
  DEMO_DATA_UNAVAILABLE_TEXT,
  NO_VERIFIED_COUNTRY_DATA_TEXT,
  TOP_N_EXPOSURE,
  type AppMode,
} from '../../config/constants';
import { formatClassLabel, formatQuantity } from '../../domain/formatters';
import type { CalculatedValue } from '../../engine/types';
import type { ChartText } from '../../domain/viewModel';
import { ExposureDisclaimer, ExposureIndexValue } from '../display';
import { BarChartSvg, ChartDataTable, FigureLabels, type BarDatum } from './chartParts';

/** One ranked row, as the view-model supplies it (Historical or demo). */
export interface ExposureChartEntry {
  economyId: string;
  economyName: string;
  label: string;
  result: CalculatedValue;
  text: string;
  marker?: string;
}

/** Narrow slice of the per-commodity view-model (Historical, demo ready, or demo not ready). */
export interface ExposureChartCommodity {
  commodityId: string;
  baseline: { status: 'available' } | { status: 'unavailable'; text: string };
  /** Already ranked by 7.6 (descending, ties by name, at most five). Order is kept as given. */
  exposure: readonly ExposureChartEntry[];
  /** Absent on the demo-not-ready view-model, which has no exposure rows. */
  exposureDisclaimer?: string;
  exposureChart: ChartText;
}

export interface ExposureChartProps {
  /** The view-model's `mode`. Selects the Class_Label branch only. */
  mode: AppMode;
  commodity: ExposureChartCommodity;
  /**
   * Optional shared scale maximum in percent, supplied by the caller (see sharedExposureScaleMax).
   * When present, bar geometry uses it instead of this chart's own maximum and the scale is labelled.
   */
  scaleMax?: number;
}

/**
 * Largest calculated Scenario_Exposure_Index among the displayed rows (at most TOP_N_EXPOSURE per
 * commodity) of the supplied commodity slices; 0 if there are none. Geometry only.
 */
export function sharedExposureScaleMax(commodities: readonly Pick<ExposureChartCommodity, 'exposure'>[]): number {
  let max = 0;
  for (const c of commodities) {
    for (const r of c.exposure.slice(0, TOP_N_EXPOSURE)) {
      if (r.result.status === 'calculated' && Number.isFinite(r.result.value) && r.result.value > max) {
        max = r.result.value;
      }
    }
  }
  return max;
}

/**
 * Scenario_Exposure_Index by Quantified_Economy for ONE commodity (Req 8.2, 8.4). Rows are drawn in
 * the view-model's order, at most TOP_N_EXPOSURE, never padded. With no Quantified_Economy the chart
 * is replaced by a message and no axes are drawn. The Scenario_Exposure_Disclaimer is shown on every
 * chart that has rows (Req 8.7, 12.5).
 */
export function ExposureChart({ mode, commodity, scaleMax }: ExposureChartProps) {
  const shared = scaleMax !== undefined && Number.isFinite(scaleMax) && scaleMax >= 0 ? scaleMax : undefined;
  const scaleText = shared !== undefined ? formatQuantity(shared, 'percent') : null;
  const { exposureChart, baseline } = commodity;
  const rows = commodity.exposure.slice(0, TOP_N_EXPOSURE);

  if (rows.length === 0) {
    return (
      <figure className="chart chart-exposure chart-empty" data-commodity={commodity.commodityId}>
        <figcaption className="chart-title">{exposureChart.title}</figcaption>
        <p className="chart-note">
          {mode === 'demo' && baseline.status === 'unavailable' ? baseline.text || DEMO_DATA_UNAVAILABLE_TEXT : NO_VERIFIED_COUNTRY_DATA_TEXT}
        </p>
      </figure>
    );
  }

  const plotted: BarDatum[] = [];
  let unit: string | null = null;
  for (const r of rows) {
    if (r.result.status !== 'calculated') continue;
    if (unit === null) unit = r.result.unit;
    plotted.push({
      key: r.economyId,
      label: r.economyName,
      magnitude: r.result.value,
      valueText: <ExposureIndexValue svg text={r.text} />,
      classLabelText: formatClassLabel(r.label as Parameters<typeof formatClassLabel>[0]),
      markerText: r.marker ?? null,
    });
  }

  return (
    <figure className="chart chart-exposure" data-commodity={commodity.commodityId}>
      <figcaption className="chart-title">{exposureChart.title}</figcaption>
      <ExposureDisclaimer mode={mode}>
      {plotted.length > 0 && unit !== null && (
        <BarChartSvg
          chartId={`exposure-chart-${commodity.commodityId}`}
          title={exposureChart.title}
          description="Horizontal bar chart, ranked from highest to lowest. The data table below lists every plotted value with its label and unit."
          categoryAxisTitle="Economy"
          valueAxisTitle={`Scenario Exposure Index (${unit})`}
          bars={plotted}
          scaleMax={shared}
          scaleLabels={
            scaleText !== null
              ? {
                  min: <ExposureIndexValue svg text={formatQuantity(0, 'percent')} />,
                  max: <ExposureIndexValue svg text={scaleText} />,
                }
              : undefined
          }
        />
      )}
      {scaleText !== null && plotted.length > 0 && (
        <p className="chart-note chart-scale-note">
          Shared scale for the exposure charts shown: 0 to <ExposureIndexValue text={scaleText} />
        </p>
      )}
      <ChartDataTable
        caption={exposureChart.tableCaption}
        headers={['Economy', 'Scenario Exposure Index', 'Class label']}
        rows={rows.map((r) => ({
          key: r.economyId,
          header: r.economyName,
          cells: [<ExposureIndexValue key="v" text={r.text} />, <FigureLabels key="l" mode={mode} figure={r} />],
        }))}
      />
      </ExposureDisclaimer>
    </figure>
  );
}
