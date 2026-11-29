import { CLASS_LABELS } from '../../config/constants';
import { formatQuantity } from '../../domain/formatters';
import { ClassLabel, type ClassLabelProps } from './ClassLabel';
import { DemoMarker } from './DemoMarker';

/** True when the Demo_Marker accompanies the label (demo mode, Hypothetical or Calculated). */
export function needsDemoMarker(p: ClassLabelProps): boolean {
  return p.kind === 'demo' && (p.label === CLASS_LABELS.hypothetical || p.label === CLASS_LABELS.calculated);
}

export type LabelledFigureProps = {
  value: number;
  unit: string;
  /** Exactly one Class_Label: a single required prop, never an array (Req 12.1). */
  classLabel: ClassLabelProps;
};

/** A number with its unit and exactly one Class_Label; Demo_Marker added per the demo labelling table. */
export function LabelledFigure({ value, unit, classLabel }: LabelledFigureProps) {
  return (
    <span className="figure">
      <span className="figure-value">{formatQuantity(value, unit)}</span> <ClassLabel {...classLabel} />
      {needsDemoMarker(classLabel) && (
        <>
          {' '}
          <DemoMarker />
        </>
      )}
    </span>
  );
}
