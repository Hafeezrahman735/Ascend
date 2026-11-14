/**
 * Version comparison for the "Update required" check (GET /app/requirements).
 * Pure, so it is unit-tested.
 */

/** "2.1.0" → [2, 1, 0]; null for anything that is not x.y.z. */
export function parseVersion(version: string | null | undefined): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version?.trim() ?? '');
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Negative when a is older than b, 0 when equal, positive when newer. */
export function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Whether this build is older than the server's minimum. Anything unreadable,
 * on either side, means no: the check fails open, so a bad value or an older
 * server never locks people out of the app.
 */
export function isUpdateRequired(current: string | null | undefined, minimum: string | null | undefined): boolean {
  const have = parseVersion(current);
  const need = parseVersion(minimum);
  if (!have || !need) return false;
  return compareVersions(have, need) < 0;
}
