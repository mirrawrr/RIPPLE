import { useAnalysisDate } from '../components/AnalysisDateContext';
import type { AppMode } from '../config/constants';
import { useMode } from '../state/ModeProvider';
import { useDataset } from './DatasetProvider';
import type { DemoState } from './demoLoader';
import { useDemoDataset } from './DemoDatasetProvider';
import type { LoadedDataset } from './loader';

/** Stand-in dataset while the Curated_Dataset loads. Never displayed: the Historical body waits for the load. */
export const EMPTY_DATASET: LoadedDataset = {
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

export interface ViewModelInputs {
  mode: AppMode;
  dataset: LoadedDataset;
  demo: DemoState;
  analysisDate: string;
  /** True while Historical mode waits for the Curated_Dataset. */
  loading: boolean;
}

/**
 * The single approved reader of the demo state for Views (import boundary, Task 9.4 and 23.2). Views that
 * pass inputs to selectViewModel read them here, so no View imports the demo loader or provider itself.
 * It only collects state; selectViewModel stays the one place that derives what is displayed.
 */
export function useViewModelInputs(): ViewModelInputs {
  const { mode } = useMode();
  const datasetState = useDataset();
  const demo = useDemoDataset();
  const analysisDate = useAnalysisDate();
  return {
    mode,
    dataset: datasetState.status === 'loading' ? EMPTY_DATASET : datasetState.dataset,
    demo,
    analysisDate,
    loading: mode === 'historical' && datasetState.status === 'loading',
  };
}
