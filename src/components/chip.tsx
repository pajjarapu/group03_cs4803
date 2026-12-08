import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Show a close icon on selected chips to signal that tapping clears them. */
  dismissible?: boolean;
};

export function Chip({ label, selected = false, onPress, dismissible = false }: ChipProps) {
  const { colors } = useTheme();
  const showClose = selected && dismissible;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={showClose ? `${label}, selected. Tap to clear filter` : label}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.surfaceAlt : colors.surface,
          borderColor: selected ? colors.primary : colors.line,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      {selected && (
        <Ionicons
          name={showClose ? 'close' : 'checkmark'}
          size={15}
          color={colors.primary}
        />
      )}
      <AppText
        style={{
          fontFamily: selected ? Fonts.semibold : Fonts.medium,
          fontSize: 13,
          color: selected ? colors.primary : colors.fg,
        }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
