import { createContext, useContext, type ReactNode } from 'react';
import { CLASS_LABELS, SCENARIO_EXPOSURE_DISCLAIMER, type AppMode } from '../../config/constants';
import { ClassLabel } from './ClassLabel';
import { DemoMarker } from './DemoMarker';
import { LabelledFigure } from './LabelledFigure';

/**
 * Set only by ExposureDisclaimer. ExposureIndexValue reads it, so an index value cannot be
 * rendered unless an ExposureDisclaimer (which renders the disclaimer) is an ancestor.
 */
const DisclaimerContext = createContext(false);

/**
 * A Scenario_Exposure_Index value as preformatted view-model text (never reformatted).
 * Only works inside ExposureDisclaimer; throws anywhere else. `svg` renders a <tspan> for use
 * inside an SVG <text>; otherwise a <span>.
 */
export function ExposureIndexValue({ text, svg = false }: { text: string; svg?: boolean }) {
  if (!useContext(DisclaimerContext)) {
    throw new Error('ExposureIndexValue must be rendered inside ExposureDisclaimer');
  }
  return svg ? <tspan data-exposure-index="">{text}</tspan> : <span data-exposure-index="" className="exposure-value">{text}</span>;
}

export type ExposureDisclaimerProps =
  | { value: number; mode: AppMode }
  | { text: string; mode: AppMode }
  | { children: ReactNode; mode?: AppMode };

/**
 * Scenario_Exposure_Index display with the Scenario_Exposure_Disclaimer (Req 12.5). The only way
 * an index value is rendered.
 * - `{ value, mode }`: formatted number with its Calculated label and the disclaimer.
 * - `{ text, mode }`: preformatted view-model text, Calculated label and the disclaimer.
 * - `{ children }`: container. Children may use ExposureIndexValue (HTML or SVG); the disclaimer
 *   is rendered once, visibly, after them.
 */
export function ExposureDisclaimer(props: ExposureDisclaimerProps) {
  if ('children' in props) {
    return (
      <DisclaimerContext.Provider value={true}>
        {props.children}
        <p className="exposure-disclaimer">{SCENARIO_EXPOSURE_DISCLAIMER}</p>
      </DisclaimerContext.Provider>
    );
  }
  const classLabel =
    props.mode === 'demo'
      ? ({ kind: 'demo', label: CLASS_LABELS.calculated } as const)
      : ({ kind: 'historical', label: CLASS_LABELS.calculated } as const);
  return (
    <span className="exposure-index">
      {'text' in props ? (
        <DisclaimerContext.Provider value={true}>
          <span className="figure">
            <ExposureIndexValue text={props.text} /> <ClassLabel {...classLabel} />
            {props.mode === 'demo' && (
              <>
                {' '}
                <DemoMarker />
              </>
            )}
          </span>
        </DisclaimerContext.Provider>
      ) : (
        <LabelledFigure value={props.value} unit="%" classLabel={classLabel} />
      )}{' '}
      <small className="exposure-disclaimer">{SCENARIO_EXPOSURE_DISCLAIMER}</small>
    </span>
  );
}
