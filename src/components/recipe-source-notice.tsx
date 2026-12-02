import { View } from 'react-native';

import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { useRecipeCatalog } from '@/store/recipe-catalog';

import { AppText } from './app-text';
import { TextLink } from './button';

/** A small status strip shown while recipes load from the Recipe API or when it is unreachable. */
export function RecipeSourceNotice() {
  const { colors } = useTheme();
  const { status, error, refresh } = useRecipeCatalog();

  if (status === 'ready') return null;

  return (
    <View
      style={{
        marginTop: 14,
        borderRadius: Radius.lg,
        padding: 12,
        backgroundColor: colors.surfaceAlt,
        gap: 6,
      }}>
      <AppText variant="small" color={colors.sub}>
        {status === 'loading'
          ? 'Loading recipes from recipeapi.io…'
          : `Recipes could not be loaded from recipeapi.io. ${error ?? ''}`.trim()}
      </AppText>
      {status === 'error' && <TextLink label="Try again" onPress={refresh} />}
    </View>
  );
}
