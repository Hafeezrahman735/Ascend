import { View, Text, Linking } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useIsDark } from '../hooks/useTheme';
import AppPressable from './AppPressable';
import type { UpdateRequired } from '../hooks/useUpdateRequired';
import { BRAND } from '../constants/brand';

/**
 * Shown instead of the whole app when this build is older than the server
 * supports (GET /app/requirements). It blocks on purpose: an old build talking
 * to a newer server can lose or garble work. Nothing is lost by updating, so
 * the copy says that.
 */
export default function UpdateRequiredScreen({ required }: { required: UpdateRequired }) {
  const Colors = useTheme();
  const isDark = useIsDark();
  const storeName = required.storeUrl?.includes('apple.com') ? 'the App Store' : 'the store';

  const openStore = () => {
    if (!required.storeUrl) return;
    Linking.openURL(required.storeUrl).catch((err) => console.warn('[app] could not open the store:', err));
  };

  return (
    <View
      accessibilityViewIsModal
      style={{ flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.primaryDim, alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
        <Ionicons name="arrow-up-circle-outline" size={34} color={Colors.primarySoft} />
      </View>
      <Text accessibilityRole="header" style={{ color: Colors.textBright, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>
        Update required
      </Text>
      <Text style={{ color: Colors.subtext, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 10 }}>
        This version of {BRAND.name} no longer works with our servers. Update to keep going. Your tasks, sessions and streaks are saved.
      </Text>
      {required.storeUrl ? (
        <AppPressable
          onPress={openStore}
          accessibilityRole="button"
          accessibilityLabel={`Update ${BRAND.name} in ${storeName}`}
          style={{ marginTop: 28, minHeight: 48, justifyContent: 'center', paddingHorizontal: 32, borderRadius: 12, backgroundColor: Colors.primary }}
        >
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Update</Text>
        </AppPressable>
      ) : (
        <Text style={{ color: Colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center', marginTop: 24 }}>
          Update {BRAND.name} from your app store.
        </Text>
      )}
      <Text style={{ color: Colors.subtext, fontSize: 12, marginTop: 24 }}>
        This version {required.currentVersion} · needs {required.minVersion} or later
      </Text>
    </View>
  );
}
