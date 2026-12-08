import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';

import { ACHIEVEMENTS } from '@/lib/achievements';
import { useAnimatedValue } from '@/lib/use-animated-value';
import { useApp } from '@/store/app-store';
import { Brand, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { BackButton, PrimaryButton } from './button';
import { Confetti } from './confetti';

const CELEBRATION_SOUND = require('../../assets/sounds/achievement-celebration.wav');
const CELEBRATION_VIBRATION = [0, 60, 40, 120];
const RAY_COUNT = 12;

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
  const medalScale = useAnimatedValue(0.35);
  const spin = useAnimatedValue(0);
  const opacity = useAnimatedValue(0);
  const sound = useAudioPlayer(CELEBRATION_SOUND);
  const feedbackPlayed = useRef(false);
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
    if (feedbackPlayed.current) return;
    feedbackPlayed.current = true;

    try {
      sound.play();
    } catch {
      // Audio can be blocked by the browser until the next user gesture.
    }

    try {
      Vibration.vibrate(CELEBRATION_VIBRATION);
    } catch {
      // Vibration is optional and unsupported on some devices.
    }
  }, [sound]);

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
      Animated.spring(medalScale, {
        toValue: 1,
        damping: 8,
        stiffness: 190,
        mass: 0.7,
        useNativeDriver: true,
      }),
    ]);
    const raySpin = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 14000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    entrance.start();
    raySpin.start();
    return () => {
      entrance.stop();
      raySpin.stop();
    };
  }, [medalScale, opacity, reducedMotion, scale, spin]);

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
            <View style={styles.medalWrap}>
              {!reducedMotion && (
                <Animated.View
                  style={[
                    styles.rays,
                    { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
                  ]}>
                  {Array.from({ length: RAY_COUNT }, (_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.ray,
                        {
                          backgroundColor: index % 2 === 0 ? Brand.yolk : Brand.tomato,
                          transform: [
                            { rotate: `${index * (360 / RAY_COUNT)}deg` },
                            { translateY: -46 },
                          ],
                        },
                      ]}
                    />
                  ))}
                </Animated.View>
              )}
              <Animated.View
                style={[styles.medal, !reducedMotion && { transform: [{ scale: medalScale }] }]}>
                <Ionicons name={single?.icon ?? 'trophy'} size={36} color={Brand.ink} />
              </Animated.View>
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
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    borderRadius: Radius.sheet,
    borderWidth: 2,
    borderColor: Brand.yolk,
    overflow: 'hidden',
  },
  content: { alignItems: 'center', padding: 22, gap: 12 },
  medalWrap: { width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  ray: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 4,
    height: 24,
    marginTop: -12,
    marginLeft: -2,
    borderRadius: 2,
    opacity: 0.55,
  },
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
