import type { CuratedEvidenceItem } from '../evidence/evidenceTypes';
import { ILLUSTRATIVE_MAP_LAYER, type MapFeature } from '../../data/schema';
import { ILLUSTRATIVE_ROUTE_LABEL } from './mapConstants';

/**
 * The Evidence_Panel item for a selected map feature. Always a Curated item of kind `map-feature`
 * (a map feature is never a demo item; Req 22.16). Source_Record ids are copied unchanged, so an
 * empty list stays empty and the panel states that no sources are recorded (Req 10.3).
 */
export function featureToEvidenceItem(feature: MapFeature): CuratedEvidenceItem {
  return {
    source: 'curated',
    kind: 'map-feature',
    id: feature.id,
    label: feature.name,
    sourceRecordIds: [...feature.sourceRecordIds],
    referencePeriods: [],
    assumptions: [],
    limitations: feature.layer === ILLUSTRATIVE_MAP_LAYER || feature.illustrative === true ? [ILLUSTRATIVE_ROUTE_LABEL] : [],
  };
}
