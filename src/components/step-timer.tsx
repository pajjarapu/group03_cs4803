import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Vibration, View } from 'react-native';

import { formatClock } from '@/lib/step-timers';
import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { Badge } from './badge';
import { useToast } from './toast';

type StepTimerProps = {
  seconds: number;
  label: string;
  stepNumber: number;
};

export function StepTimer({ seconds, label, stepNumber }: StepTimerProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const endAt = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;

    const tick = () => {
      if (!endAt.current) return;
      const next = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setRemaining(next);

      if (next <= 0) {
        endAt.current = null;
        setRunning(false);
        setFinished(true);
        showToast(`Step ${stepNumber} timer finished`, { duration: 4000 });
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 250, 150, 250]);
        }
      }
    };

    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [running, showToast, stepNumber]);

  const start = () => {
    const next = finished ? seconds : remaining;
    if (next <= 0) return;
    setRemaining(next);
    setFinished(false);
    setRunning(true);
    endAt.current = Date.now() + next * 1000;
  };

  const pause = () => {
    if (endAt.current) {
      setRemaining(Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000)));
    }
    setRunning(false);
    endAt.current = null;
  };

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setRemaining(seconds);
    endAt.current = null;
  };

  const started = remaining !== seconds || finished;
  const actionLabel = running ? 'Pause' : finished ? 'Restart' : started ? 'Resume' : 'Start';
  const actionIcon = running ? 'pause' : finished ? 'refresh' : 'play';

  return (
    <View
      style={[
        styles.timer,
        {
          backgroundColor: colors.bg,
          borderColor: finished ? colors.primary : colors.line,
        },
      ]}>
      <View style={styles.header}>
        <Ionicons
          name={finished ? 'checkmark-circle' : 'timer-outline'}
          size={16}
          color={finished ? colors.primary : colors.sub}
        />
        <AppText variant="badge" color={colors.sub}>{label} timer</AppText>
        {finished && <Badge label="Done" variant="solid" />}
      </View>

      <View style={styles.controls}>
        <AppText
          accessibilityLiveRegion="polite"
          style={{
            fontFamily: Fonts.monoMedium,
            fontSize: 24,
            lineHeight: 30,
            color: finished ? colors.primary : colors.fg,
          }}>
          {formatClock(remaining)}
        </AppText>

        <View style={{ flex: 1 }} />

        {started && !running && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reset ${label} timer for step ${stepNumber}`}
            hitSlop={8}
            onPress={reset}
            style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="refresh" size={17} color={colors.sub} />
          </Pressable>
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${label} timer for step ${stepNumber}`}
          onPress={running ? pause : start}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}>
          <Ionicons name={actionIcon} size={14} color={colors.onPrimary} />
          <AppText style={{ fontFamily: Fonts.semibold, fontSize: 13, color: colors.onPrimary }}>
            {actionLabel}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  timer: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: 10,
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {
    height: 30,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
});
