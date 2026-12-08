import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { HeaderIconButton } from '@/components/app-header';
import { AppText } from '@/components/app-text';
import { OutlineButton } from '@/components/button';
import { Page } from '@/components/page';
import { RecipeCard } from '@/components/recipe-card';
import { RecipeFilterSheet } from '@/components/recipe-filter-sheet';
import { RecipeSourceNotice } from '@/components/recipe-source-notice';
import { FEATURED_RECIPE_ID } from '@/data/custom-recipes';
import {
  defaultRecipeFilters,
  hasCustomRecipeFilters,
  isOnePan,
  kitchenMatches,
  sortKitchenMatches,
  timeLimit,
  type RecipeFilters,
} from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function CookNowScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, ready } = useApp();
  const { recipes, status } = useRecipeCatalog();
  const [filters, setFilters] = useState<RecipeFilters>(() => defaultRecipeFilters(state.prefs));
  const [showFilters, setShowFilters] = useState(false);
  const initialized = useRef(false);

  useEffect(() => {
    if (!ready || initialized.current) return;
    initialized.current = true;
    setFilters(defaultRecipeFilters(state.prefs));
  }, [ready, state.prefs]);

  const customFilters = hasCustomRecipeFilters(filters, state.prefs);
  const lowIds = new Set(
    state.pantry.filter((item) => item.status === 'low').map((item) => item.id),
  );

  const matches = sortKitchenMatches(
    kitchenMatches(state, recipes, {
      dietary: filters.dietary,
      equipment: filters.equipment,
    }).filter(({ recipe, match }) => {
      if (recipe.minutes > timeLimit(filters.time)) return false;
      if (filters.difficulty !== 'Any' && recipe.difficulty !== filters.difficulty) return false;
      if (filters.onePan && !isOnePan(recipe)) return false;
      if (filters.readiness === 'Ready' && (match.missing.length || match.low.length)) return false;
      if (filters.readiness === 'Have everything' && match.missing.length) return false;
      if (filters.useLowIngredients && !recipe.ingredients.some(({ id }) => lowIds.has(id))) {
        return false;
      }
      if (filters.newToMe && state.triedRecipeIds.includes(recipe.id)) return false;
      return true;
    }),
    'Best match',
  );

  const featured = matches.find(({ recipe }) => recipe.id === FEATURED_RECIPE_ID);
  const groups = [
    { title: 'Ready to cook', items: matches.filter(({ match }) => !match.missing.length && !match.low.length) },
    { title: 'Check your pantry', items: matches.filter(({ match }) => !match.missing.length && match.low.length) },
    { title: 'Almost there', items: matches.filter(({ match }) => match.missing.length > 0 && match.missing.length <= 2) },
    { title: 'More recipes', items: matches.filter(({ match }) => match.missing.length > 2) },
  ].map(({ title, items }) => ({ title, items: items.filter(({ recipe }) => recipe.id !== featured?.recipe.id) }));

  const resetFilters = () => setFilters(defaultRecipeFilters(state.prefs));

  return (
    <Page
      scroll
      title="Recipes"
      onBack={() => router.canGoBack() ? router.back() : router.replace('/home')}
      backLabel="Back to kitchen"
      headerRight={
        <HeaderIconButton
          icon="options-outline"
          label="Filter recipes"
          onPress={() => setShowFilters(true)}
          badge={customFilters}
        />
      }>
      <RecipeSourceNotice />

      {featured && (
        <View style={{ marginTop: 24, gap: 10 }}>
          <AppText accessibilityRole="header" variant="heading">Featured recipe</AppText>
          <RecipeCard recipe={featured.recipe} match={featured.match} variant="compact"
            onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: featured.recipe.id } })}
          />
        </View>
      )}

      {groups.map(({ title, items }, index) => (items.length > 0 ||
        (index === 0 && (!featured || featured.match.missing.length > 0 || featured.match.low.length > 0))) && (
        <View key={title} style={{ marginTop: 24, gap: 10 }}>
          <AppText accessibilityRole="header" variant="heading">{title}</AppText>
          {items.length === 0 && (
            <View style={{ backgroundColor: colors.surface, borderRadius: Radius.lg, padding: 16, gap: 10 }}>
              <AppText color={colors.sub}>
                {status === 'loading'
                  ? 'Loading recipes from TheMealDB…'
                  : status === 'error'
                    ? 'Recipes are unavailable until TheMealDB can be reached.'
                    : matches.length
                      ? 'No full matches yet. See what each recipe needs below.'
                      : 'No recipes fit these filters. Adjust them to see more.'}
              </AppText>
              {status === 'ready' && matches.length === 0 && (
                <OutlineButton label="Adjust filters" onPress={() => setShowFilters(true)} />
              )}
              {matches.length > 0 && (
                <OutlineButton label="Update pantry" onPress={() => router.navigate('/pantry')} />
              )}
            </View>
          )}
          {items.map(({ recipe, match }) => (
            <RecipeCard key={recipe.id} recipe={recipe} match={match} variant="compact"
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
            />
          ))}
        </View>
      ))}

      <RecipeFilterSheet
        visible={showFilters}
        filters={filters}
        onChange={setFilters}
        onReset={resetFilters}
        onClose={() => setShowFilters(false)}
      />
    </Page>
  );
}
