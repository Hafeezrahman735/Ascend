/**
 * Runs on EAS before a build installs anything (the eas-build-pre-install hook
 * in package.json). A production build with the debug switch on would show
 * testers and App Store users the Debug section in Settings, so it is stopped.
 */
const profile = process.env.EAS_BUILD_PROFILE;
if (profile === 'production' && process.env.EXPO_PUBLIC_SHOW_DEBUG) {
  console.error('EXPO_PUBLIC_SHOW_DEBUG is set for a production build. Remove it from the EAS production environment.');
  process.exit(1);
}
console.log(`Build environment check passed (${profile ?? 'no profile'}).`);
