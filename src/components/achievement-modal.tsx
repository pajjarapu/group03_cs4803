import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ACHIEVEMENTS } from '@/lib/achievements';
import { useAnimatedValue } from '@/lib/use-animated-value';
import { useApp } from '@/store/app-store';
import { Brand, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { BackButton, PrimaryButton } from './button';
import { Confetti } from './confetti';

export function AchievementModal() {
  const { state, dismissCelebration } = useApp();
  const celebration = state.celebration;
  if (state.logSheetRecipeId || !Array.isArray(celebration) || !celebration.length) return null;

  const badges = ACHIEVEMENTS.filter(({ id }) => celebration.includes(id));
  return <Celebration badges={badges} onClose={dismissCelebration} />;
}

function Celebration({ badges, onClose }: {
  badges: (typeof ACHIEVEMENTS)[number][];
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const scale = useAnimatedValue(0.91);
  const opacity = useAnimatedValue(0);
  const single = badges.length === 1 ? badges[0] : null;

  useEffect(() => {
    let mounted = true;
    const setPreference = (enabled: boolean) => {
      if (mounted) setReducedMotion(enabled);
    };
    AccessibilityInfo.isReduceMotionEnabled().then(setPreference, () => setPreference(true));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (reducedMotion !== false) return;
    const entrance = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 16,
        stiffness: 170,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [opacity, reducedMotion, scale]);

  if (reducedMotion === null) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: colors.scrim }]}>
        {!reducedMotion && <Confetti />}
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: colors.surface },
            !reducedMotion && { opacity, transform: [{ scale }] },
          ]}>
          <ScrollView contentContainerStyle={styles.content} bounces={false}>
            <View style={styles.medal}>
              <Ionicons name={single?.icon ?? 'trophy'} size={36} color={Brand.ink} />
            </View>
            {single && <AppText variant="eyebrow" color={colors.accent}>Achievement unlocked</AppText>}
            <AppText accessibilityRole="header" variant="title" align="center">
              {single ? single.name : `${badges.length} achievements unlocked`}
            </AppText>
            {single ? (
              <AppText color={colors.sub} align="center">{single.description}</AppText>
            ) : (
              <View style={styles.badges}>
                {badges.map((badge) => (
                  <View key={badge.id} style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                    <Ionicons name={badge.icon} size={22} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="cardTitle">{badge.name}</AppText>
                      <AppText variant="meta" color={colors.sub}>{badge.description}</AppText>
                    </View>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.actions}>
              <PrimaryButton label="View progress" onPress={() => {
                onClose();
                router.navigate('/progress');
              }} />
              <BackButton accessibilityLabel="Back to Home" onPress={() => {
                onClose();
                router.navigate('/home');
              }} style={styles.homeLink} />
            </View>
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close celebration"
            onPress={onClose}
            style={[styles.close, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Ionicons name="close" size={22} color={colors.sub} />
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, maxHeight: '92%', borderRadius: Radius.sheet, overflow: 'hidden' },
  content: { alignItems: 'center', padding: 22, gap: 12 },
  medal: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: Brand.yolk,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.ink,
  },
  badges: { alignSelf: 'stretch', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: Radius.md },
  actions: { alignSelf: 'stretch', marginTop: 6, gap: 8 },
  homeLink: { alignSelf: 'center', marginTop: 4 },
  close: {
    position: 'absolute', top: 12, right: 12, width: 44, height: 44, borderRadius: 22, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
});
