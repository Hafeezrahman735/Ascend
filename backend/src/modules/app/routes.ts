import { Router } from 'express';

/**
 * What the installed app needs before it may run: the oldest app version this
 * server still works with, and where to get a newer one.
 *
 * Public on purpose: a build too old for the server must be told so even when
 * it cannot sign in. Everything comes from environment variables (set per
 * Railway environment), read on each request, so raising the minimum is a
 * variable change with no deploy:
 *
 *   MIN_APP_VERSION   e.g. "2.1.0"; unset or malformed means no minimum
 *   APP_STORE_URL     the App Store page, opened by "Update"
 *   PLAY_STORE_URL    the Play Store page
 *
 * A malformed minimum is ignored rather than enforced: blocking every user on
 * a typo would be worse than blocking none.
 */
export const appRouter = Router();

const VERSION = /^\d+\.\d+\.\d+$/;

export interface AppRequirements {
  minVersion: string | null;
  iosStoreUrl: string | null;
  androidStoreUrl: string | null;
}

function httpsUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

export function readAppRequirements(env: NodeJS.ProcessEnv = process.env): AppRequirements {
  const raw = env.MIN_APP_VERSION?.trim();
  if (raw && !VERSION.test(raw)) console.warn(`[app] MIN_APP_VERSION "${raw}" is not x.y.z; no minimum is enforced`);
  return {
    minVersion: raw && VERSION.test(raw) ? raw : null,
    iosStoreUrl: httpsUrl(env.APP_STORE_URL?.trim()),
    androidStoreUrl: httpsUrl(env.PLAY_STORE_URL?.trim()),
  };
}

appRouter.get('/app/requirements', (_req, res) => {
  // Never cached: a raised minimum has to reach the app on its next check.
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: readAppRequirements() });
});
