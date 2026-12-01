import type { ReactNode } from 'react';
import type { AppMode } from '../../config/constants';
import { ClassLabel, DemoMarker, type ClassLabelProps } from '../display';

/** Class_Label, and the Demo_Marker when the view-model supplies one, of a figure. Nothing for a placeholder without a label. */
export function FigureLabels({ mode, figure }: { mode: AppMode; figure: object }) {
  const f = figure as { label?: string; marker?: string };
  if (!f.label) return null;
  return (
    <>
      <ClassLabel {...({ kind: mode, label: f.label } as ClassLabelProps)} />
      {f.marker ? (
        <>
          {' '}
          <DemoMarker />
        </>
      ) : null}
    </>
  );
}

/**
 * Shared presentation parts of the hand-rolled SVG charts (Task 9.3; Req 8.6, 8.7, 8.8).
 * Nothing here computes or rescales a displayed number: bar lengths are geometry only, and every
 * visible value is the view-model text passed in.
 */

/** Bar length for a magnitude on a shared scale. A zero (or non-positive) maximum gives length 0, never NaN. */
export function barLength(magnitude: number, max: number, fullLength: number): number {
  if (!Number.isFinite(magnitude) || !Number.isFinite(max) || max <= 0 || magnitude <= 0) return 0;
  return Math.min(fullLength, (magnitude / max) * fullLength);
}

export interface BarDatum {
  key: string;
  /** Category label, shown as text above the bar. */
  label: string;
  /** Geometry only. */
  magnitude: number;
  /** View-model text of the value (quantity and unit). */
  valueText: ReactNode;
  /** Visible Class_Label text adjacent to the value, and the Demo_Marker text when the view-model supplies one. */
  classLabelText: string | null;
  markerText: string | null;
  /** Non-colour cue: hatched fill instead of solid. */
  hatched?: boolean;
}

export interface BarChartSvgProps {
  /** Unique within the page; used for element ids. */
  chartId: string;
  title: string;
  description: string;
  categoryAxisTitle: string;
  valueAxisTitle: string;
  bars: readonly BarDatum[];
  /**
   * Optional shared geometry maximum (same units as `magnitude`). When given it replaces the
   * per-chart maximum and `scaleLabels` are drawn at the two ends of the axis.
   */
  scaleMax?: number;
  scaleLabels?: { min: ReactNode; max: ReactNode };
}

const W = 360;
const PAD = 12;
const TOP = 30;
const ROW = 74;
const FULL = W - 2 * PAD;

/**
 * Horizontal bar chart. `role="img"` with `aria-labelledby` (title and description): the SVG is one
 * image, and the always-present data table next to it is the text alternative (Req 8.6). `viewBox`
 * and `width: 100%` keep it within 320 px.
 */
export function BarChartSvg({
  chartId,
  title,
  description,
  categoryAxisTitle,
  valueAxisTitle,
  bars,
  scaleMax,
  scaleLabels,
}: BarChartSvgProps) {
  const max =
    scaleMax !== undefined
      ? scaleMax
      : bars.reduce((m, b) => (Number.isFinite(b.magnitude) && b.magnitude > m ? b.magnitude : m), 0);
  const axisY = TOP + bars.length * ROW;
  const height = axisY + 40;
  const patternId = `${chartId}-hatch`;
  const titleId = `${chartId}-title`;
  const descId = `${chartId}-desc`;
  return (
    <svg
      className="chart-svg"
      viewBox={`0 0 ${W} ${height}`}
      width="100%"
      preserveAspectRatio="xMinYMin meet"
      role="img"
      aria-labelledby={`${titleId} ${descId}`}
    >
      <title id={titleId}>{title}</title>
      <desc id={descId}>{description}</desc>
      <defs>
        <pattern id={patternId} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="3" />
        </pattern>
      </defs>
      <text x={PAD} y={16} fontSize="12" fill="currentColor" className="chart-axis-title">
        {categoryAxisTitle}
      </text>
      <line x1={PAD} y1={TOP - 4} x2={PAD} y2={axisY} stroke="currentColor" strokeWidth="1" />
      {bars.map((b, i) => {
        const y0 = TOP + i * ROW;
        return (
          <g key={b.key} className="chart-row">
            <text x={PAD + 4} y={y0 + 14} fontSize="12" fontWeight="700" fill="currentColor">
              {b.label}
            </text>
            <rect
              className="chart-bar"
              x={PAD}
              y={y0 + 20}
              width={barLength(b.magnitude, max, FULL)}
              height={16}
              fill={b.hatched ? `url(#${patternId})` : 'currentColor'}
              stroke="currentColor"
              strokeWidth="1"
            />
            <text x={PAD + 4} y={y0 + 52} fontSize="12" fill="currentColor">
              {b.valueText}
            </text>
            {(b.classLabelText || b.markerText) && (
              <text x={PAD + 4} y={y0 + 67} fontSize="11" fill="currentColor">
                {[b.classLabelText, b.markerText].filter(Boolean).join(' - ')}
              </text>
            )}
          </g>
        );
      })}
      <line x1={PAD} y1={axisY} x2={W - PAD} y2={axisY} stroke="currentColor" strokeWidth="1" />
      <text className="chart-scale-label" x={PAD} y={axisY + 14} fontSize="11" fill="currentColor">
        {scaleLabels ? scaleLabels.min : '0'}
      </text>
      {scaleLabels && (
        <>
          <line x1={W - PAD} y1={axisY} x2={W - PAD} y2={axisY + 4} stroke="currentColor" strokeWidth="1" />
          <text className="chart-scale-label" x={W - PAD} y={axisY + 14} fontSize="11" textAnchor="end" fill="currentColor">
            {scaleLabels.max}
          </text>
        </>
      )}
      <text x={PAD} y={axisY + 31} fontSize="12" fill="currentColor" className="chart-axis-title">
        {valueAxisTitle}
      </text>
    </svg>
  );
}

export interface DataTableRow {
  key: string;
  /** Row header (category label). */
  header: string;
  cells: readonly ReactNode[];
}

/** Semantic parallel data table: `<caption>`, `<th scope="col">` and `<th scope="row">`. Always rendered. */
export function ChartDataTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: readonly string[];
  rows: readonly DataTableRow[];
}) {
  return (
    <div className="table-scroll">
    <table className="chart-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">{r.header}</th>
            {r.cells.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
