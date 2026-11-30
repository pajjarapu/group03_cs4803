import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { Badge } from '@/components/badge';
import { PrimaryButton, TextLink } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { getRecipe } from '@/data/recipes';
import { ingredientName, matchRecipe } from '@/lib/pantry';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = id ? getRecipe(id) : undefined;
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, openLogMeal } = useApp();
  const [showAllIngredients, setShowAllIngredients] = useState(true);
  const [showMethod, setShowMethod] = useState(true);
  const { width } = useWindowDimensions();
  const wide = ready && width >= 860;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/cook-now');

  if (!recipe) {
    return (
      <Page topPadding={25}>
        <AppText variant="heading">Recipe not found</AppText>
        <TextLink label="Find a recipe" onPress={() => router.replace('/cook-now')} />
      </Page>
    );
  }

  const match = matchRecipe(recipe, state.pantry);
  const ingredients = showAllIngredients ? recipe.ingredients : recipe.ingredients.slice(0, 5);
  const panel = { backgroundColor: colors.surface, borderColor: colors.line };
  return (
    <Page scroll topPadding={22} contentStyle={{ maxWidth: 1040 }}
      footer={<PrimaryButton label="Mark cooked" disabled={!ready} onPress={() => openLogMeal(recipe.id)} />}>
      <TextLink label="Back to recipes" onPress={goBack} style={{ alignSelf: 'flex-start', marginBottom: 15 }} />
      <View style={[styles.hero, { backgroundColor: colors.warm }]}>
        <DishArt recipeId={recipe.id} size={wide ? 138 : 77} />
        <View style={{ flex: 1, gap: 7 }}>
          <AppText accessibilityRole="header" variant={wide ? 'display' : 'heading'}>{recipe.name}</AppText>
          <View style={styles.inline}>
            <Badge label={`${recipe.minutes} min`} />
            <Badge label={recipe.difficulty} />
            <Badge label={recipe.panLabel} />
            {recipe.ratingCount > 0 && <Badge label={`★ ${recipe.rating.toFixed(1)} (${recipe.ratingCount})`} />}
          </View>
          <AppText variant="meta" color={colors.sub}>{recipe.cleanupNote}</AppText>
        </View>
      </View>
      <View style={{ marginTop: 13, gap: 7 }}>
        <AppText variant="eyebrow" color={colors.primary}>Equipment</AppText>
        <View style={styles.inline}>
          {recipe.tools.map((tool) => <Badge label={tool} key={tool} />)}
        </View>
      </View>
      <View style={[styles.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={[styles.panel, panel, wide && { flex: 4 }]}>
          <AppText accessibilityRole="header" variant="section">Ingredients</AppText>
          <AppText variant="meta" color={colors.sub}>{match.haveCount} stocked{match.low.length > 0 ? ` · ${match.low.length} running low` : ''}{match.missing.length > 0 ? ` · ${match.missing.length} missing` : ''}</AppText>
          {ingredients.map((ingredient) => {
            const item = state.pantry.find((entry) => entry.id === ingredient.id);
            return (
              <View key={ingredient.id} style={[styles.ingredient, { borderTopColor: colors.line }]}>
                <Ionicons name={item?.status === 'have' ? 'checkmark-circle' : 'alert-circle-outline'}
                  size={19} color={item?.status === 'have' ? colors.primary : colors.accent} />
                <View style={{ flex: 1 }}>
                  <AppText variant="item">{ingredientName(ingredient)}</AppText>
                  {!item || item.status === 'low' ? (
                    <AppText variant="small" color={colors.accent}>{item ? 'Running low' : 'Missing'}</AppText>
                  ) : null}
                </View>
                <AppText variant="meta" color={colors.sub}>{ingredient.amount}</AppText>
              </View>
            );
          })}
          {recipe.ingredients.length > 5 && (
            <TextLink
              label={showAllIngredients ? 'Show fewer ingredients' : 'Show all ingredients'}
              onPress={() => setShowAllIngredients((previous) => !previous)}
            />
          )}
          {match.missing.length > 0 && <TextLink label="Update pantry" onPress={() => router.navigate('/pantry')} />}
        </View>
        <View style={[styles.panel, panel, wide && { flex: 6 }]}>
          <View style={styles.panelHeading}>
            <AppText accessibilityRole="header" variant="section">Method</AppText>
            <TextLink label={showMethod ? 'Hide steps' : 'Show steps'} onPress={() => setShowMethod((previous) => !previous)} />
          </View>
          {showMethod && recipe.steps.map((step, index) => (
            <View key={step} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={[styles.step, { backgroundColor: colors.surfaceAlt }]}>
                <AppText variant="label" color={colors.primary}>{index + 1}</AppText>
              </View>
              <AppText style={{ flex: 1 }}>{step}</AppText>
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 14, borderRadius: Radius.xxl },
  inline: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  columns: { marginTop: 18, gap: 14 },
  panel: { borderWidth: 1, borderRadius: Radius.xxl, padding: 15, gap: 10 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingTop: 8 },
  step: { width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
