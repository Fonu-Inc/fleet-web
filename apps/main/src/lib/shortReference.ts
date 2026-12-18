/** "LIC-22f06d51-…" → "LIC-22F06D51": each UUID inside a reference cut to its first block. */
export function shortReference(reference: string) {
  return reference.replace(
    /([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
    (_, head: string) => head.toUpperCase(),
  );
}
