import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isOnePan } from '@/lib/kitchen';
import { ingredientName } from '@/lib/pantry';
import { newOperationId } from '@/lib/stoveside-api';
import { useApp } from '@/store/app-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { PantryUpdate, Recipe } from '@/types';

import { useAnimatedValue } from '@/lib/use-animated-value';

import { AppText } from './app-text';
import { PrimaryButton, TextLink } from './button';
import { SegmentedControl } from './segmented-control';
import { StarRating } from './star-rating';
import { useToast } from './toast';

const DEDUCTION_OPTIONS: { label: string; value: PantryUpdate }[] = [
  { label: 'Used up', value: 'used' },
  { label: 'Low', value: 'low' },
  { label: 'Have', value: 'have' },
];

async function webPhotoJpeg(uri: string) {
  const image = document.createElement('img');
  image.src = uri;
  await image.decode();
  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not resize this photo.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75).split(',')[1];
}

export function LogMealSheet() {
  const { state, closeLogMeal } = useApp();
  const { recipesById } = useRecipeCatalog();
  const recipeId = state.logSheetRecipeId;
  const recipe = recipeId ? recipesById[recipeId] : undefined;

  if (!recipe) return null;

  return <LogMealContent key={recipe.id} recipe={recipe} onClosed={closeLogMeal} />;
}

