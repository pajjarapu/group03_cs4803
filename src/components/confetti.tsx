import { useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';

import { useAnimatedValue } from '@/lib/use-animated-value';
import { Brand } from '@/theme/tokens';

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
  round: boolean;
};

const START_Y = -20;

/** Bright falling confetti for the achievement celebration. */
export function Confetti({ count = 72 }: { count?: number }) {
  const { width, height } = useWindowDimensions();
  const progress = useAnimatedValue(0);

  const [pieces] = useState<Piece[]>(() => {
    const palette = [Brand.yolk, Brand.tomato, Brand.blueberry, Brand.basil, Brand.mint, Brand.custard];
    return Array.from({ length: count }, (_, index) => ({
      left: Math.random(),
      width: 5 + Math.random() * 7,
      height: 8 + Math.random() * 9,
      start: Math.random() * 0.3,
      fallDuration: 0.55 + Math.random() * 0.3,
      drift: Math.random() * 180 - 90,
      sway: Math.random() * 90 - 45,
      tilt: Math.random() * 360 - 180,
      rotate: Math.random() * 1260 - 630,
      color: palette[index % palette.length],
      round: index % 3 === 0,
    }));
  });

  useEffect(() => {
    const fall = Animated.timing(progress, {
      toValue: 1,
      duration: 3200,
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
              height: piece.round ? piece.width : piece.height,
              borderRadius: piece.round ? piece.width / 2 : 1,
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
