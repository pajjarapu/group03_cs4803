import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import type { Achievement } from '@/lib/achievements';
import { Brand, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { PrimaryButton } from './button';

type AchievementDetailModalProps = {
  achievement: Achievement | null;
  onClose: () => void;
};

export function AchievementDetailModal({ achievement, onClose }: AchievementDetailModalProps) {
  const { colors } = useTheme();

  if (!achievement) return null;

  const { unlocked, progress } = achievement;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: colors.scrim }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close achievement details"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />

        <View
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close achievement details"
            onPress={onClose}
            style={[styles.close, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            <Ionicons name="close" size={22} color={colors.sub} />
          </Pressable>

          <View
            style={[
              styles.icon,
              {
                backgroundColor: unlocked ? Brand.yolk : colors.surfaceAlt,
                borderColor: unlocked ? Brand.ink : colors.line,
              },
            ]}>
            <Ionicons
              name={unlocked ? achievement.icon : 'lock-closed'}
              size={34}
              color={unlocked ? Brand.ink : colors.sub}
            />
          </View>

          <AppText variant="eyebrow" color={unlocked ? colors.primary : colors.sub}>
            {unlocked ? 'Unlocked' : 'Locked'}
          </AppText>
          <AppText accessibilityRole="header" variant="title" align="center">
            {achievement.name}
          </AppText>

          <View style={styles.copy}>
            <AppText variant="eyebrow" color={colors.sub}>
              {unlocked ? 'How you earned it' : 'How to earn it'}
            </AppText>
            <AppText color={colors.sub} align="center">{achievement.description}</AppText>
          </View>

          {!unlocked && progress && (
            <View style={[styles.progress, { backgroundColor: colors.surfaceAlt }]}>
              <AppText variant="label" color={colors.sub}>Progress</AppText>
              <AppText variant="cardTitle">{progress}</AppText>
            </View>
          )}

          <PrimaryButton label="Close" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.sheet,
    borderWidth: 1,
    padding: 24,
    paddingTop: 30,
    alignItems: 'center',
    gap: 12,
  },
  close: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: 6, alignItems: 'center' },
  progress: {
    alignSelf: 'stretch',
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});
