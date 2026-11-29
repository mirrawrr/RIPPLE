import { REFERENCE_STATEMENT } from '../config/constants';

/** Application header (Req 12.7, 12.10). The app name is not a heading: each View owns the only h1. */
export function Header({ analysisDate }: { analysisDate: string }) {
  return (
    <header>
      <p className="app-name">RIPPLE</p>
      <p>
        Analysis date: <time dateTime={analysisDate}>{analysisDate}</time>
      </p>
      <p>{REFERENCE_STATEMENT}</p>
    </header>
  );
}
