import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { returnFocus } from './focusReturn';
import type { EvidenceItem } from './evidenceTypes';

/**
 * Evidence_Panel state shared by the shell (which mounts the single panel) and the Views (which
 * render the open control and, from Task 10.3, set the focused item). Req 10.1, 10.2, 10.9.
 */
export interface EvidenceContextValue {
  isOpen: boolean;
  /** The item the panel shows, or null for the general content (Req 10.7). */
  focusedItem: EvidenceItem | null;
  /** The element that opened the panel; focus returns to it on close while it is still connected. */
  openerRef: MutableRefObject<HTMLElement | null>;
  /** Opens the panel. `opener` defaults to the currently focused element. */
  open: (opener?: HTMLElement | null) => void;
  /** Closes the panel and returns focus to the opener, or to the View's h1 when the opener is gone (Req 10.9). */
  close: () => void;
  setFocusedItem: (item: EvidenceItem | null) => void;
}

const noopRef: MutableRefObject<HTMLElement | null> = { current: null };

/** Outside an EvidenceProvider (isolated component tests) the panel is closed and every action is a no-op. */
const INERT: EvidenceContextValue = {
  isOpen: false,
  focusedItem: null,
  openerRef: noopRef,
  open: () => {},
  close: () => {},
  setFocusedItem: () => {},
};

const EvidenceContext = createContext<EvidenceContextValue>(INERT);

/** An item stays in focus only for the View it was set in. */
export function visibleFocusedItem(
  focused: { item: EvidenceItem | null; key: string | null },
  resetKey: string | null,
): EvidenceItem | null {
  return focused.key === resetKey ? focused.item : null;
}

/**
 * `resetKey` identifies the current View. When it changes the focused item is dropped (an item of
 * the previous View must not stay in the panel), and the open state is kept.
 */
export function EvidenceProvider({
  children,
  resetKey = null,
  initialOpen = false,
}: {
  children: ReactNode;
  resetKey?: string | null;
  /** Test seam: start open, so static markup can show the open state. Production starts closed (Req 10.1). */
  initialOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [focused, setFocused] = useState<{ item: EvidenceItem | null; key: string | null }>({ item: null, key: null });
  const openerRef = useRef<HTMLElement | null>(null);
  const keyRef = useRef<string | null>(resetKey);
  keyRef.current = resetKey;

  const open = useCallback((opener?: HTMLElement | null) => {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    openerRef.current = opener ?? (active instanceof HTMLElement ? active : null);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    // Focus moves in the same event, before the panel hides, so it is never lost to <body>.
    returnFocus(openerRef.current);
  }, []);

  const setFocusedItem = useCallback((item: EvidenceItem | null) => {
    setFocused({ item, key: keyRef.current });
  }, []);

  const focusedItem = visibleFocusedItem(focused, resetKey);
  const value = useMemo<EvidenceContextValue>(
    () => ({ isOpen, focusedItem, openerRef, open, close, setFocusedItem }),
    [isOpen, focusedItem, open, close, setFocusedItem],
  );
  return <EvidenceContext.Provider value={value}>{children}</EvidenceContext.Provider>;
}

export function useEvidence(): EvidenceContextValue {
  return useContext(EvidenceContext);
}
