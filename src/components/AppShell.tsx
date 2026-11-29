import { useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { formatAnalysisDate } from '../domain/analysisDate';
import { useScenarioUrlSync } from '../state/useScenarioUrlSync';
import { viewById } from '../views/viewConfig';
import { CorrectionNotice, correctionNoticeText } from './CorrectionNotice';
import { Footer } from './Footer';
import { Header } from './Header';
import { LiveRegion } from './LiveRegion';
import { MAIN_ID, SkipLink } from './SkipLink';
import { NavigationBar, useCurrentViewId } from './NavigationBar';

/**
 * Shared chrome, mounted once by the layout route (Req 1, 14.5, 14.6, 14.8; design: AppShell).
 * Must render inside the router, DatasetProvider and ScenarioProvider. It is the only caller of
 * useScenarioUrlSync.
 */
export function AppShell() {
  const { corrections, dismiss } = useScenarioUrlSync();
  const viewId = useCurrentViewId();
  const [analysisDate] = useState(() => formatAnalysisDate(new Date()));
  const [announcement, setAnnouncement] = useState('');

  // Announce the View name on View change (not on first load).
  const previousView = useRef(viewId);
  useEffect(() => {
    if (viewId !== null && viewId !== previousView.current) setAnnouncement(viewById(viewId).label);
    previousView.current = viewId;
  }, [viewId]);

  // Announce URL corrections through the same single live region (Req 6.10).
  useEffect(() => {
    if (corrections.length > 0) setAnnouncement(correctionNoticeText(corrections));
  }, [corrections]);

  return (
    <>
      <SkipLink />
      <Header analysisDate={analysisDate} />
      <NavigationBar />
      <main id={MAIN_ID} tabIndex={-1}>
        <CorrectionNotice corrections={corrections} onDismiss={dismiss} />
        <Outlet />
      </main>
      <Footer />
      <LiveRegion message={announcement} />
    </>
  );
}
