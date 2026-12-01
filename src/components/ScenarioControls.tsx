import { useEffect, useId, useRef } from 'react';
import {
  CLASS_LABELS,
  COMMODITY_DISPLAY_LABELS,
  COMMODITY_SCOPES,
  CONTROL_LABELS,
  HYPOTHETICAL_REDUCTION_STATEMENT,
  type CommodityScope,
} from '../config/constants';
import type { ActiveScenario } from '../engine/types';
import { useMode } from '../state/ModeProvider';
import { useScenario } from '../state/ScenarioProvider';
import type { ScenarioState } from '../state/scenarioReducer';
import { useAnnounce } from './AnnouncerContext';
import { ClassLabel } from './display/ClassLabel';
import { DemoMarker } from './display/DemoMarker';

/** Visible option text per Commodity_Scope value (Req 5.3). Values stay oil | lng | both. */
const SCOPE_OPTION_TEXT: Record<CommodityScope, string> = { ...COMMODITY_DISPLAY_LABELS, both: 'Both' };

export interface ScenarioControlsViewProps {
  scenario: ActiveScenario;
  drafts: ScenarioState['drafts'];
  errors: ScenarioState['errors'];
  onMagnitude: (raw: string) => void;
  onDuration: (raw: string) => void;
  onScope: (raw: string) => void;
  onReset: () => void;
  /** Show the Demo_Marker beside each Hypothetical Class_Label (demo mode). Default false. */
  demoMarker?: boolean;
}

/**
 * The text to announce for the controls' current errors (Req 6.8): the exact error messages, in
 * control order, or '' when no control shows an error.
 */
export function controlErrorAnnouncement(errors: ScenarioState['errors']): string {
  return [errors.magnitudePercent, errors.durationDays, errors.commodityScope]
    .filter((m): m is string => m !== undefined)
    .join(' ');
}

export type ErrorAnnouncementPlan =
  | { kind: 'none' }
  | { kind: 'announce'; text: string }
  | { kind: 'clear' };

/**
 * What to do when the provider's `errors` object changes (Req 6.8). The reducer returns a new
 * `errors` object for every input it rejects and the same object when nothing changed, so a new
 * identity with error text is one genuine rejection event, even if its text equals the previous
 * one. A re-render with the same object plans nothing.
 */
export function planErrorAnnouncement(
  previous: ScenarioState['errors'],
  next: ScenarioState['errors'],
): ErrorAnnouncementPlan {
  if (previous === next) return { kind: 'none' };
  const text = controlErrorAnnouncement(next);
  if (text !== '') return { kind: 'announce', text };
  return controlErrorAnnouncement(previous) !== '' ? { kind: 'clear' } : { kind: 'none' };
}

/** Presentational controls (Req 5.1 to 5.8, 6.5 to 6.9). State and validation live in the provider. */
export function ScenarioControlsView({
  scenario,
  drafts,
  errors,
  onMagnitude,
  onDuration,
  onScope,
  onReset,
  demoMarker = false,
}: ScenarioControlsViewProps) {
  const uid = useId();
  const marker = demoMarker ? (
    <>
      {' '}
      <DemoMarker />
    </>
  ) : null;
  const numeric = [
    { field: 'magnitudePercent', onChange: onMagnitude },
    { field: 'durationDays', onChange: onDuration },
  ] as const;
  const scopeErrorId = `${uid}-commodityScope-error`;

  return (
    <section className="scenario-controls" aria-labelledby={`${uid}-heading`}>
      <h2 id={`${uid}-heading`}>Scenario controls</h2>
      <p className="scenario-statement">{HYPOTHETICAL_REDUCTION_STATEMENT}</p>

      {numeric.map(({ field, onChange }) => {
        const inputId = `${uid}-${field}`;
        const errorId = `${inputId}-error`;
        const error = errors[field];
        return (
          <div className="scenario-control" key={field}>
            <label htmlFor={inputId}>{CONTROL_LABELS[field]}</label>{' '}
            <ClassLabel kind="historical" label={CLASS_LABELS.hypothetical} />
            {marker}
            <br />
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={drafts[field] ?? String(scenario[field])}
              onChange={(e) => onChange(e.target.value)}
              aria-invalid={error !== undefined ? 'true' : undefined}
              aria-describedby={error !== undefined ? errorId : undefined}
            />
            {error !== undefined && (
              <p id={errorId} className="control-error">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <div className="scenario-control">
        <fieldset aria-describedby={errors.commodityScope !== undefined ? scopeErrorId : undefined}>
          <legend>{CONTROL_LABELS.commodityScope}</legend>
          {COMMODITY_SCOPES.map((value) => (
            <label key={value} className="scope-option">
              <input
                type="radio"
                name={`${uid}-scope`}
                value={value}
                checked={scenario.commodityScope === value}
                onChange={() => onScope(value)}
              />{' '}
              {SCOPE_OPTION_TEXT[value]}
            </label>
          ))}
        </fieldset>{' '}
        <ClassLabel kind="historical" label={CLASS_LABELS.hypothetical} />
        {marker}
        {errors.commodityScope !== undefined && (
          <p id={scopeErrorId} className="control-error">
            {errors.commodityScope}
          </p>
        )}
      </div>

      <button type="button" onClick={onReset}>
        Reset scenario
      </button>
    </section>
  );
}

/**
 * Scenario_Input_Validation-backed controls. Dispatches only through ScenarioProvider (the URL sync
 * hook in AppShell is the single URL writer). Error text goes to the shell's single live region
 * through the announcer context (Req 6.8); an explicit `onAnnounce` overrides the context.
 */
export function ScenarioControls({ onAnnounce }: { onAnnounce?: (message: string) => void }) {
  const { scenario, drafts, errors, setMagnitude, setDuration, setScope, reset } = useScenario();
  const { announce: contextAnnounce, clear: contextClear } = useAnnounce();
  const { mode } = useMode();
  // Starts at the mount-time errors object so nothing is announced on initial mount (also under StrictMode).
  const previousErrors = useRef(errors);
  // seq of this control's own latest announcement in the shared live region (context path only).
  const ownSeq = useRef<number | undefined>(undefined);
  useEffect(() => {
    const plan = planErrorAnnouncement(previousErrors.current, errors);
    previousErrors.current = errors;
    if (plan.kind === 'announce') {
      ownSeq.current = onAnnounce ? undefined : contextAnnounce(plan.text);
      onAnnounce?.(plan.text);
    } else if (plan.kind === 'clear') {
      if (onAnnounce) onAnnounce('');
      else if (ownSeq.current !== undefined) contextClear(ownSeq.current);
      ownSeq.current = undefined;
    }
  }, [errors, onAnnounce, contextAnnounce, contextClear]);

  return (
    <ScenarioControlsView
      scenario={scenario}
      drafts={drafts}
      errors={errors}
      onMagnitude={setMagnitude}
      onDuration={setDuration}
      onScope={setScope}
      onReset={reset}
      demoMarker={mode === 'demo'}
    />
  );
}
