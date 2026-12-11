import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PrimaryButton, TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { RecipeLoadState } from '@/components/recipe-load-state';
import { StepTimer } from '@/components/step-timer';
import { useRecipe } from '@/hooks/use-recipe';
import { extractStepTimers } from '@/lib/step-timers';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function CookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { ready, state, account, openLogMeal } = useApp();
  const { recipe, failed, retry, catalogStatus, catalogError } = useRecipe(id);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace({ pathname: '/recipe/[id]', params: { id: id ?? '' } });
  };

  if (ready && !account && !state.demo) return <Redirect href="/" />;

  if (!recipe) {
    return (
      <RecipeLoadState
        failed={failed}
        status={catalogStatus}
        error={catalogError}
        onRetry={retry}
        onBack={goBack}
        backLabel="Back to ingredients"
      />
    );
  }

  return (
    <Page
      scroll
      onBack={goBack}
      backLabel="Back to ingredients"
      contentStyle={{ maxWidth: 840 }}
      footer={<PrimaryButton label="Mark cooked" disabled={!ready} onPress={() => openLogMeal(recipe.id)} />}>
      {recipe.imageUrl && (
        <Image
          source={{ uri: recipe.imageUrl }}
          style={[styles.recipeImage, { backgroundColor: colors.surfaceAlt }]}
          contentFit="cover"
          transition={180}
          accessibilityLabel={`${recipe.name} photo`}
        />
      )}
      <View style={{ marginTop: recipe.imageUrl ? 16 : 0, gap: 8 }}>
        <AppText accessibilityRole="header" variant="display">{recipe.name}</AppText>
        <AppText color={colors.sub}>
          Cooking mode · {recipe.steps.length} steps · about {recipe.minutes} min · {recipe.panLabel}
        </AppText>
      </View>

      <View style={styles.timeline}>
        {recipe.steps.map((step, index) => {
          const timers = extractStepTimers(step);
          const last = index === recipe.steps.length - 1;
          return (
            <View key={`${index}-${step.slice(0, 16)}`} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View
                  style={[
                    styles.timelineNode,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.primary,
                    },
                  ]}>
                  <AppText variant="label" color={colors.primary}>{index + 1}</AppText>
                </View>
                {!last && <View style={[styles.timelineLine, { backgroundColor: colors.line }]} />}
              </View>
              <View style={[styles.stepCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <AppText>{step}</AppText>
                {timers.length > 0 && (
                  <View style={{ gap: 8, marginTop: 10 }}>
                    {timers.map((timer, timerIndex) => (
                      <StepTimer
                        key={`${timer.seconds}-${timerIndex}`}
                        seconds={timer.seconds}
                        label={timer.label}
                        stepNumber={index + 1}
                      />
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {(recipe.sourceUrl || recipe.youtubeUrl) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 20 }}>
          {recipe.sourceUrl && (
            <TextLink
              label="Original recipe"
              onPress={() => Linking.openURL(recipe.sourceUrl!).catch(() => undefined)}
            />
          )}
          {recipe.youtubeUrl && (
            <TextLink
              label="Watch on YouTube"
              onPress={() => Linking.openURL(recipe.youtubeUrl!).catch(() => undefined)}
            />
          )}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  recipeImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.xl,
  },
  timeline: {
    marginTop: 20,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
    marginBottom: 12,
  },
  timelineRail: {
    width: 32,
    alignItems: 'center',
    position: 'relative',
  },
  timelineNode: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  timelineLine: {
    position: 'absolute',
    top: 32,
    bottom: -28,
    left: 15,
    width: 2,
  },
  stepCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: 14,
  },
});
