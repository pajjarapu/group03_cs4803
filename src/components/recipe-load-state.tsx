import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import type { CatalogStatus } from '@/store/recipe-catalog';
import { useTheme } from '@/theme/use-theme';

import { AppText } from './app-text';
import { TextLink } from './button';
import { Page } from './page';

type RecipeLoadStateProps = {
  failed: boolean;
  status: CatalogStatus;
  error: string | null;
  legacyId?: string;
  onRetry: () => void;
};

export function RecipeLoadState({ failed, status, error, legacyId, onRetry }: RecipeLoadStateProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const legacyUrl = legacyId && /^\d{1,10}$/.test(legacyId) ? `https://www.themealdb.com/meal/${legacyId}` : null;

  return (
    <Page topPadding={25}>
      <View style={{ gap: 8 }}>
        <AppText variant="heading">{legacyUrl ? 'Original recipe' : failed ? 'Recipe not found' : 'Loading recipe…'}</AppText>
        <AppText color={colors.sub}>
          {legacyUrl ? 'This saved recipe is available from TheMealDB.' : failed
            ? status === 'error'
              ? error ?? 'Could not load the recipe catalog.'
              : 'This recipe is unavailable in the current catalog.'
            : 'Fetching the ingredients and method.'}
        </AppText>
        {failed ? (
          <>
            {legacyUrl ? <TextLink label="Open original recipe" onPress={() => void Linking.openURL(legacyUrl).catch(() => undefined)} />
              : status === 'error' && <TextLink label="Try again" onPress={onRetry} />}
            <TextLink label="Find a recipe" onPress={() => router.replace('/cook-now')} />
          </>
        ) : null}
      </View>
    </Page>
  );
}
