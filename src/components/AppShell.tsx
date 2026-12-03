import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { MODE_ANNOUNCEMENTS } from '../config/constants';
import { formatAnalysisDate } from '../domain/analysisDate';
import { titleForMode } from '../domain/documentTitle';
import { useMode } from '../state/ModeProvider';
import { useScenarioUrlSync } from '../state/useScenarioUrlSync';
import { AnalysisDateProvider } from './AnalysisDateContext';
import {
  AnnouncerProvider,
  INITIAL_ANNOUNCEMENT,
  announceNext,
  clearOwn,
  type Announcer,
  type AnnouncementState,
} from './AnnouncerContext';
import { CorrectionNotice, correctionNoticeText } from './CorrectionNotice';
import { DemoStatus } from './DemoStatus';
import { EvidencePanel, EvidenceProvider } from './evidence';
import { Footer } from './Footer';
import { Header } from './Header';
import { LiveRegion } from './LiveRegion';
import { MAIN_ID, SkipLink } from './SkipLink';
import { NavigationBar, useCurrentPageTitle, useCurrentViewId } from './NavigationBar';

/**
 * Shared chrome, mounted once by the layout route (Req 1, 14.5, 14.6, 14.8, 22; design: AppShell).
 * Must render inside the router, ModeProvider, DatasetProvider and ScenarioProvider. It is the only
 * caller of useScenarioUrlSync.
 */
export function AppShell() {
  const { corrections, dismiss } = useScenarioUrlSync();
  const { mode, setMode } = useMode();
  const viewId = useCurrentViewId();
  const pageTitle = useCurrentPageTitle();
  const [analysisDate] = useState(() => formatAnalysisDate(new Date()));
  const [{ text: announcement, seq: announcementSeq }, setAnnouncementState] =
    useState<AnnouncementState>(INITIAL_ANNOUNCEMENT);
  const announcementRef = useRef<AnnouncementState>(INITIAL_ANNOUNCEMENT);
  const toggleRef = useRef<HTMLButtonElement>(null);
  /** Every announcement (View, correction, mode, control) gets a new seq. Returns that seq. */
  const setAnnouncement = useCallback((message: string): number => {
    announcementRef.current = announceNext(announcementRef.current, message);
    setAnnouncementState(announcementRef.current);
    return announcementRef.current.seq;
  }, []);
  // Stable sink for descendants (e.g. ScenarioControls) into the same single live region.
  const announcer = useMemo<Announcer>(
    () => ({
      announce: setAnnouncement,
      clear: (seq) => {
        const next = clearOwn(announcementRef.current, seq);
        if (next === announcementRef.current) return;
        announcementRef.current = next;
        setAnnouncementState(next);
      },
    }),
    [setAnnouncement],
  );

  // Announce the page name on page change (not on first load). For the four Views it is the View label;
  // a case study under the Overview (Task 23.2) has its own title although its View id is unchanged.
  const previousPage = useRef(pageTitle);
  useEffect(() => {
    if (pageTitle !== null && pageTitle !== previousPage.current) setAnnouncement(pageTitle);
    previousPage.current = pageTitle;
  }, [pageTitle, setAnnouncement]);

  // Announce URL corrections (scenario and mode) through the same single live region (Req 6.10, 22.13).
  useEffect(() => {
    if (corrections.length > 0) setAnnouncement(correctionNoticeText(corrections));
  }, [corrections, setAnnouncement]);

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
    [setMode, setAnnouncement],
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
      <AnalysisDateProvider value={analysisDate}>
        <EvidenceProvider resetKey={viewId === null ? null : `${viewId}|${pageTitle ?? ''}`}>
          {/* <main> and the single Evidence_Panel (a complementary region) are siblings: beside each other from 768 px, stacked below. */}
          <div className="shell-body">
            <main id={MAIN_ID} tabIndex={-1}>
              <CorrectionNotice corrections={corrections} onDismiss={dismiss} />
              <DemoStatus />
              <AnnouncerProvider value={announcer}>
                <Outlet />
              </AnnouncerProvider>
            </main>
            <EvidencePanel />
          </div>
        </EvidenceProvider>
      </AnalysisDateProvider>
      <Footer />
      <LiveRegion message={announcement} nonce={announcementSeq} />
    </>
  );
}
