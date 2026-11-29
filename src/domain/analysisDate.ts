/** Analysis_Date (glossary): the date the user views the analysis, YYYY-MM-DD, in the user's local time. */
export function formatAnalysisDate(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
