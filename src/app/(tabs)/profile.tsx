import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AchievementDetailModal } from '@/components/achievement-detail-modal';
import { HeaderIconButton } from '@/components/app-header';
import { AppText } from '@/components/app-text';
import { TextLink } from '@/components/button';
import { DishArt } from '@/components/dish-art';
import { Page } from '@/components/page';
import { SectionHeader } from '@/components/section-header';
import { TextField } from '@/components/text-field';
import { useToast } from '@/components/toast';
import { useSaveRecipe } from '@/hooks/use-save-recipe';
import { getAchievements, type Achievement } from '@/lib/achievements';
import { currentStreak, relativeDay } from '@/lib/dates';
import { useApp } from '@/store/app-store';
import { ME, useFeed } from '@/store/feed-store';
import { useProfile } from '@/store/profile-store';
import { useRecipeCatalog } from '@/store/recipe-catalog';
import { Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { state } = useApp();
  const { recipesById } = useRecipeCatalog();
  const { posts } = useFeed();
  const { name, photoUri, saved, setName, setPhoto } = useProfile();
  const { toggleSave } = useSaveRecipe();
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);

  const achievements = getAchievements(state);
  const sortedAchievements = [...achievements].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  const unlockedCount = achievements.filter(({ unlocked }) => unlocked).length;
  // Only meals with a dish photo: the recipe's photo first, then the user's own photo.
  const recent = state.history
    .map((entry) => ({ ...entry, image: entry.imageUrl ?? recipesById[entry.recipeId]?.imageUrl ?? entry.photoUri }))
    .filter((entry): entry is typeof entry & { image: string } => Boolean(entry.image))
    .slice(0, 8);
  const myPosts = posts.filter(({ author }) => author === ME);
  const openRecipe = (id: string) => router.push({ pathname: '/recipe/[id]', params: { id } });

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], quality: 0.7, selectionLimit: 1, allowsEditing: true, aspect: [1, 1],
      });
      if (!result.canceled && result.assets[0]) setPhoto(result.assets[0].uri);
    } catch {
      showToast('Photo library is not available on this device');
    }
  };

  const saveName = () => {
    setName(draftName);
    setEditingName(false);
  };

  return (
    <Page
      scroll
      title="Profile"
      headerRight={<HeaderIconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />}>
      <View style={styles.identity}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photoUri ? 'Change profile picture' : 'Add a profile picture'}
          onPress={pickPhoto}
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}>
          <View style={[styles.avatar, { backgroundColor: colors.surfaceAlt, borderColor: colors.line }]}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <AppText style={{ fontFamily: Fonts.bold, fontSize: 38, lineHeight: 46, color: colors.primary }}>
                {name.charAt(0).toUpperCase()}
              </AppText>
            )}
          </View>
          <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.bg }]}>
            <Ionicons name="camera" size={14} color={colors.onPrimary} />
          </View>
        </Pressable>

        {editingName ? (
          <TextField
            value={draftName}
            onChangeText={setDraftName}
            onSubmitEditing={saveName}
            onBlur={saveName}
            autoFocus
            maxLength={40}
            returnKeyType="done"
            accessibilityLabel="Display name"
            containerStyle={{ alignSelf: 'stretch' }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${name}. Edit display name.`}
            onPress={() => {
              setDraftName(name);
              setEditingName(true);
            }}
            hitSlop={8}
            style={styles.nameRow}>
            <AppText variant="heading">{name}</AppText>
            <Ionicons name="pencil" size={16} color={colors.sub} />
          </Pressable>
        )}

        <View style={styles.stats}>
          <Stat value={state.mealsCooked} label="Meals cooked" />
          <Stat value={currentStreak(state.cookedDays)} label="Day streak" />
          <Stat value={unlockedCount} label="Badges" />
        </View>
      </View>

      <Section
        title="Badges"
        right={<TextLink label="See progress" onPress={() => router.navigate('/progress')} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
          {sortedAchievements.map((achievement) => (
            <Pressable
              key={achievement.id}
              accessibilityRole="button"
              accessibilityLabel={`${achievement.name}. ${achievement.unlocked ? 'Unlocked' : 'Locked'}.`}
              onPress={() => setSelectedAchievement(achievement)}
              style={({ pressed }) => [styles.badge, { opacity: pressed ? 0.7 : achievement.unlocked ? 1 : 0.55 }]}>
              <View style={[styles.badgeIcon, achievement.unlocked
                ? { backgroundColor: colors.badgeBg }
                : { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.sub }]}>
                <Ionicons
                  name={achievement.unlocked ? achievement.icon : 'lock-closed'}
                  size={achievement.unlocked ? 24 : 18}
                  color={achievement.unlocked ? colors.badgeFg : colors.sub}
                />
              </View>
              <AppText variant="small" align="center" numberOfLines={2}
                style={{ fontFamily: achievement.unlocked ? Fonts.semibold : Fonts.medium }}>
                {achievement.name}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </Section>

      <Section title="Recently cooked">
        {recent.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {recent.map((entry) => (
              <Pressable
                key={entry.id}
                accessibilityRole="button"
                accessibilityLabel={`${entry.name}, ${relativeDay(entry.cookedAt)}`}
                onPress={() => openRecipe(entry.recipeId)}
                style={({ pressed }) => [styles.cooked, { opacity: pressed ? 0.7 : 1 }]}>
                <Image source={{ uri: entry.image }} style={[styles.cookedPhoto, { backgroundColor: colors.placeholder }]} contentFit="cover" transition={150} />
                <AppText variant="label" numberOfLines={2} style={{ fontFamily: Fonts.semibold }}>{entry.name}</AppText>
                <AppText variant="small" color={colors.sub}>{relativeDay(entry.cookedAt)}</AppText>
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <Empty text="Meals you cook will show up here." action="Find a recipe" onPress={() => router.navigate('/cook-now')} />
        )}
      </Section>

      <Section title="Saved recipes">
        {saved.length ? (
          <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            {saved.map((recipe, index) => (
              <View key={recipe.id} style={[styles.savedRow, index > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openRecipe(recipe.id)}
                  style={({ pressed }) => [styles.savedMain, { opacity: pressed ? 0.7 : 1 }]}>
                  <DishArt recipeId={recipe.id} imageUrl={recipe.imageUrl ?? recipesById[recipe.id]?.imageUrl} size={52} />
                  <AppText variant="item" numberOfLines={2} style={{ flex: 1 }}>{recipe.name}</AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${recipe.name} from saved`}
                  onPress={() => toggleSave(recipe)}
                  style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}>
                  <Ionicons name="bookmark" size={20} color={colors.primary} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : (
          <Empty text="Tap the bookmark on any recipe to save it here." action="Browse recipes" onPress={() => router.navigate('/cook-now')} />
        )}
      </Section>

      <Section title="Your posts">
        {myPosts.length ? (
          <View style={styles.grid}>
            {myPosts.map((post) => (
              <Pressable
                key={post.id}
                accessibilityRole="button"
                accessibilityLabel={`Your post of ${post.recipeName}`}
                onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
                style={({ pressed }) => [styles.gridItem, { backgroundColor: colors.placeholder, opacity: pressed ? 0.8 : 1 }]}>
                <Image source={{ uri: post.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              </Pressable>
            ))}
          </View>
        ) : (
          <Empty text="Meals you share to the feed will show up here." action="Share a meal" onPress={() => router.push('/share')} />
        )}
      </Section>

      <AchievementDetailModal achievement={selectedAchievement} onClose={() => setSelectedAchievement(null)} />
    </Page>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surfaceAlt }]}>
      <AppText style={{ fontFamily: Fonts.bold, fontSize: 22, lineHeight: 28 }}>{value}</AppText>
      <AppText variant="small" color={colors.sub}>{label}</AppText>
    </View>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 26, gap: 12 }}>
      <SectionHeader title={title} size="section" right={right} />
      {children}
    </View>
  );
}

function Empty({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <AppText variant="meta" color={colors.sub}>{text}</AppText>
      <TextLink label={action} onPress={onPress} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', gap: 12 },
  avatar: {
    width: 104, height: 104, borderRadius: 52, borderWidth: 1, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute', right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, borderWidth: 3,
    alignItems: 'center', justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  stats: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  stat: { flex: 1, borderRadius: Radius.lg, paddingVertical: 12, alignItems: 'center' },
  rail: { gap: 12, paddingRight: 24 },
  badge: { width: 84, alignItems: 'center', gap: 6 },
  badgeIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  cooked: { width: 128, gap: 4 },
  cookedPhoto: { width: 128, height: 128, borderRadius: 14 },
  list: { borderWidth: 1, borderRadius: Radius.xl, overflow: 'hidden' },
  savedRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10 },
  savedMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gridItem: { width: '32%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' },
  empty: { borderWidth: 1, borderRadius: Radius.xl, padding: 16, gap: 10 },
});
