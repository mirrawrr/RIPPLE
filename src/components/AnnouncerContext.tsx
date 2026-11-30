import { createContext, useContext } from 'react';

/**
 * What descendants use to talk to the shell's single polite live region (Req 14.8).
 * `announce` returns a sequence number identifying that announcement; `clear(seq)` empties the
 * region only if that announcement is still the one showing, so it never wipes a later,
 * unrelated announcement (View change, URL correction, mode change).
 */
export interface Announcer {
  announce: (message: string) => number;
  clear: (seq: number) => void;
}

/** Live-region content. `seq` changes on every announcement, even one with identical text. */
export interface AnnouncementState {
  text: string;
  seq: number;
}

export const INITIAL_ANNOUNCEMENT: AnnouncementState = { text: '', seq: 0 };

/** A new announcement: always a new seq so identical consecutive text is re-announced. */
export function announceNext(state: AnnouncementState, text: string): AnnouncementState {
  return { text, seq: state.seq + 1 };
}

/** Clears the region only when `seq` is still the current announcement; otherwise returns `state`. */
export function clearOwn(state: AnnouncementState, seq: number): AnnouncementState {
  return state.seq === seq && state.text !== '' ? { text: '', seq: state.seq + 1 } : state;
}

const noopAnnouncer: Announcer = { announce: () => 0, clear: () => {} };

const AnnouncerContext = createContext<Announcer>(noopAnnouncer);

/** AppShell provides its live-region sink here; descendants announce through useAnnounce(). */
export const AnnouncerProvider = AnnouncerContext.Provider;

/** The live-region sink. Outside an AnnouncerProvider it is a safe no-op. */
export function useAnnounce(): Announcer {
  return useContext(AnnouncerContext);
}
