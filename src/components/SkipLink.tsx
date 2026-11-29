export const MAIN_ID = 'main-content';

/** "Skip to main content" (Req 14.6). First focusable element; activation moves focus to <main>. */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_ID}`}
      className="skip-link"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(MAIN_ID)?.focus();
      }}
    >
      Skip to main content
    </a>
  );
}
