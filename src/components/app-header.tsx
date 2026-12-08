import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Wordmark } from './brand';

type AppHeaderProps = {
  title?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  wordmark?: boolean;
  maxWidth: number;
};

/** One fixed header for every screen. Leading and trailing slots never move the title. */
export function AppHeader({
  title,
  onBack,
  backLabel = 'Back',
  right,
  wordmark = false,
  maxWidth,
}: AppHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.bg,
          borderBottomColor: colors.line,
          paddingTop: insets.top,
        },
      ]}>
      <View style={[styles.inner, { maxWidth }]}>
        <View style={styles.side}>
          {onBack && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              hitSlop={4}
              onPress={onBack}
              style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="chevron-back" size={24} color={colors.fg} />
            </Pressable>
          )}
        </View>

        <View style={styles.center}>
          {wordmark ? (
            <Wordmark compact />
          ) : title ? (
            <AppText
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.title, { color: colors.fg }]}>
              {title}
            </AppText>
          ) : null}
        </View>

        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
    </View>
  );
}

export function HeaderIconButton({
  icon,
  label,
  onPress,
  badge = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  badge?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={24} color={colors.fg} />
      {badge && (
        <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.bg }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1 },
  inner: {
    width: '100%',
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  side: { width: 56, height: 56, alignItems: 'flex-start', justifyContent: 'center' },
  sideRight: { alignItems: 'flex-end' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
});
