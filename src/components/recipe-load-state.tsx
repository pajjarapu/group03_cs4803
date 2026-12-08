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
  onRetry: () => void;
};

export function RecipeLoadState({ failed, status, error, onRetry }: RecipeLoadStateProps) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Page topPadding={22}>
      <View style={{ gap: 8 }}>
        <AppText accessibilityRole="header" variant="display">
          {failed ? 'Recipe not found' : 'Loading recipe…'}
        </AppText>
        <AppText color={colors.sub}>
          {failed
            ? status === 'error'
              ? `TheMealDB could not be reached. ${error ?? ''}`.trim()
              : 'This recipe is no longer available from TheMealDB.'
            : 'Fetching the ingredients and method from TheMealDB.'}
        </AppText>
        {failed ? (
          <>
            <TextLink label="Try again" onPress={onRetry} />
            <TextLink label="Find a recipe" onPress={() => router.replace('/cook-now')} />
          </>
        ) : null}
      </View>
    </Page>
  );
}
