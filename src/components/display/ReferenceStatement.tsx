import { DEMO_REFERENCE_STATEMENT, REFERENCE_STATEMENT, type AppMode } from '../../config/constants';

/** Reference_Statement (Req 12.10) or Demo_Reference_Statement (Req 22.8). Mode is required. */
export function ReferenceStatement({ mode }: { mode: AppMode }) {
  return <p>{mode === 'demo' ? DEMO_REFERENCE_STATEMENT : REFERENCE_STATEMENT}</p>;
}
