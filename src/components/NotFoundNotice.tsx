/** Not-found notice (Req 1.7). Names the requested path. */
export function NotFoundNotice({ path }: { path: string }) {
  return (
    <div className="notice notice-not-found">
      <p>
        The requested path <code>{path}</code> was not found. Showing the Overview.
      </p>
    </div>
  );
}
