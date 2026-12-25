/**
 * The product's name as people see it in email subjects and bodies.
 *
 * Display text only. Identifiers that still say "ascend" stay as they are: the
 * deep-link scheme default (APP_DEEP_LINK_SCHEME), the /health service name,
 * database names and the demo/seed email domains, which the beta report and
 * demo teardown match on.
 */
export const BRAND = {
  name: 'Azen',
  tagline: 'Take ownership of your time.',
} as const;

/** `[Azen] …`, the prefix on internal alert subjects. */
export const subjectTag = `[${BRAND.name}]`;
