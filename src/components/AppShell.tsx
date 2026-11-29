import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { MODE_ANNOUNCEMENTS } from '../config/constants';
import { formatAnalysisDate } from '../domain/analysisDate';
import { titleForMode } from '../domain/documentTitle';
import { useMode } from '../state/ModeProvider';
import { useScenarioUrlSync } from '../state/useScenarioUrlSync';
import { viewById } from '../views/viewConfig';
import { CorrectionNotice, correctionNoticeText } from './CorrectionNotice';
import { DemoStatus } from './DemoStatus';
import { Footer } from './Footer';
import { Header } from './Header';
import { LiveRegion } from './LiveRegion';
import { MAIN_ID, SkipLink } from './SkipLink';
import { NavigationBar, useCurrentViewId } from './NavigationBar';

/**
 * Shared chrome, mounted once by the layout route (Req 1, 14.5, 14.6, 14.8, 22; design: AppShell).
 * Must render inside the router, ModeProvider, DatasetProvider and ScenarioProvider. It is the only
 * caller of useScenarioUrlSync.
 */
export function AppShell() {
  const { corrections, dismiss } = useScenarioUrlSync();
  const { mode, setMode } = useMode();
  const viewId = useCurrentViewId();
  const [analysisDate] = useState(() => formatAnalysisDate(new Date()));
  const [announcement, setAnnouncement] = useState('');
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Announce the View name on View change (not on first load).
  const previousView = useRef(viewId);
  useEffect(() => {
    if (viewId !== null && viewId !== previousView.current) setAnnouncement(viewById(viewId).label);
    previousView.current = viewId;
  }, [viewId]);

  // Announce URL corrections (scenario and mode) through the same single live region (Req 6.10, 22.13).
  useEffect(() => {
    if (corrections.length > 0) setAnnouncement(correctionNoticeText(corrections));
  }, [corrections]);

  // Demo_Document_Title_Prefix on the document title in demo mode only (Req 22.7).
  useEffect(() => {
    const next = titleForMode(document.title, mode);
    if (next !== document.title) document.title = next;
  }, [mode]);

  /** Mode change: the URL write (replace) is the sync hook's job. */
  const changeMode = useCallback(
    (next: typeof mode) => {
      setMode(next);
      setAnnouncement(MODE_ANNOUNCEMENTS[next]);
    },
    [setMode],
  );
  const onToggleMode = useCallback(() => changeMode(mode === 'demo' ? 'historical' : 'demo'), [changeMode, mode]);
  const onReturnToHistorical = useCallback(() => {
    changeMode('historical');
    toggleRef.current?.focus(); // the banner (and its button) unmounts, so focus moves explicitly
  }, [changeMode]);

  return (
    <>
      <SkipLink />
      <Header
        analysisDate={analysisDate}
        onToggleMode={onToggleMode}
        onReturnToHistorical={onReturnToHistorical}
        toggleRef={toggleRef}
      />
      <NavigationBar />
      <main id={MAIN_ID} tabIndex={-1}>
        <CorrectionNotice corrections={corrections} onDismiss={dismiss} />
        <DemoStatus />
        <Outlet />
      </main>
      <Footer />
      <LiveRegion message={announcement} />
    </>
  );
}
