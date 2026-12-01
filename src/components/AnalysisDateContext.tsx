import { createContext, useContext, useState } from 'react';
import { formatAnalysisDate } from '../domain/analysisDate';

/** The shell's Analysis_Date (YYYY-MM-DD), provided once by AppShell so Views do not recompute it. */
const AnalysisDateContext = createContext<string | null>(null);

export const AnalysisDateProvider = AnalysisDateContext.Provider;

/** The shell's Analysis_Date. Outside an AnalysisDateProvider (isolated tests) it is computed once per mount. */
export function useAnalysisDate(): string {
  const provided = useContext(AnalysisDateContext);
  const [fallback] = useState(() => formatAnalysisDate(new Date()));
  return provided ?? fallback;
}
