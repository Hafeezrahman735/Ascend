/**
 * The product's name and words, in one place.
 *
 * Use BRAND where the string IS the brand: the wordmark, the tagline, the
 * update screen, the feedback mail. Ordinary sentences that happen to mention
 * the app can say "Azen" directly; routing every sentence through here makes
 * copy harder to read for no gain.
 *
 * Only display text lives here. Identifiers that still say "ascend" (slug,
 * scheme, bundle ID, notification and channel IDs, the 'AscendTimer' Live
 * Activity) stay as they are: changing them breaks installs, settings and
 * links that already exist.
 */
export const BRAND = {
  name: 'Azen',
  tagline: 'Take ownership of your time.',
  description: 'A daily planner and focus timer that shows where your time actually goes.',
} as const;
