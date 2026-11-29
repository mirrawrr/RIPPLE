import { CLASS_LABELS, SCENARIO_EXPOSURE_DISCLAIMER, type AppMode } from '../../config/constants';
import { LabelledFigure } from './LabelledFigure';

/**
 * Scenario_Exposure_Index value (percent) with its Calculated label and the
 * Scenario_Exposure_Disclaimer (Req 12.5). The only component that renders an
 * index value: the value is a required prop here and the disclaimer is unconditional.
 */
export function ExposureDisclaimer({ value, mode }: { value: number; mode: AppMode }) {
  return (
    <span className="exposure-index">
      <LabelledFigure
        value={value}
        unit="%"
        classLabel={mode === 'demo' ? { kind: 'demo', label: CLASS_LABELS.calculated } : { kind: 'historical', label: CLASS_LABELS.calculated }}
      />{' '}
      <small className="exposure-disclaimer">{SCENARIO_EXPOSURE_DISCLAIMER}</small>
    </span>
  );
}
