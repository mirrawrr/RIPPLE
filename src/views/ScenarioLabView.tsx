import { useEffect, useMemo, useRef } from 'react';
import { useAnalysisDate } from '../components/AnalysisDateContext';
import { useAnnounce } from '../components/AnnouncerContext';
import { CommodityResultPanel } from '../components/CommodityResultPanel';
import { sharedExposureScaleMax } from '../components/charts';
import { EvidenceOpenButton } from '../components/evidence';
import { ScenarioControls } from '../components/ScenarioControls';
import { useDataset } from '../data/DatasetProvider';
import { useDemoDataset } from '../data/DemoDatasetProvider';
import type { LoadedDataset } from '../data/loader';
import { selectViewModel, type ViewModel } from '../domain/viewModel';
import { useMode } from '../state/ModeProvider';
import { useScenario } from '../state/ScenarioProvider';
import { viewById } from './viewConfig';

/** Stand-in dataset while the Curated_Dataset loads. Never displayed: the Historical body waits for the load. */
const EMPTY_DATASET: LoadedDataset = {
  datasets: [],
  chokepoints: [],
  commodities: [],
  economies: [],
  sourceRecords: [],
  historicalObservations: [],
  dependencyShares: [],
  qualitativeDependencies: [],
  graphNodes: [],
  graphEdges: [],
  mapFeatures: [],
};

/** Presentational body: the controls, then one panel per commodity in scope (never a combined one). */
export function ScenarioLabBody({ viewModel, loading = false }: { viewModel: ViewModel; loading?: boolean }) {
  // One shared exposure scale, only when several commodities are shown and each has exposure rows.
  // Geometry only: rankings and displayed values are unchanged. Single scope keeps its own scale.
  const slices = viewModel.commodityIds.flatMap((id) => {
    const c = viewModel.commodities[id];
    return c ? [c] : [];
  });
  const exposureScaleMax =
    slices.length > 1 && slices.every((c) => c.exposure.length > 0) ? sharedExposureScaleMax(slices) : undefined;
  return (
    <section aria-labelledby="view-title" className="scenario-lab">
      <div className="view-heading">
        <h1 id="view-title">{viewById('scenario-lab').label}</h1>
        <EvidenceOpenButton />
      </div>
      <ScenarioControls />
      {loading ? (
        <p className="notice-loading">Loading data</p>
      ) : (
        <div className="commodity-panels">
          {viewModel.commodityIds.map((id) => (
            <CommodityResultPanel key={id} viewModel={viewModel} commodityId={id} exposureScaleMax={exposureScaleMax} />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Scenario Lab (Req 5, 7, 8, 14.9, 22). Reads the Active_Scenario, the mode and the loaded data,
 * derives everything displayed through selectViewModel, and announces its result summary through
 * the shell's single live region on each scenario change (not on mount).
 */
export function ScenarioLabView() {
  const { scenario } = useScenario();
  const { mode } = useMode();
  const datasetState = useDataset();
  const demo = useDemoDataset();
  const analysisDate = useAnalysisDate();
  const { announce } = useAnnounce();

  const dataset = datasetState.status === 'loading' ? EMPTY_DATASET : datasetState.dataset;
  const viewModel = useMemo(
    () => selectViewModel({ mode, dataset, demo, scenario, analysisDate }),
    [mode, dataset, demo, scenario, analysisDate],
  );

  // Announce once per scenario change. The first run only records the mount-time scenario. A rejected
  // control entry does not change the Active_Scenario, so it triggers only the control's own error
  // announcement, never a result announcement. Mode and data-load changes are announced elsewhere.
  const latest = useRef(viewModel.announcement);
  latest.current = viewModel.announcement;
  const previous = useRef<string | null>(null);
  const key = `${scenario.magnitudePercent}|${scenario.durationDays}|${scenario.commodityScope}`;
  useEffect(() => {
    if (previous.current !== null && previous.current !== key) announce(latest.current);
    previous.current = key;
  }, [key, announce]);

  return <ScenarioLabBody viewModel={viewModel} loading={mode === 'historical' && datasetState.status === 'loading'} />;
}