function LogMealContent({ recipe, onClosed }: { recipe: Recipe; onClosed: () => void }) {
  const { state, account, logMeal } = useApp();
  const { showToast } = useToast();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const recipeId = recipe.id;

  const [photoUri, setPhotoUri] = useState<string | undefined>();
  const [photo, setPhoto] = useState<string>();
  const [rating, setRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const [updates, setUpdates] = useState<Record<string, PantryUpdate>>(() => {
    const initial: Record<string, PantryUpdate> = {};
    recipe.ingredients.forEach((ingredient) => {
      const pantryItem = state.pantry.find((item) => item.id === ingredient.id);
      if (!pantryItem) return;
      initial[ingredient.id] = pantryItem.status;
    });
    return initial;
  });

  const translateY = useAnimatedValue(height);
  const scrimOpacity = useAnimatedValue(0);
  const closing = useRef(false);
  const submitting = useRef(false);
  const operation = useRef<string>(undefined);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(scrimOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [scrimOpacity, translateY]);

  const dismiss = useCallback(
    (after?: () => void) => {
      if (closing.current || submitting.current) return;
      closing.current = true;
      Animated.parallel([
        Animated.timing(scrimOpacity, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: height,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;
        onClosed();
        after?.();
      });
    },
    [height, onClosed, scrimOpacity, translateY],
  );

  const pickPhoto = async () => {
    if (submitting.current) return;
    if (photoUri) {
      setPhotoUri(undefined);
      setPhoto(undefined);
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: Boolean(account) && Platform.OS !== 'web',
        selectionLimit: 1,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (account) {
          const jpeg = Platform.OS === 'web' ? await webPhotoJpeg(asset.uri) : asset.base64;
          if (!jpeg || jpeg.length > Math.ceil(2 * 1024 * 1024 / 3) * 4) {
            showToast('Choose a photo under 2 MB.');
            return;
          }
          setPhoto(jpeg);
        }
        setPhotoUri(asset.uri);
      }
    } catch {
      showToast('Photo library is not available on this device');
    }
  };

  const submit = async (skipFeedback = false) => {
    if (submitting.current || closing.current) return;
    submitting.current = true;
    setSaving(true);
    setFailed(false);
    operation.current ??= newOperationId();
    let saved = false;
    try {
      saved = await logMeal({
        recipeId,
        recipeName: recipe.name,
        recipeImageUrl: recipe.imageUrl,
        onePan: isOnePan(recipe),
        updates: Object.entries(updates).map(([ingredientId, status]) => ({
          ingredientId,
          status,
        })),
        rating: skipFeedback ? 0 : rating,
        photoUri: skipFeedback || account ? undefined : photoUri,
      }, operation.current, skipFeedback ? undefined : photo);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
    if (saved) dismiss(() => router.navigate('/progress'));
    else setFailed(true);
  };

  const deductionRows = recipe.ingredients
    .map((ingredient) => ({
      ingredient,
      pantryItem: state.pantry.find((item) => item.id === ingredient.id),
    }))
    .filter((row) => row.pantryItem);

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => dismiss()}>
      <View style={styles.fill}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: scrimOpacity }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={StyleSheet.absoluteFill}
          onPress={() => dismiss()}
        />

        <Animated.View
          style={{
            maxHeight: '88%',
            width: '100%',
            maxWidth: 600,
            alignSelf: 'center',
            backgroundColor: colors.bg,
            borderTopLeftRadius: Radius.sheet,
            borderTopRightRadius: Radius.sheet,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 12),
            paddingHorizontal: 24,
            transform: [{ translateY }],
          }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss sheet"
            onPress={() => dismiss()}
            style={styles.handleHit}>
            <View style={[styles.handle, { backgroundColor: colors.line }]} />
          </Pressable>

          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled">
            <AppText variant="subheading">Nice work, chef!</AppText>

            <AppText variant="item" weight="semibold" style={styles.sectionTitle}>
              Pantry update
            </AppText>

            <View style={{ gap: 0 }}>
              {deductionRows.map(({ ingredient, pantryItem }) => (
                <View key={ingredient.id} style={{ paddingVertical: 12 }}>
                  <View style={styles.deductionRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="sub" style={{ fontFamily: Fonts.medium }}>
                        {ingredientName(ingredient)}
                      </AppText>
                      <AppText variant="small" color={colors.sub}>
                        Used: {ingredient.amount}
                        {pantryItem?.status === 'low' ? ' · running low' : ''}
                      </AppText>
                    </View>
                    <View style={{ width: 186 }}>
                      <SegmentedControl
                        size="sm"
                        options={DEDUCTION_OPTIONS}
                        value={updates[ingredient.id] ?? 'have'}
                        onChange={(value) =>
                          setUpdates((prev) => ({ ...prev, [ingredient.id]: value }))
                        }
                      />
                    </View>
                  </View>
                  <View style={[styles.divider, { backgroundColor: colors.line }]} />
                </View>
              ))}
              {deductionRows.length === 0 && (
                <AppText variant="meta" color={colors.sub}>
                  Nothing in this recipe comes out of your pantry.
                </AppText>
              )}
            </View>

            <View style={styles.feedbackRow}>
              <AppText variant="item" weight="semibold">
                How did it go?
              </AppText>
              <AppText variant="meta" color={colors.sub}>
                (optional)
              </AppText>
            </View>

            <View style={{ marginTop: 8, marginBottom: 16 }}>
              <StarRating value={rating} onChange={setRating} />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={photoUri ? 'Remove photo' : 'Add a photo of your dish'}
              onPress={pickPhoto}
              style={[
                styles.dropzone,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: photoUri ? colors.fg : colors.sub,
                  borderStyle: photoUri ? 'solid' : 'dashed',
                },
              ]}>
              {photoUri ? (
                <>
                  <Image
                    source={{ uri: photoUri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
                  <AppText
                    variant="label"
                    style={{ color: '#FFFFFF', fontFamily: Fonts.medium }}>
                    Photo added · tap to remove
                  </AppText>
                </>
              ) : (
                <>
                  <View
                    style={{
                      width: 28,
                      height: 22,
                      borderRadius: 5,
                      borderWidth: 1.5,
                      borderColor: colors.sub,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <View
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 5,
                        borderWidth: 1.5,
                        borderColor: colors.sub,
                      }}
                    />
                  </View>
                  <AppText variant="label" color={colors.sub}>
                    Add a photo of your dish
                  </AppText>
                </>
              )}
            </Pressable>

          </ScrollView>

          <View style={{ paddingTop: 16, gap: 12 }}>
            {failed && <AppText accessibilityRole="alert" color={colors.accent}>Could not confirm your meal was saved. Try again.</AppText>}
            <PrimaryButton label={saving ? 'Saving…' : failed ? 'Retry saving' : 'Log Meal'} disabled={saving} onPress={() => void submit()} />
            <TextLink label="Skip feedback & log" onPress={() => void submit(true)} style={{ alignSelf: 'center', paddingVertical: 4 }} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  handleHit: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 40,
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: 3,
  },
  sectionTitle: {
    marginTop: 24,
    marginBottom: 4,
  },
  deductionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divider: {
    height: 1,
    marginTop: 12,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 16,
  },
  dropzone: {
    height: 84,
    borderRadius: Radius.lg,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
});
