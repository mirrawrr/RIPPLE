import type { Ref } from 'react';
import { useMode } from '../state/ModeProvider';
import { ReferenceStatement } from './display/ReferenceStatement';
import { ModeBanner } from './ModeBanner';
import { ModeToggle } from './ModeToggle';

/**
 * Application header (Req 12.7, 12.10, 22.4, 22.5, 22.8). The app name is not a heading: each View
 * owns the only h1. In demo mode the Demo_Reference_Statement replaces the Reference_Statement and
 * the ModeBanner appears inside this same <header> (landmarks stay one each).
 */
export function Header({
  analysisDate,
  onToggleMode,
  onReturnToHistorical,
  toggleRef,
}: {
  analysisDate: string;
  onToggleMode: () => void;
  onReturnToHistorical: () => void;
  toggleRef?: Ref<HTMLButtonElement>;
}) {
  const { mode } = useMode();
  return (
    <header className={mode === 'demo' ? 'header-demo' : undefined}>
      <p className="app-name">RIPPLE</p>
      <p>
        Analysis date: <time dateTime={analysisDate}>{analysisDate}</time>
      </p>
      <ReferenceStatement mode={mode} />
      <ModeToggle mode={mode} onToggle={onToggleMode} ref={toggleRef} />
      {mode === 'demo' && <ModeBanner onReturn={onReturnToHistorical} />}
    </header>
  );
}
