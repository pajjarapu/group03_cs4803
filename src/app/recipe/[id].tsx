import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { Badge } from '@/components/badge';
import { PrimaryButton, TextLink } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { RecipeLoadState } from '@/components/recipe-load-state';
import { useRecipe } from '@/hooks/use-recipe';
import { ingredientName, isAssumedStaple, matchRecipe } from '@/lib/pantry';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready } = useApp();
  const { recipe, failed, retry, catalogStatus, catalogError } = useRecipe(id);
  const [showAllIngredients, setShowAllIngredients] = useState(true);
  const { width } = useWindowDimensions();
  const wide = ready && width >= 860;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/cook-now');

  if (!recipe) {
    return (
      <RecipeLoadState
        failed={failed}
        status={catalogStatus}
        error={catalogError}
        legacyId={id}
        onRetry={retry}
      />
    );
  }

  const match = matchRecipe(recipe, state.pantry);
  const ingredients = showAllIngredients ? recipe.ingredients : recipe.ingredients.slice(0, 5);
  const panel = { backgroundColor: colors.surface, borderColor: colors.line };
  const facts = [
    recipe.servings ? `Serves ${recipe.servings}` : null,
    recipe.calories ? `${recipe.calories} kcal` : null,
    recipe.protein ? `${recipe.protein}g protein` : null,
  ].filter(Boolean).join(' · ');

  return (
    <Page scroll topPadding={22} contentStyle={{ maxWidth: 1040 }}
      footer={
        <PrimaryButton
          label="I’m ready"
          disabled={!ready}
          onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id } })}
        />
      }>
      <TextLink label="Back to recipes" onPress={goBack} style={{ alignSelf: 'flex-start', marginBottom: 15 }} />
      <View style={[styles.hero, { backgroundColor: colors.warm }]}>
        <DishArt recipeId={recipe.id} imageUrl={recipe.imageUrl} size={wide ? 138 : 77} />
        <View style={{ flex: 1, gap: 7 }}>
          <AppText accessibilityRole="header" variant={wide ? 'display' : 'heading'}>{recipe.name}</AppText>
          <View style={styles.inline}>
            <Badge label={`${recipe.minutes} min`} />
            <Badge label={recipe.difficulty} />
            <Badge label={recipe.panLabel} />
            {recipe.category && <Badge label={recipe.category} />}
            {recipe.area && <Badge label={recipe.area} />}
            {recipe.ratingCount > 0 && <Badge label={`★ ${recipe.rating.toFixed(1)} (${recipe.ratingCount})`} />}
          </View>
          <AppText variant="meta" color={colors.sub}>{recipe.cleanupNote}</AppText>
          {facts ? <AppText variant="meta" color={colors.sub}>{facts}</AppText> : null}
        </View>
      </View>
      {recipe.description ? (
        <AppText color={colors.sub} numberOfLines={3} style={{ marginTop: 12 }}>{recipe.description}</AppText>
      ) : null}

      <View style={{ marginTop: 16, gap: 7 }}>
        <AppText variant="eyebrow" color={colors.primary}>Equipment required</AppText>
        <View style={styles.inline}>
          {recipe.tools.map((tool) => <Badge label={tool} key={tool} />)}
        </View>
      </View>

      {recipe.tags && recipe.tags.length > 0 && (
        <View style={{ marginTop: 10, gap: 7 }}>
          <AppText variant="eyebrow" color={colors.primary}>Tags</AppText>
          <View style={styles.inline}>
            {recipe.tags.map((tag) => <Badge key={tag} label={tag} />)}
          </View>
        </View>
      )}

      <View style={[styles.panel, panel, { marginTop: 18 }]}>
        <View style={styles.panelHeading}>
          <AppText accessibilityRole="header" variant="section">Ingredients</AppText>
          {recipe.ingredients.length > 5 && (
            <TextLink
              label={showAllIngredients ? 'Show fewer' : 'Show all'}
              onPress={() => setShowAllIngredients((previous) => !previous)}
            />
          )}
        </View>
        <AppText variant="meta" color={colors.sub}>
          {match.haveCount} stocked
          {match.low.length > 0 ? ` · ${match.low.length} running low` : ''}
          {match.missing.length > 0 ? ` · ${match.missing.length} missing` : ''}
        </AppText>
        {ingredients.map((ingredient) => {
          const item = state.pantry.find((entry) => entry.id === ingredient.id);
          const assumed = isAssumedStaple(ingredient.id);
          const stocked = assumed || ingredient.optional || item?.status === 'have';
          return (
            <View key={ingredient.id} style={[styles.ingredient, { borderTopColor: colors.line }]}>
              <Ionicons name={stocked ? 'checkmark-circle' : 'alert-circle-outline'}
                size={19} color={stocked ? colors.primary : colors.accent} />
              <View style={{ flex: 1 }}>
                <AppText variant="item">{ingredientName(ingredient)}</AppText>
                {!stocked ? (
                  <AppText variant="small" color={colors.accent}>{item ? 'Running low' : 'Missing'}</AppText>
                ) : null}
                {assumed ? <AppText variant="small" color={colors.sub}>Assumed on hand</AppText> : null}
              </View>
              <AppText variant="meta" color={colors.sub}>{ingredient.amount}</AppText>
            </View>
          );
        })}
        {match.missing.length > 0 && <TextLink label="Update pantry" onPress={() => router.navigate('/pantry')} />}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 14, borderRadius: Radius.xxl },
  inline: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  panel: { borderWidth: 1, borderRadius: Radius.xxl, padding: 15, gap: 10 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingTop: 8 },
});
