import { forwardRef } from 'react';
import { MODE_TOGGLE_LABELS, type AppMode } from '../config/constants';

/** Visible label of the Mode_Toggle for the current mode (Req 22.4). */
export function modeToggleLabel(mode: AppMode): string {
  return mode === 'demo' ? MODE_TOGGLE_LABELS.toHistorical : MODE_TOGGLE_LABELS.toDemo;
}

/**
 * Header mode switch (Req 22.3, 22.4): a real button whose visible text is its accessible name.
 * Native button semantics give Enter and Space activation. The announcement and the mode change
 * are the caller's job (AppShell).
 */
export const ModeToggle = forwardRef<HTMLButtonElement, { mode: AppMode; onToggle: () => void }>(
  function ModeToggle({ mode, onToggle }, ref) {
    return (
      <button type="button" ref={ref} onClick={onToggle}>
        {modeToggleLabel(mode)}
      </button>
    );
  },
);
