import { OLDER_PERIOD_NOTICE } from '../../config/constants';
import { computeObservationAge, formatObservationAge } from '../../domain/formatters';

/** Observation_Age (Req 12.8) plus the Older_Period_Notice when stale (Req 12.9). No accuracy wording. */
export function ObservationAgeNote({ referencePeriodEnd, analysisDate }: { referencePeriodEnd: string; analysisDate: string }) {
  const age = computeObservationAge(referencePeriodEnd, analysisDate);
  return (
    <span className="observation-age">
      <span>{formatObservationAge(age)}</span>
      {age.stale && (
        <>
          {' '}
          <span className="older-period-notice">{OLDER_PERIOD_NOTICE}</span>
        </>
      )}
    </span>
  );
}
