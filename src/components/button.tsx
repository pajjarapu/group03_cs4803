import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function PrimaryButton({ label, onPress, disabled, icon, style, testID }: ButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.primary,
        {
          backgroundColor: colors.primary,
          borderBottomColor: colors.primaryEdge,
          borderBottomWidth: pressed ? 1 : 4,
          opacity: disabled ? 0.4 : pressed ? 0.82 : 1,
        },
        style,
      ]}>
      {icon}
      <AppText
        style={{ fontFamily: Fonts.semibold, fontSize: 16, color: colors.onPrimary }}
        variant="body">
        {label}
      </AppText>
    </Pressable>
  );
}

export function OutlineButton({ label, onPress, disabled, style }: ButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.outline,
        {
          borderColor: colors.line,
          backgroundColor: colors.surface,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <AppText
        variant="body"
        style={{ fontFamily: Fonts.semibold, fontSize: 15, color: colors.fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function PillButton({ label, onPress, style }: ButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
        style,
      ]}>
      <AppText
        variant="badge"
        style={{ fontFamily: Fonts.semibold, fontSize: 13, color: colors.onPrimary }}>
        {label}
      </AppText>
    </Pressable>
  );
}

type TextLinkProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function TextLink({ label, onPress, disabled, color, muted, style }: TextLinkProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }, style]}>
      <AppText
        variant="label"
        style={{
          fontFamily: Fonts.semibold,
          color: color ?? (muted ? colors.sub : colors.primary),
        }}>
        {label}
      </AppText>
    </Pressable>
  );
}

type BackButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** A 44px round back arrow. Use it in place of "Back to …" text links. */
export function BackButton({ onPress, accessibilityLabel = 'Back', style }: BackButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.back,
        { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.7 : 1 },
        style,
      ]}>
      <Ionicons name="chevron-back" size={22} color={colors.fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    height: 52,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  outline: {
    height: 48,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  pill: {
    minHeight: 40,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
