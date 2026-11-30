import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { OutlineButton, TextLink } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Page } from '@/components/page';
import { RecipeCard } from '@/components/recipe-card';
import { RecipeSourceNotice } from '@/components/recipe-source-notice';
import { RECIPE_SORTS, isOnePan, kitchenMatches, sortKitchenMatches, timeLimit, type RecipeSort } from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function CookNowScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useApp();
  const { recipes, status, refresh } = useRecipeCatalog();
  const [anyTime, setAnyTime] = useState(false);
  const [onePan, setOnePan] = useState(false);
  const [sort, setSort] = useState<RecipeSort>('Best match');
  const matches = sortKitchenMatches(
    kitchenMatches(state, recipes).filter(({ recipe }) =>
      (anyTime || recipe.minutes <= timeLimit(state.prefs.time)) && (!onePan || isOnePan(recipe))),
    sort,
  );
  const groups = [
    { title: 'Ready to cook', items: matches.filter(({ match }) => !match.missing.length && !match.low.length) },
    { title: 'Check your pantry', items: matches.filter(({ match }) => !match.missing.length && match.low.length) },
    { title: 'Almost there', items: matches.filter(({ match }) => match.missing.length > 0 && match.missing.length <= 2) },
    { title: 'More recipes', items: matches.filter(({ match }) => match.missing.length > 2) },
  ];

  return (
    <Page scroll topPadding={22}>
      <TextLink label="Back to kitchen" onPress={() => router.canGoBack() ? router.back() : router.replace('/home')} />
      <AppText accessibilityRole="header" variant="display" style={{ marginTop: 15 }}>Find a recipe</AppText>
      <AppText color={colors.sub} style={{ marginTop: 6 }}>See what you can cook with the ingredients and equipment you have.</AppText>
      <RecipeSourceNotice />
      <View style={{ marginTop: 16 }}>
        <ChipRow>
          <Chip label={`Within my time (${state.prefs.time})`} selected={!anyTime} onPress={() => setAnyTime(false)} />
          <Chip label="Any time" selected={anyTime} onPress={() => setAnyTime(true)} />
          <Chip label="One pan" selected={onePan} onPress={() => setOnePan(!onePan)} />
        </ChipRow>
      </View>
      <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: Radius.lg, padding: 14, marginTop: 16, gap: 8 }}>
        <AppText variant="meta">Salt, pepper, and water are assumed on hand. Recipes come from TheMealDB; check quantities before you start.</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
          <TextLink label="Edit cooking preferences" onPress={() => router.push('/onboarding?edit=1')} />
          <TextLink label="Shuffle recipes" onPress={refresh} />
        </View>
      </View>
      <View style={{ marginTop: 16, gap: 8 }}>
        <AppText variant="label" color={colors.sub}>Sort recipes</AppText>
        <ChipRow>
          {RECIPE_SORTS.map((option) => (
            <Chip key={option} label={option} selected={sort === option} onPress={() => setSort(option)} />
          ))}
        </ChipRow>
      </View>
      {groups.map(({ title, items }, index) => (items.length > 0 || index === 0) && (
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
                      : 'No recipes fit these filters. Try any time or update your cooking preferences.'}
              </AppText>
              {matches.length > 0 && <OutlineButton label="Update pantry" onPress={() => router.navigate('/pantry')} />}
            </View>
          )}
          {items.map(({ recipe, match }) => (
            <RecipeCard key={recipe.id} recipe={recipe} match={match} variant="compact"
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })}
            />
          ))}
        </View>
      ))}
    </Page>
  );
}
