import { Suspense, lazy } from 'react';
import { EvidenceOpenButton } from '../components/evidence';
import { EXPLORE_COVERAGE_NOTE } from '../components/map/exploreConstants';
import { MAP_LOADING_TEXT } from '../components/map/mapConstants';
import { useDataset } from '../data/DatasetProvider';
import type { MapFeature } from '../data/schema';
import { viewById } from './viewConfig';
import './explore/explore.css';

/** MapLibre loads only when Explore opens (own chunk). */
const ExploreMapPanel = lazy(() => import('./explore/ExploreMapPanel'));

const NO_FEATURES: readonly MapFeature[] = [];

/** Presentational body: heading, map panel (lazy, with a visible loading state) and the coverage note. */
export function ExploreBody({ features }: { features: readonly MapFeature[] }) {
  return (
    <section aria-labelledby="view-title" className="explore-view">
      <div className="view-heading">
        <h1 id="view-title">{viewById('explore').label}</h1>
        <EvidenceOpenButton />
      </div>
      <p className="explore-coverage-note">{EXPLORE_COVERAGE_NOTE}</p>
      <Suspense
        fallback={
          <p role="status" className="map-loading">
            {MAP_LOADING_TEXT}
          </p>
        }
      >
        <ExploreMapPanel features={features} />
      </Suspense>
    </section>
  );
}

/**
 * Explore (Req 3, 22.16). Passes only the Curated map features to the map, in both modes: the View has
 * no demo branch and reads no demo data, so no Demo_Dataset value reaches the map or the detail card.
 */
export function ExploreView() {
  const state = useDataset();
  const features = state.status === 'loading' ? NO_FEATURES : state.dataset.mapFeatures;
  return <ExploreBody features={features} />;
}
