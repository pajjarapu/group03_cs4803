import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { Wordmark } from '@/components/brand';
import { PrimaryButton } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { RecipeSourceNotice } from '@/components/recipe-source-notice';
import { currentStreak, lastSevenDays, relativeDay } from '@/lib/dates';
import { isRecipeHidden, kitchenMatches, timeLimit } from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Brand, Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready: kitchenReady } = useApp();
  const { recipes } = useRecipeCatalog();
  const { width } = useWindowDimensions();
  const wide = kitchenReady && width >= 900;
  const week = lastSevenDays(state.cookedDays);
  const weekCount = week.filter((day) => day.cooked).length;
  const streak = currentStreak(state.cookedDays);
  const lastCook = state.history[0];
  const matches = kitchenMatches(state, recipes).filter(({ recipe }) =>
    recipe.minutes <= timeLimit(state.prefs.time) && !isRecipeHidden(state, recipe.id),
  ).sort((a, b) =>
    a.match.missing.length - b.match.missing.length ||
    a.match.low.length - b.match.low.length ||
    a.recipe.minutes - b.recipe.minutes,
  );
  const ready = matches.filter(({ match }) => match.missing.length === 0 && match.low.length === 0);
  const pick = state.pantry.length > 0 ? ready[0] ?? matches[0] : undefined;
  const lowCount = state.pantry.filter((item) => item.status === 'low').length;
  const lowNames = state.pantry.filter((item) => item.status === 'low').slice(0, 3).map((item) => item.name);
  const pantrySummary = state.pantry.length === 0 ? null : [
    `${state.pantry.length} ingredient${state.pantry.length === 1 ? '' : 's'}`,
    lowCount ? `${lowCount} running low` : null,
    ready.length ? `${ready.length} ready to cook` : null,
  ].filter(Boolean).join(' · ');
  const almostThere = matches.filter(({ match }) => match.missing.length > 0 && match.missing.length <= 2);
  const almostThereLabel = almostThere.length === 0
    ? ''
    : `${almostThere.length} ${almostThere.length === 1 ? 'recipe needs' : 'recipes need'} 1–2 more ingredients.`;
  const recentCooks = state.history
    .filter((entry, index, list) => list.findIndex((item) => item.recipeId === entry.recipeId) === index)
    .slice(0, 3);
  const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });

  return (
    <Page scroll topPadding={wide ? 34 : 22} contentStyle={{ maxWidth: 1120 }}>
      <View style={styles.header}>
        <Wordmark />
        {state.demo && <AppText variant="label" color={colors.badgeFg} style={[styles.demo, { backgroundColor: colors.badgeBg }]}>Demo kitchen</AppText>}
      </View>
      <RecipeSourceNotice />
      <View style={[styles.hero, wide && styles.heroWide, { backgroundColor: colors.surfaceAlt }]}>
        <View style={styles.heroMain}>
          <AppText
            accessibilityRole="header"
            variant="display"
            style={wide ? styles.wideTitle : styles.title}>
            What’s cooking tonight?
          </AppText>
          {pantrySummary && (
            <AppText variant="meta" color={colors.sub}>{pantrySummary}</AppText>
          )}
          {pick ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${pick.recipe.name}, ${pick.recipe.minutes} minutes. Open recipe.`}
              onPress={() => openRecipe(pick.recipe.id)}
              style={({ pressed }) => [
                styles.pick,
                { backgroundColor: colors.warm, borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
              ]}>
              <DishArt recipeId={pick.recipe.id} imageUrl={pick.recipe.imageUrl} size={wide ? 94 : 68} />
              <View style={{ flex: 1, gap: 4 }}>
                <AppText variant="eyebrow" color={colors.sub}>
                  {pick.match.missing.length || pick.match.low.length ? 'Closest match' : 'Tonight’s pick'}
                </AppText>
                <AppText variant="subheading">{pick.recipe.name}</AppText>
                <AppText variant="meta" color={colors.sub}>{pick.recipe.minutes} min · {pick.recipe.panLabel}</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.sub} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add pantry ingredients"
              onPress={() => router.navigate('/pantry')}
              style={({ pressed }) => [
                styles.pick,
                { backgroundColor: colors.warm, borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
              ]}>
              <View style={{ flex: 1, gap: 4 }}>
                <AppText variant="eyebrow" color={colors.sub}>Tonight’s pick</AppText>
                <AppText variant="subheading">Add a few ingredients</AppText>
                <AppText variant="meta" color={colors.sub}>Then we’ll suggest something to cook.</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.sub} />
            </Pressable>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View progress. ${streak ? `${streak}-day streak` : 'Your next win'}.`}
          onPress={() => router.navigate('/progress')}
          style={({ pressed }) => [
            styles.streakCard,
            wide && styles.streakCardWide,
            { borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
          ]}>
          <View style={styles.winHeader}>
            <View style={styles.flame}><Ionicons name="flame" size={23} color={Brand.ink} /></View>
            <View style={{ flex: 1 }}>
              <AppText variant="cardTitle">{streak ? `${streak}-day streak` : 'Your next win'}</AppText>
              <AppText variant="meta" color={colors.sub}>{weekCount} of the last 7 days cooked</AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.sub} />
          </View>
          <View style={styles.week} accessible accessibilityLabel={`Cooked on ${weekCount} of the last seven days`}>
            {week.map((day) => (
              <View key={day.key} style={[styles.day, {
                backgroundColor: day.cooked ? colors.primary : colors.bg,
                borderColor: day.isToday ? colors.primary : colors.line,
              }]}>
                <AppText variant="badge" color={day.cooked ? colors.onPrimary : colors.sub}>{day.initial}</AppText>
              </View>
            ))}
          </View>
          {lastCook && (
            <AppText variant="meta" color={colors.sub}>
              Last cooked: {lastCook.name} · {relativeDay(lastCook.cookedAt)}
            </AppText>
          )}
        </Pressable>
      </View>

      <View style={[styles.columns, wide && styles.columnsWide]}>
        <View style={{ flex: 1, gap: 13 }}>
          <PrimaryButton label="Find more recipes" onPress={() => router.navigate('/cook-now')} />
          {almostThere.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${almostThereLabel} Browse recipes.`}
              onPress={() => router.navigate('/cook-now')}
              style={({ pressed }) => [
                styles.nudge,
                { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
              ]}>
              <View style={[styles.nudgeIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name="basket-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="cardTitle">Almost there</AppText>
                <AppText variant="meta" color={colors.sub}>{almostThereLabel}</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.sub} />
            </Pressable>
          )}
          {recentCooks.length > 0 && (
            <View style={{ gap: 10, marginTop: 4 }}>
              <AppText accessibilityRole="header" variant="section">Cook again</AppText>
              <View style={styles.cookAgainRow}>
                {recentCooks.map((entry) => (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Cook ${entry.name} again`}
                    onPress={() => openRecipe(entry.recipeId)}
                    style={({ pressed }) => [
                      styles.cookAgainCard,
                      { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.75 : 1 },
                    ]}>
                    {entry.photoUri ? (
                      <Image source={{ uri: entry.photoUri }} style={styles.cookAgainPhoto} contentFit="cover" />
                    ) : (
                      <DishArt recipeId={entry.recipeId} imageUrl={entry.imageUrl} size={52} />
                    )}
                    <AppText variant="small" align="center" numberOfLines={2}>{entry.name}</AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
        <View style={[styles.sidebar, wide && { width: 304 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open pantry, ${state.pantry.length} items.`}
            onPress={() => router.navigate('/pantry')}
            style={({ pressed }) => [styles.panel, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.75 : 1 }]}>
            <View style={styles.panelTitleRow}>
              <AppText variant="cardTitle">On hand</AppText>
              <Ionicons name="chevron-forward" size={18} color={colors.sub} />
            </View>
            <AppText color={colors.sub} variant="meta">
              {state.pantry.length ? state.pantry.slice(0, 4).map(({ name }) => name).join(' · ') : 'Your pantry is empty.'}
            </AppText>
            {lowNames.length > 0 && (
              <AppText variant="small" color={colors.accent}>Running low: {lowNames.join(' · ')}</AppText>
            )}
          </Pressable>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 22 },
  demo: { borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  hero: { borderRadius: Radius.xxl, padding: 20, gap: 18 },
  heroWide: { flexDirection: 'row', alignItems: 'stretch', padding: 30, gap: 24 },
  heroMain: { flex: 1, gap: 14, minWidth: 0 },
  title: { fontSize: 38, lineHeight: 40, fontFamily: Fonts.extrabold, letterSpacing: -1.75 },
  wideTitle: { fontSize: 56, lineHeight: 55, fontFamily: Fonts.extrabold, letterSpacing: -2.6 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 12, borderRadius: Radius.xl, borderWidth: 1, alignSelf: 'stretch' },
  streakCard: { gap: 12, paddingTop: 18, borderTopWidth: 1 },
  streakCardWide: { width: 300, flexShrink: 0, paddingTop: 0, paddingLeft: 24, borderTopWidth: 0, borderLeftWidth: 1 },
  columns: { gap: 20, marginTop: 27 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: Radius.xl, borderWidth: 1, padding: 14 },
  nudgeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cookAgainRow: { flexDirection: 'row', gap: 10 },
  cookAgainCard: { flex: 1, minWidth: 0, alignItems: 'center', gap: 7, padding: 10, borderRadius: Radius.lg, borderWidth: 1 },
  cookAgainPhoto: { width: 52, height: 52, borderRadius: 10 },
  sidebar: { gap: 12 },
  panel: { borderRadius: Radius.xxl, borderWidth: 1, padding: 16, gap: 12 },
  panelTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  winHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flame: { width: 42, height: 42, borderRadius: 13, backgroundColor: Brand.yolk, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  day: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
