import { CLASS_LABELS, ILLUSTRATIVE_LABEL, type ClassLabel as HistoricalClassLabel, type DemoClassLabel } from '../../config/constants';
import { formatClassLabel } from '../../domain/formatters';

/**
 * Discriminated by the view-model branch. A Historical view-model label type
 * (no "Illustrative") can only go to the 'historical' branch, so passing
 * "Illustrative" there is a compile-time error (design: Cross-view consistency).
 */
export type ClassLabelProps =
  | { kind: 'historical'; label: HistoricalClassLabel }
  | { kind: 'demo'; label: DemoClassLabel };

/**
 * Class_Label (Req 12.1, 22.6). The label is visible text, never colour only.
 * Runtime guard: "Illustrative" on the historical branch throws.
 */
export function ClassLabel({ kind, label }: ClassLabelProps) {
  if (kind === 'historical' && (label as string) === ILLUSTRATIVE_LABEL) {
    throw new RangeError('Illustrative Class_Label is not permitted on a Historical view-model');
  }
  if (kind === 'demo' && (label as string) === CLASS_LABELS.historical) {
    throw new RangeError('Historical Class_Label is not permitted on a demo view-model');
  }
  return (
    <span className="class-label" data-class={formatClassLabel(label)}>
      {formatClassLabel(label)}
    </span>
  );
}
