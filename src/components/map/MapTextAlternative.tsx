/**
 * MapTextAlternative (Task 11.5; Req 3.8, 14.10): every curated feature's name and type as a list of
 * buttons that drive the same selection as the map. Always in the document for assistive technology.
 * Visible when `visible` (the map cannot render); otherwise visually hidden and revealed while it
 * holds keyboard focus, so a keyboard user never lands on an invisible control.
 */
import type { MapFeature } from '../../data/schema';
import { MAP_TEXT_ALTERNATIVE_EMPTY_TEXT, MAP_TEXT_ALTERNATIVE_HEADING } from './exploreConstants';

export interface MapTextAlternativeProps {
  features: readonly MapFeature[];
  selectedId: string | null;
  onSelect: (feature: MapFeature) => void;
  visible: boolean;
}

export function MapTextAlternative({ features, selectedId, onSelect, visible }: MapTextAlternativeProps) {
  return (
    <section
      className={visible ? 'map-text-alternative' : 'map-text-alternative map-text-alternative-hidden'}
      aria-labelledby="map-text-alternative-title"
    >
      <h2 id="map-text-alternative-title">{MAP_TEXT_ALTERNATIVE_HEADING}</h2>
      {features.length === 0 ? (
        <p>{MAP_TEXT_ALTERNATIVE_EMPTY_TEXT}</p>
      ) : (
        <ul>
          {features.map((f) => (
            <li key={f.id}>
              <button type="button" aria-pressed={f.id === selectedId} onClick={() => onSelect(f)}>
                {f.name}
              </button>{' '}
              <span>{`(${f.featureType})`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
