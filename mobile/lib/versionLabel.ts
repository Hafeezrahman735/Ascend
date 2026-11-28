/**
 * The Settings "Version" line, which also says when the phone is running a
 * quick fix sent over the air (eas update) rather than the code the build
 * shipped with: "2.1.0 (10) · update of 28 Nov". That is how a fix can be
 * confirmed on a tester's phone. Pure, so vitest reaches it.
 */
export function versionLabel(input: {
  version: string;
  buildNumber: string | number | null;
  /** The running update, or null when it is the code the build shipped with. */
  update: { createdAt: Date | null } | null;
}): string {
  const base = input.buildNumber ? `${input.version} (${input.buildNumber})` : input.version;
  if (!input.update) return base;
  const when = input.update.createdAt
    ? input.update.createdAt.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    : 'unknown date';
  return `${base} · update of ${when}`;
}
