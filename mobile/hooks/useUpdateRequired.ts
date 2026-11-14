import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { api } from '../services/api';
import { isUpdateRequired } from '../lib/appVersion';
import { useAppForeground } from './useAppState';

interface AppRequirements {
  minVersion: string | null;
  iosStoreUrl: string | null;
  androidStoreUrl: string | null;
}

export interface UpdateRequired {
  /** This build's version, as shown on the screen. */
  currentVersion: string;
  minVersion: string;
  /** The store page for this platform, if the server gave one. */
  storeUrl: string | null;
}

/**
 * The app version is the build's own: runtimeVersion follows appVersion
 * (app.json), so an over-the-air update can only ever reach a build with the
 * same version, and this value always names the installed binary.
 */
const CURRENT_VERSION = Constants.expoConfig?.version ?? null;

/**
 * One check. Undefined when it could not be made (offline, an older server
 * without the route), which leaves the last answer in place.
 */
async function fetchUpdateRequired(): Promise<UpdateRequired | null | undefined> {
  const res = await api.get<AppRequirements>('/app/requirements');
  if (!res.success || !res.data) {
    if (res.errorKind === 'server' || res.errorKind === 'invalid-response') console.warn('[app] requirements check failed:', res.error);
    return undefined;
  }
  const { minVersion, iosStoreUrl, androidStoreUrl } = res.data;
  if (!minVersion || !isUpdateRequired(CURRENT_VERSION, minVersion)) return null;
  return {
    currentVersion: CURRENT_VERSION ?? 'unknown',
    minVersion,
    storeUrl: Platform.OS === 'ios' ? iosStoreUrl : androidStoreUrl,
  };
}

/**
 * Asks the server for the oldest app version it still supports, at launch and
 * each time the app comes back to the foreground. Null means carry on: the
 * build is new enough, or the check could not be made, since failing closed
 * would lock people out.
 */
export function useUpdateRequired(): UpdateRequired | null {
  const [required, setRequired] = useState<UpdateRequired | null>(null);

  const check = useCallback(() => {
    fetchUpdateRequired().then((answer) => {
      if (answer !== undefined) setRequired(answer);
    });
  }, []);

  useEffect(check, [check]);
  useAppForeground(check);

  return required;
}
