/**
 * FeatureDetailCard (Task 11.5; Req 3.4, 3.5): name, type and layer of the selected curated feature,
 * each figure with its Class_Label, the no-sources statement, and a "Show evidence" control.
 * Presentational: the Evidence_Panel wiring is the caller's `onShowEvidence`.
 */
import type { MapFeature } from '../../data/schema';
import { formatQuantity } from '../../domain/formatters';
import { ClassLabel } from '../display';
import { MAP_LAYER_CONFIG } from './mapConfig';
import { NO_FEATURE_SELECTED_TEXT, NO_FIGURES_TEXT, NO_SOURCE_RECORDS_TEXT, SHOW_EVIDENCE_LABEL } from './exploreConstants';
import { ILLUSTRATIVE_ROUTE_LABEL } from './mapConstants';

export interface FeatureDetailCardProps {
  feature: MapFeature | null;
  onShowEvidence: (feature: MapFeature) => void;
}

export function FeatureDetailCard({ feature, onShowEvidence }: FeatureDetailCardProps) {
  return (
    <section className="feature-detail-card" aria-labelledby="feature-detail-title">
      <h2 id="feature-detail-title">Feature details</h2>
      {feature === null ? (
        <p className="feature-detail-empty">{NO_FEATURE_SELECTED_TEXT}</p>
      ) : (
        <>
          <h3 className="feature-detail-name">{feature.name}</h3>
          <dl className="feature-detail-facts">
            <dt>Type</dt>
            <dd>{feature.featureType}</dd>
            <dt>Layer</dt>
            <dd>{MAP_LAYER_CONFIG[feature.layer].label}</dd>
          </dl>
          {feature.illustrative === true && <p className="feature-detail-illustrative">{ILLUSTRATIVE_ROUTE_LABEL}</p>}
          {feature.figures !== undefined && feature.figures.length > 0 ? (
            <ul className="feature-detail-figures">
              {feature.figures.map((f) => (
                <li key={`${f.label}|${f.unit}`}>
                  {f.label}: <strong>{formatQuantity(f.value, f.unit)}</strong> <ClassLabel kind="historical" label={f.classLabel} />
                </li>
              ))}
            </ul>
          ) : (
            <p>{NO_FIGURES_TEXT}</p>
          )}
          {feature.sourceRecordIds.length === 0 && <p className="feature-detail-no-sources">{NO_SOURCE_RECORDS_TEXT}</p>}
          <button type="button" className="feature-detail-evidence" onClick={() => onShowEvidence(feature)}>
            {SHOW_EVIDENCE_LABEL}
          </button>
        </>
      )}
    </section>
  );
}
