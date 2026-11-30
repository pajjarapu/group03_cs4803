import { useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { useAnimatedValue } from '@/lib/use-animated-value';

type Piece = {
  left: number;
  width: number;
  height: number;
  start: number;
  fallDuration: number;
  drift: number;
  sway: number;
  tilt: number;
  rotate: number;
  color: string;
};

const START_Y = -16;

/** Lightweight falling-confetti effect for the achievement modal. */
export function Confetti({ count = 44 }: { count?: number }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const progress = useAnimatedValue(0);

  const [pieces] = useState<Piece[]>(() => {
    const palette = [colors.fg, colors.accent, colors.sub, colors.line, colors.placeholderLine];
    return Array.from({ length: count }, (_, index) => ({
      left: Math.random(),
      width: 4 + Math.random() * 5,
      height: 6 + Math.random() * 7,
      start: Math.random() * 0.28,
      fallDuration: 0.52 + Math.random() * 0.2,
      drift: Math.random() * 140 - 70,
      sway: Math.random() * 70 - 35,
      tilt: Math.random() * 360 - 180,
      rotate: Math.random() * 1080 - 540,
      color: palette[index % palette.length],
    }));
  });

  useEffect(() => {
    const fall = Animated.timing(progress, {
      toValue: 1,
      duration: 2700,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    fall.start();
    return () => fall.stop();
  }, [progress]);

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' }}>
      {pieces.map((piece, index) => {
        const { start, fallDuration } = piece;
        const end = start + fallDuration;
        const midpoint = start + fallDuration / 2;

        return (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              top: START_Y,
              left: piece.left * width,
              width: piece.width,
              height: piece.height,
              borderRadius: 1,
              backgroundColor: piece.color,
              opacity: progress.interpolate({
                inputRange: [start, start + 0.025, end - 0.12, end],
                outputRange: [0, 1, 1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [start, end],
                    outputRange: [0, height - START_Y],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  translateX: progress.interpolate({
                    inputRange: [start, midpoint, end],
                    outputRange: [0, piece.drift / 2 + piece.sway, piece.drift],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  rotate: progress.interpolate({
                    inputRange: [start, end],
                    outputRange: [`${piece.tilt}deg`, `${piece.rotate}deg`],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
