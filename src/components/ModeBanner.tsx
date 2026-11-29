import { DEMO_BANNER_RETURN_LABEL, DEMO_BANNER_TEXT } from '../config/constants';

/** Accessible name of the banner region (the spec defines no text for it). */
export const DEMO_BANNER_REGION_LABEL = 'Demo mode banner';

/**
 * Demo_Banner (Req 22.4, 22.5). Rendered by the Header, inside <header>, in demo mode only. It is
 * a region (not a second banner landmark), sticky, non-dismissible, and marked by text and a dashed
 * border in addition to colour. `onReturn` switches to Historical mode and moves focus to the toggle.
 */
export function ModeBanner({ onReturn }: { onReturn: () => void }) {
  return (
    <div role="region" aria-label={DEMO_BANNER_REGION_LABEL} className="mode-banner">
      <p>{DEMO_BANNER_TEXT}</p>
      <button type="button" onClick={onReturn}>
        {DEMO_BANNER_RETURN_LABEL}
      </button>
    </div>
  );
}
