import { SOURCE_UNAVAILABLE_TEXT } from '../../config/constants';

/** Shown in place of a value whose Source_Record is missing (Req 4.10). */
export function SourceUnavailable() {
  return <span className="source-unavailable">{SOURCE_UNAVAILABLE_TEXT}</span>;
}
