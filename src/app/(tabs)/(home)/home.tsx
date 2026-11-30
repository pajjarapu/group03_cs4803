import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/app-text';
import { Wordmark } from '@/components/brand';
import { OutlineButton, PrimaryButton, TextLink } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { RecipeCard } from '@/components/recipe-card';
import { RecipeSourceNotice } from '@/components/recipe-source-notice';
import { useToast } from '@/components/toast';
import { currentStreak, lastSevenDays, relativeDay } from '@/lib/dates';
import { isOnePan, isRecipeHidden, kitchenMatches, timeLimit } from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Brand, Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const filters = [
  { id: 'ready', title: 'Ready to cook' },
  { id: 'quick', title: '30 min or less' },
  { id: 'one-pan', title: 'One pan' },
] as const;

type Filter = (typeof filters)[number]['id'];

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready: kitchenReady, hideRecipe, showRecipe } = useApp();
  const { recipes } = useRecipeCatalog();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const wide = kitchenReady && width >= 900;
  const [selected, setSelected] = useState<Filter[]>([]);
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
  const shortlist = matches.filter(({ recipe, match }) =>
    (!selected.includes('ready') || (!match.missing.length && !match.low.length)) &&
    (!selected.includes('quick') || recipe.minutes <= 30) &&
    (!selected.includes('one-pan') || isOnePan(recipe)),
  );
  const pick = state.pantry.length > 0 ? ready[0] ?? matches[0] : undefined;
  const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });

  return (
    <Page scroll topPadding={wide ? 34 : 22} contentStyle={{ maxWidth: 1120 }}>
      <View style={styles.header}>
        <Wordmark />
        {state.demo && <AppText variant="label" color={colors.badgeFg} style={[styles.demo, { backgroundColor: colors.badgeBg }]}>Demo kitchen</AppText>}
      </View>
      <RecipeSourceNotice />
      <View style={[styles.hero, wide && styles.heroWide, { backgroundColor: colors.surfaceAlt }]}>
        <View style={styles.heroCopy}>
          <AppText variant="eyebrow" color={colors.primary}>✳ Your kitchen</AppText>
          <AppText accessibilityRole="header" variant="display" style={wide ? styles.wideTitle : styles.title}>
            What’s cooking tonight?
          </AppText>
          <AppText color={colors.sub}>
            {state.pantry.length === 0
              ? 'Add a few ingredients and we’ll show you what you can make.'
              : ready.length
                ? `${ready.length} ${ready.length === 1 ? 'recipe fits' : 'recipes fit'} your pantry and cooking time.`
                : 'See what’s close, or add a few more ingredients to find a full match.'}
          </AppText>
          <View style={styles.actions}>
            <PrimaryButton
              label={state.pantry.length ? 'Find recipes' : 'Add ingredients'}
              onPress={() => router.navigate(state.pantry.length ? '/cook-now' : '/pantry')}
              style={styles.action}
            />
            {state.pantry.length > 0 && (
              <OutlineButton label="Edit pantry" onPress={() => router.navigate('/pantry')} style={styles.action} />
            )}
          </View>
        </View>
        {pick && (
          <View style={[styles.pick, wide && { width: '38%' }, { backgroundColor: colors.warm, borderColor: colors.line }]}>
            <DishArt recipeId={pick.recipe.id} imageUrl={pick.recipe.imageUrl} size={wide ? 94 : 68} />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="eyebrow" color={colors.sub}>
                {pick.match.missing.length || pick.match.low.length ? 'Closest match' : 'Tonight’s pick'} ✦
              </AppText>
              <AppText variant="subheading">{pick.recipe.name}</AppText>
              <AppText variant="meta" color={colors.sub}>{pick.recipe.minutes} min · {pick.recipe.panLabel}</AppText>
              <TextLink label="View recipe" onPress={() => openRecipe(pick.recipe.id)} style={{ alignSelf: 'flex-start', marginTop: 5 }} />
            </View>
          </View>
        )}
      </View>

      <View style={[styles.columns, wide && styles.columnsWide]}>
        <View style={{ flex: 1, gap: 13 }}>
          <View style={styles.feedHeading}>
            <AppText accessibilityRole="header" variant="heading" style={{ flexShrink: 1 }}>Recipes for your kitchen</AppText>
            {selected.length > 0 && <TextLink label="Clear filters" onPress={() => setSelected([])} />}
          </View>
          {state.pantry.length > 0 && (
            <ChipRow>
              {filters.map(({ id, title }) => (
                <Chip key={id} label={title} selected={selected.includes(id)} onPress={() =>
                  setSelected((prev) => prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id])
                } />
              ))}
            </ChipRow>
          )}
          {state.pantry.length === 0 ? (
            <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <AppText color={colors.sub}>Start with a few basics like eggs, rice, or spinach.</AppText>
              <TextLink label="Browse all recipes" onPress={() => router.navigate('/cook-now')} />
            </View>
          ) : shortlist.length > 0 ? (
            shortlist.map(({ recipe, match }) => (
              <RecipeCard key={recipe.id} recipe={recipe} match={match} onPress={() => openRecipe(recipe.id)}
                onDismiss={() => {
                  hideRecipe(recipe);
                  showToast(`Hid ${recipe.name} from Home for 30 days`, { actionLabel: 'Undo', onAction: () => showRecipe(recipe.id) });
                }}
              />
            ))
          ) : (
            <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.line }]}>
              <AppText color={colors.sub}>No recipes fit these filters.</AppText>
              {selected.length === 0 && <TextLink label="See more recipes" onPress={() => router.navigate('/cook-now')} />}
            </View>
          )}
        </View>
        <View style={[styles.sidebar, wide && { width: 304 }]}>
          <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <View style={styles.winHeader}>
              <View style={styles.flame}><Ionicons name="flame" size={23} color={Brand.ink} /></View>
              <View style={{ flex: 1 }}>
                <AppText variant="cardTitle">{streak ? `${streak}-day streak` : 'Your next win'}</AppText>
                <AppText variant="meta" color={colors.sub}>{weekCount} of the last 7 days cooked</AppText>
              </View>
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
            <TextLink label="View progress" onPress={() => router.navigate('/progress')} />
          </View>
          <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <AppText variant="cardTitle">On hand</AppText>
            <AppText color={colors.sub} variant="meta">
              {state.pantry.length ? state.pantry.slice(0, 4).map(({ name }) => name).join(' · ') : 'Your pantry is empty.'}
            </AppText>
            <TextLink label={`Open pantry (${state.pantry.length})`} onPress={() => router.navigate('/pantry')} />
          </View>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 22 },
  demo: { borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  hero: { borderRadius: Radius.xxl, padding: 20, gap: 18 },
  heroWide: { flexDirection: 'row', alignItems: 'center', padding: 30, gap: 30 },
  heroCopy: { flex: 1, gap: 9 },
  title: { fontSize: 38, lineHeight: 40, fontFamily: Fonts.extrabold, letterSpacing: -1.75 },
  wideTitle: { fontSize: 56, lineHeight: 55, fontFamily: Fonts.extrabold, letterSpacing: -2.6 },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 9 },
  action: { paddingHorizontal: 14, minHeight: 52 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 12, borderRadius: Radius.xl, borderWidth: 1, flexBasis: 'auto', flexGrow: 0, flexShrink: 1, maxWidth: 390 },
  columns: { gap: 20, marginTop: 27 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  feedHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sidebar: { gap: 12 },
  panel: { borderRadius: Radius.xxl, borderWidth: 1, padding: 16, gap: 12 },
  winHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flame: { width: 42, height: 42, borderRadius: 13, backgroundColor: Brand.yolk, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  day: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
