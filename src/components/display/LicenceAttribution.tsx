/** Licence and attribution of a displayed Source_Record (Req 4.9). Both are required, non-empty fields in the schema. */
export function LicenceAttribution({ licence, attribution }: { licence: string; attribution: string }) {
  return (
    <span className="licence-attribution">
      <span className="licence">{licence}</span>. <span className="attribution">{attribution}</span>
    </span>
  );
}
