/**
 * Map, text alternative and detail card of the Explore View (Task 11.5). Default export so the View can
 * load it with React.lazy: MapLibre then ships in its own chunk and other routes do not download it.
 * Draws only the curated features it is given; it never reads demo data (Req 22.16).
 */
import { useCallback, useState } from 'react';
import { FeatureDetailCard } from '../../components/map/FeatureDetailCard';
import { MapComponent } from '../../components/map/MapComponent';
import { MapTextAlternative } from '../../components/map/MapTextAlternative';
import { featureToEvidenceItem } from '../../components/map/featureEvidence';
import type { MapStatus } from '../../components/map/mapConstants';
import { useEvidence } from '../../components/evidence';
import type { MapFeature } from '../../data/schema';

export default function ExploreMapPanel({ features }: { features: readonly MapFeature[] }) {
  const { open, setFocusedItem } = useEvidence();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<MapStatus>('loading');

  const selected = features.find((f) => f.id === selectedId) ?? null;

  // Selecting a feature puts it in the Evidence_Panel's focus; the panel opens only through "Show evidence".
  const select = useCallback(
    (feature: MapFeature | null) => {
      setSelectedId(feature === null ? null : feature.id);
      setFocusedItem(feature === null ? null : featureToEvidenceItem(feature));
    },
    [setFocusedItem],
  );

  const showEvidence = useCallback(
    (feature: MapFeature) => {
      setFocusedItem(featureToEvidenceItem(feature));
      open();
    },
    [open, setFocusedItem],
  );

  return (
    <div className="explore-layout">
      <div className="explore-map">
        <MapComponent features={features} selectedId={selectedId} onSelect={select} onStatusChange={setStatus}>
          <MapTextAlternative features={features} selectedId={selectedId} onSelect={select} visible={status === 'webgl-unavailable'} />
        </MapComponent>
      </div>
      <div className="explore-detail">
        <FeatureDetailCard feature={selected} onShowEvidence={showEvidence} />
      </div>
    </div>
  );
}
