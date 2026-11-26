import { View } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { ONBOARDING_SCREENS } from '../../lib/authRoute';

/** The sign-up's step marker: the current step lit, as "Step 3 of 4". */
export function ProgressDots({ step }: { step: number }) {
  const Colors = useTheme();
  const total = ONBOARDING_SCREENS.length;
  return (
    <View
      accessible
      accessibilityLabel={`Step ${step} of ${total}`}
      style={{ flexDirection: 'row', gap: 8, marginBottom: 44 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{ width: 28, height: 4, borderRadius: 2, backgroundColor: i + 1 === step ? Colors.primary : Colors.inactive }}
        />
      ))}
    </View>
  );
}
