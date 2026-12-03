import { COMMODITY_DISPLAY_LABELS, NO_VERIFIED_BASELINE_EXPLANATION, DEMO_DATA_ERROR_EXPLANATION, DEMO_DATA_LOADING_EXPLANATION } from '../../config/constants';
import { FigureLabels } from '../../components/charts/chartParts';
import { SourceUnavailable } from '../../components/display';
import type { HistoricalBaseline, ViewModel } from '../../domain/viewModel';

function HistoricalSource({ baseline }: { baseline: HistoricalBaseline }) {
  return (
    <small>
      Unit: {baseline.unit}. Source: <span className="source-titles">{baseline.sourceTitles.join('; ')}</span>. Reference period:{' '}
      {baseline.referencePeriodText}. <span className="observation-age">{baseline.observationAgeText}</span>
      {baseline.olderPeriodNotice !== null && (
        <>
          {' '}
          <span className="older-period-notice">{baseline.olderPeriodNotice}</span>
        </>
      )}
    </small>
  );
}

/**
 * Per-commodity Baseline_Transit_Flow (Req 2.2, 2.3, 22.6, 22.8). Every displayed value, label and note
 * is read from the view-model. A missing baseline is text (the unavailable text in Historical mode,
 * DEMO_DATA_UNAVAILABLE_TEXT from the view-model in demo mode), never a number. Oil and LNG stay separate.
 */
export function OverviewBaselines({ viewModel, loading = false }: { viewModel: ViewModel; loading?: boolean }) {
  if (loading) return <p className="notice-loading">Loading data</p>;
  const mode = viewModel.mode;
  return (
    <ul className="baseline-list">
      {viewModel.commodityIds.map((id) => {
        const commodity = viewModel.commodities[id];
        if (!commodity) return null;
        const baseline = commodity.baseline;
        return (
          <li key={id} className="baseline-item" data-commodity={id}>
            <h3>{COMMODITY_DISPLAY_LABELS[id]}</h3>
            <p className="baseline-figure">
              Baseline transit flow:{' '}
              {baseline.status === 'unavailable' ? (
                mode === 'historical' ? (
                  <SourceUnavailable />
                ) : (
                  <strong>{baseline.text}</strong>
                )
              ) : (
                <>
                  <strong>{baseline.text}</strong> <FigureLabels mode={mode} figure={baseline} />
                </>
              )}
            </p>
            {baseline.status === 'unavailable' && (
              <p className="muted">
                {mode === 'historical'
                  ? NO_VERIFIED_BASELINE_EXPLANATION
                  : 'demoStatus' in viewModel && viewModel.demoStatus === 'loading'
                    ? DEMO_DATA_LOADING_EXPLANATION
                    : DEMO_DATA_ERROR_EXPLANATION}
              </p>
            )}
            {baseline.status === 'available' && (
              <p className="baseline-source">
                {'noSourceText' in baseline ? (
                  <small>
                    Unit: {baseline.unit}. <span className="no-source">{baseline.noSourceText}</span>.{' '}
                    <span className="fictional-assumption">{baseline.fictionalAssumption}</span>
                  </small>
                ) : (
                  <HistoricalSource baseline={baseline} />
                )}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
