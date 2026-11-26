import AsyncStorage from '@react-native-async-storage/async-storage';
import { NO_FLAGS, type OnboardingFlags } from '../lib/onboarding';

/**
 * The once-only post-session prompts' flags (lib/onboarding.ts), kept on the
 * phone per user under `onboarding:<userId>`. A failed read counts as "not
 * shown yet": the worst case is a prompt shown twice, never a crash.
 */
const key = (userId: string) => `onboarding:${userId}`;

export async function loadOnboardingFlags(userId: string): Promise<OnboardingFlags> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    return raw ? { ...NO_FLAGS, ...JSON.parse(raw) } : { ...NO_FLAGS };
  } catch (err) {
    console.warn('[onboarding] flags read failed:', err);
    return { ...NO_FLAGS };
  }
}

export async function markOnboardingFlag(userId: string, flag: keyof OnboardingFlags): Promise<void> {
  try {
    const flags = await loadOnboardingFlags(userId);
    await AsyncStorage.setItem(key(userId), JSON.stringify({ ...flags, [flag]: true }));
  } catch (err) {
    console.warn('[onboarding] flags write failed:', err);
  }
}
