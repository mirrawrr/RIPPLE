/**
 * URL correction notice (Req 1.6 context, 6.10): names each corrected parameter and its default.
 * Announcement happens through the shell's single LiveRegion, not here.
 */
export function correctionNoticeText(corrections: readonly string[]): string {
  return `Corrected URL parameters: ${corrections.join('; ')}`;
}

export function CorrectionNotice({ corrections, onDismiss }: { corrections: readonly string[]; onDismiss: () => void }) {
  if (corrections.length === 0) return null;
  return (
    <div className="notice notice-corrections">
      <p>{correctionNoticeText(corrections)}</p>
      <button type="button" onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
