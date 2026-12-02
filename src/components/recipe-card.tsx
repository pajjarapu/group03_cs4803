import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RecipeMatch } from '@/lib/pantry';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { Recipe } from '@/types';

import { AppText } from './app-text';
import { Badge } from './badge';
import { DishArt } from './dish-art';

type RecipeCardProps = {
  recipe: Recipe;
  match: RecipeMatch;
  variant?: 'feed' | 'compact';
  onPress: () => void;
  onDismiss?: () => void;
};

export function RecipeCard({ recipe, match, variant = 'feed', onPress, onDismiss }: RecipeCardProps) {
  const { colors } = useTheme();
  const missing = match.missing.length;
  const low = match.low.length;
  const status = missing ? `${missing} missing` : low ? `${low} running low` : 'Ready to cook';

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Pressable accessibilityRole="button"
        accessibilityLabel={`${recipe.name}. ${recipe.minutes} minutes. ${recipe.panLabel}. ${status}.`}
        onPress={onPress}
        style={({ pressed }) => [styles.main, { opacity: pressed ? 0.7 : 1 }]}>
        <DishArt recipeId={recipe.id} imageUrl={recipe.imageUrl} size={variant === 'compact' ? 62 : 78} />
        <View style={styles.copy}>
          <AppText variant="cardTitle" style={{ fontSize: 17, lineHeight: 21 }}>{recipe.name}</AppText>
          <AppText variant="meta" color={colors.sub}>{recipe.minutes} min · {recipe.difficulty} · {recipe.cleanupNote}</AppText>
          <View style={styles.badges}>
            <Badge label={status} variant={missing || low ? 'accent' : 'solid'} />
            <Badge label={recipe.panLabel} />
            {recipe.ratingCount > 0 && <Badge label={`★ ${recipe.rating.toFixed(1)}`} />}
          </View>
          {missing > 0 && <AppText variant="small" color={colors.sub} numberOfLines={2}>Need {match.missing.join(', ').toLowerCase()}</AppText>}
          {missing === 0 && low > 0 && <AppText variant="small" color={colors.sub} numberOfLines={2}>Check {match.low.join(', ').toLowerCase()}</AppText>}
        </View>
      </Pressable>
      {onDismiss && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Hide ${recipe.name}`} onPress={onDismiss}
          style={({ pressed }) => [styles.dismiss, { opacity: pressed ? 0.5 : 1 }]}>
          <Ionicons name="close" size={18} color={colors.sub} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: Radius.xl, borderWidth: 1 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 11 },
  copy: { flex: 1, gap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dismiss: { width: 36, height: 42, alignItems: 'center', justifyContent: 'center' },
});
