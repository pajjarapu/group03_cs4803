import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { Badge } from '@/components/badge';
import { BackButton, PrimaryButton, TextLink } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { ingredientName, isAssumedStaple, matchRecipe } from '@/lib/pantry';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { Recipe } from '@/types';

export default function RecipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, openLogMeal } = useApp();
  const { recipesById, lookupRecipe, status: catalogStatus, error: catalogError } = useRecipeCatalog();
  const [fetched, setFetched] = useState<{ id: string; recipe: Recipe | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showAllIngredients, setShowAllIngredients] = useState(true);
  const [showMethod, setShowMethod] = useState(true);
  const { width } = useWindowDimensions();
  const wide = ready && width >= 860;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/cook-now');

  const cached = id ? recipesById[id] : undefined;
  const fetchedForId = fetched && fetched.id === id ? fetched : null;
  const recipe = cached ?? fetchedForId?.recipe ?? undefined;
  const failed = !id || fetchedForId?.recipe === null;

  useEffect(() => {
    if (!id || cached) return;
    let active = true;

    lookupRecipe(id)
      .then((result) => {
        if (active) setFetched({ id, recipe: result });
      })
      .catch(() => {
        if (active) setFetched({ id, recipe: null });
      });

    return () => {
      active = false;
    };
  }, [attempt, cached, id, lookupRecipe]);

  if (!recipe) {
    return (
      <Page topPadding={25}>
        <AppText variant="heading">
          {failed ? 'Recipe not found' : 'Loading recipe…'}
        </AppText>
        <AppText color={colors.sub}>
          {failed
            ? catalogStatus === 'error'
              ? `TheMealDB could not be reached. ${catalogError ?? ''}`.trim()
              : 'This recipe is no longer available from TheMealDB.'
            : 'Fetching the ingredients and method from TheMealDB.'}
        </AppText>
        {failed ? (
          <>
            <TextLink label="Try again" onPress={() => {
              setFetched(null);
              setAttempt((previous) => previous + 1);
            }} />
            <TextLink label="Find a recipe" onPress={() => router.replace('/cook-now')} />
          </>
        ) : null}
      </Page>
    );
  }

  const match = matchRecipe(recipe, state.pantry);
  const ingredients = showAllIngredients ? recipe.ingredients : recipe.ingredients.slice(0, 5);
  const panel = { backgroundColor: colors.surface, borderColor: colors.line };
  const openSource = () => {
    if (recipe.sourceUrl) Linking.openURL(recipe.sourceUrl).catch(() => undefined);
  };

  return (
    <Page scroll topPadding={22} contentStyle={{ maxWidth: 1040 }}
      footer={<PrimaryButton label="Mark cooked" disabled={!ready} onPress={() => openLogMeal(recipe.id)} />}>
      <BackButton accessibilityLabel="Back to recipes" onPress={goBack} style={{ marginBottom: 15 }} />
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
        </View>
      </View>
      <View style={{ marginTop: 13, gap: 7 }}>
        <AppText variant="eyebrow" color={colors.primary}>Equipment</AppText>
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
      <View style={[styles.columns, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={[styles.panel, panel, wide && { flex: 4 }]}>
          <AppText accessibilityRole="header" variant="section">Ingredients</AppText>
          <AppText variant="meta" color={colors.sub}>{match.haveCount} stocked{match.low.length > 0 ? ` · ${match.low.length} running low` : ''}{match.missing.length > 0 ? ` · ${match.missing.length} missing` : ''}</AppText>
          {ingredients.map((ingredient) => {
            const item = state.pantry.find((entry) => entry.id === ingredient.id);
            const assumed = isAssumedStaple(ingredient.id);
            const stocked = assumed || item?.status === 'have';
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
            <View key={`${index}-${step.slice(0, 12)}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <View style={[styles.step, { backgroundColor: colors.surfaceAlt }]}>
                <AppText variant="label" color={colors.primary}>{index + 1}</AppText>
              </View>
              <AppText style={{ flex: 1 }}>{step}</AppText>
            </View>
          ))}
          {(recipe.sourceUrl || recipe.youtubeUrl) && (
            <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
              {recipe.sourceUrl && <TextLink label="Original recipe" onPress={openSource} />}
              {recipe.youtubeUrl && (
                <TextLink
                  label="Watch on YouTube"
                  onPress={() => Linking.openURL(recipe.youtubeUrl!).catch(() => undefined)}
                />
              )}
            </View>
          )}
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
