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
  onBack?: () => void;
  backLabel?: string;
};

export function RecipeLoadState({
  failed,
  status,
  error,
  onRetry,
  onBack,
  backLabel,
}: RecipeLoadStateProps) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Page
      title={failed ? 'Recipe not found' : 'Loading recipe'}
      onBack={onBack}
      backLabel={backLabel}>
      <View style={{ gap: 12 }}>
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
