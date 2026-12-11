import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PrimaryButton } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { TextField } from '@/components/text-field';
import { useToast } from '@/components/toast';
import { useApp } from '@/store/app-store';
import { useFeed } from '@/store/feed-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type RecipeOption = { id: string; name: string; imageUrl?: string };

export default function ShareScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { state } = useApp();
  const { recipes } = useRecipeCatalog();
  const { addPost } = useFeed();
  const [photoUri, setPhotoUri] = useState<string>();
  const [recipe, setRecipe] = useState<RecipeOption>();
  const [query, setQuery] = useState('');
  const [caption, setCaption] = useState('');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/feed'));

  const options = useMemo<RecipeOption[]>(() => {
    const search = query.trim().toLowerCase();
    if (search) {
      return recipes
        .filter(({ name }) => name.toLowerCase().includes(search))
        .slice(0, 6)
        .map(({ id, name, imageUrl }) => ({ id, name, imageUrl }));
    }
    // With no search, suggest what the user cooked recently, then fill from the catalog.
    const seen = new Set<string>();
    const recent: RecipeOption[] = [];
    for (const log of state.history) {
      if (seen.has(log.recipeId)) continue;
      seen.add(log.recipeId);
      const known = recipes.find(({ id }) => id === log.recipeId);
      recent.push({ id: log.recipeId, name: log.name, imageUrl: known?.imageUrl });
    }
    const fill = recipes.filter(({ id }) => !seen.has(id)).map(({ id, name, imageUrl }) => ({ id, name, imageUrl }));
    return [...recent, ...fill].slice(0, 5);
  }, [query, recipes, state.history]);

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, selectionLimit: 1 });
      if (!result.canceled && result.assets[0]) setPhotoUri(result.assets[0].uri);
    } catch {
      showToast('Photo library is not available on this device');
    }
  };

  const post = () => {
    if (!photoUri || !recipe) return;
    addPost({ photoUri, recipeId: recipe.id, recipeName: recipe.name, caption });
    showToast('Posted to your feed');
    goBack();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page scroll title="Share a meal" onBack={goBack} backLabel="Back to feed"
        footer={<PrimaryButton label="Post" disabled={!photoUri || !recipe} onPress={post} />}>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photoUri ? 'Change photo' : 'Add a photo of your meal'}
          onPress={pickPhoto}
          style={[styles.photo, {
            backgroundColor: colors.surfaceAlt,
            borderColor: photoUri ? colors.line : colors.sub,
            borderStyle: photoUri ? 'solid' : 'dashed',
          }]}>
          {photoUri ? (
            <>
              <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={styles.change}>
                <Ionicons name="camera" size={14} color="#FFFFFF" />
                <AppText variant="label" style={{ color: '#FFFFFF' }}>Change photo</AppText>
              </View>
            </>
          ) : (
            <>
              <Ionicons name="camera-outline" size={34} color={colors.sub} />
              <AppText variant="label" color={colors.sub}>Add a photo</AppText>
            </>
          )}
        </Pressable>

        <AppText variant="section" style={{ marginTop: 22 }}>Recipe</AppText>
        <TextField
          icon="search"
          placeholder="Search recipes"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          containerStyle={{ marginTop: 10 }}
        />
        <View style={{ marginTop: 6 }}>
          {options.map((option) => {
            const selected = recipe?.id === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setRecipe(option)}
                style={({ pressed }) => [styles.option, { borderBottomColor: colors.line, opacity: pressed ? 0.7 : 1 }]}>
                <DishArt recipeId={option.id} imageUrl={option.imageUrl} size={40} />
                <AppText variant="item" style={{ flex: 1 }} numberOfLines={2}>{option.name}</AppText>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={selected ? colors.primary : colors.line}
                />
              </Pressable>
            );
          })}
          {options.length === 0 && (
            <AppText variant="meta" color={colors.sub} style={{ paddingVertical: 12 }}>No recipes match that search.</AppText>
          )}
        </View>

        <AppText variant="section" style={{ marginTop: 22 }}>Caption</AppText>
        <TextField
          placeholder="Optional"
          value={caption}
          onChangeText={setCaption}
          multiline
          maxLength={280}
          containerStyle={{ marginTop: 10 }}
        />
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%', aspectRatio: 1, borderRadius: Radius.xxl, borderWidth: 1.5, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  change: {
    position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radius.pill, backgroundColor: 'rgba(20, 24, 21, 0.72)',
  },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth },
});
