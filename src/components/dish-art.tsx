import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/app-text';

export const skilletArt = require('../../assets/images/tomato-egg-skillet.svg');

const dishes: Record<string, { symbol: string; color: string }> = {
  'lemon-chicken': { symbol: '🍋', color: '#FCE5A5' },
  'spinach-omelette': { symbol: '🍳', color: '#DDF0E3' },
  'chickpea-curry': { symbol: '🍛', color: '#F4D8BF' },
  'garlic-butter-pasta': { symbol: '🍝', color: '#F9E6B9' },
  'tomato-basil-soup': { symbol: '🍅', color: '#F8D9CA' },
  'veggie-fried-rice': { symbol: '🍚', color: '#E9E4FC' },
  'lemon-chickpea-salad': { symbol: '🥗', color: '#DDF0E3' },
  'black-bean-quesadilla': { symbol: '🫘', color: '#E9E4FC' },
  'one-pot-tomato-pasta': { symbol: '🍝', color: '#F9E6B9' },
};

export function DishArt({ recipeId, imageUrl, size = 76, style }: {
  recipeId: string;
  imageUrl?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const dish = dishes[recipeId] ?? { symbol: '🍽️', color: '#FAF0DE' };

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, backgroundColor: dish.color }, style]}>
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : recipeId === 'tomato-egg-skillet' ? (
        <Image source={skilletArt} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[styles.plate, { width: size * 0.72, height: size * 0.72 }]}>
          <AppText style={{ fontSize: size * 0.4, lineHeight: size * 0.51 }}>{dish.symbol}</AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  plate: {
    borderRadius: 999, backgroundColor: '#FFFAEC', borderWidth: 2, borderColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
  },
});
