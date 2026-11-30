const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

/**
 * The one polite live region of the shell (Req 14.8; design: Accessibility). The optional `nonce`
 * keys the inner text node: a new nonce replaces that node inside the persistent region, so
 * identical consecutive text is announced again. Without a nonce behaviour is unchanged.
 */
export function LiveRegion({ message, nonce }: { message: string; nonce?: number }) {
  return (
    <div aria-live="polite" aria-atomic="true" style={VISUALLY_HIDDEN}>
      <span key={nonce} data-seq={nonce}>
        {message}
      </span>
    </div>
  );
}
