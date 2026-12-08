import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AchievementDetailModal } from '@/components/achievement-detail-modal';
import { AppText } from '@/components/app-text';
import { TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { DishArt } from '@/components/dish-art';
import { SectionHeader } from '@/components/section-header';
import { getAchievements, type Achievement } from '@/lib/achievements';
import { currentStreak, lastSevenDays, relativeDay, starString } from '@/lib/dates';
import { useApp } from '@/store/app-store';
import { photoSource } from '@/lib/stoveside-api';
import { Brand, Fonts, Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function ProgressScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, token } = useApp();
  const [showHistory, setShowHistory] = useState(false);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);

  const week = lastSevenDays(state.cookedDays);
  const achievements = getAchievements(state);
  const achievementRows = Array.from({ length: Math.ceil(achievements.length / 3) }, (_, index) =>
    achievements.slice(index * 3, index * 3 + 3));
  const unlockedCount = achievements.filter((achievement) => achievement.unlocked).length;
  const history = showHistory ? state.history : state.history.slice(0, 2);

  return (
    <Page scroll title="Progress">

      <View style={[styles.hero, { backgroundColor: Brand.yolk }]}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <AppText
              style={{
                fontFamily: Fonts.extrabold,
                fontSize: 48,
                lineHeight: 54,
                color: Brand.ink,
              }}>
              {currentStreak(state.cookedDays)}
            </AppText>
            <AppText variant="sub" color={Brand.ink}>
              day cooking streak
            </AppText>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <AppText variant="meta" color={Brand.ink}>
              Best: {state.bestStreak} {state.bestStreak === 1 ? 'day' : 'days'}
            </AppText>
            <AppText
              variant="meta"
              style={{ fontFamily: Fonts.semibold, color: Brand.ink }}>
              {week.filter((day) => day.cooked).length} of the last 7 days cooked
            </AppText>
          </View>
        </View>

        <View style={styles.heroBottom}>
          <View style={styles.heroDots} accessible accessibilityLabel="Cooking activity for the last seven days">
            {week.map((day) => (
              <View
                key={day.key}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: day.cooked ? Brand.ink : 'transparent',
                  borderWidth: day.cooked ? 0 : 1.5,
                  borderColor: Brand.ink,
                }}
              />
            ))}
          </View>
          <AppText variant="small" color={Brand.ink}>
            Last 7 days
          </AppText>
        </View>
      </View>

      <View style={styles.statsRow}>
        <StatCard value={String(state.mealsCooked)} label="Meals cooked" />
        <StatCard value={String(state.recipesTried)} label="Recipes tried" />
        <StatCard value={state.ratingsCount ? state.avgRating.toFixed(1) : "—"} label="Avg rating" />
      </View>

      <View style={{ marginTop: 26 }}>
        <SectionHeader
          title="Achievements"
          size="section"
          right={
            <AppText variant="meta" color={colors.sub}>
              {unlockedCount} of {achievements.length}
            </AppText>
          }
        />
      </View>

      <View style={{ marginTop: 14, gap: 12 }}>
        {achievementRows.map((row) => (
          <View key={row[0].id} style={styles.gridRow}>
            {row.map((achievement) => (
              <AchievementTile
                key={achievement.id}
                achievement={achievement}
                onPress={() => setSelectedAchievement(achievement)}
              />
            ))}
            {row.length < 3 && <View style={{ flex: 3 - row.length }} />}
          </View>
        ))}
      </View>

      <View style={{ marginTop: 26 }}>
        <SectionHeader
          title="Recent cooks"
          size="section"
          right={
            state.history.length > 2 ? (
              <TextLink
                label={showHistory ? 'Show less' : 'See history'}
                onPress={() => setShowHistory((prev) => !prev)}
              />
            ) : undefined
          }
        />
      </View>

      <View style={{ marginTop: 10 }}>
        {history.map((entry) => (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            onPress={() => router.push(`/recipe/${entry.recipeId}`)}
            style={({ pressed }) => [styles.historyRow, { opacity: pressed ? 0.7 : 1 }]}>
            {entry.photoUri ? (
              <Image
                source={photoSource(entry.photoUri, token)}
                style={{ width: 44, height: 44, borderRadius: 8 }}
                contentFit="cover"
              />
            ) : (
              <DishArt recipeId={entry.recipeId} imageUrl={entry.imageUrl} size={44} />
            )}
            <View style={{ flex: 1 }}>
              <AppText variant="cardTitle">{entry.name}</AppText>
              <AppText variant="small" color={colors.sub}>
                {relativeDay(entry.cookedAt)}{entry.rating > 0 ? ` · ${starString(entry.rating)}` : ""}
              </AppText>
            </View>
          </Pressable>
        ))}

        {history.length === 0 && (
          <AppText variant="meta" color={colors.sub}>
            Your cooked meals will show up here.
          </AppText>
        )}
      </View>

      <AchievementDetailModal
        achievement={selectedAchievement}
        onClose={() => setSelectedAchievement(null)}
      />
    </Page>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.surfaceAlt }]}>
      <AppText style={{ fontFamily: Fonts.bold, fontSize: 22, lineHeight: 28 }}>{value}</AppText>
      <AppText variant="small" color={colors.sub}>
        {label}
      </AppText>
    </View>
  );
}

function AchievementTile({
  achievement,
  onPress,
}: {
  achievement: Achievement;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { unlocked } = achievement;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${achievement.name}. ${unlocked ? 'Unlocked' : achievement.progress ? `Progress ${achievement.progress}` : 'Locked'}. Tap for details.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { borderColor: colors.line, backgroundColor: colors.surface },
        pressed && { opacity: 0.7 },
      ]}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: unlocked ? colors.badgeBg : 'transparent',
          borderWidth: unlocked ? 0 : 1.5,
          borderStyle: unlocked ? 'solid' : 'dashed',
          borderColor: colors.sub,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Ionicons
          name={unlocked ? achievement.icon : 'lock-closed'}
          size={unlocked ? 20 : 16}
          color={unlocked ? colors.badgeFg : colors.sub}
        />
      </View>
      <AppText
        variant="small"
        align="center"
        style={{
          fontFamily: unlocked ? Fonts.semibold : Fonts.medium,
          color: unlocked ? colors.fg : colors.sub,
        }}>
        {achievement.name}
      </AppText>
      {!unlocked && achievement.progress && (
        <AppText variant="badge" color={colors.sub} style={{ marginTop: -4 }}>
          {achievement.progress}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 20,
    padding: 20,
    gap: 20,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroDots: {
    flexDirection: 'row',
    gap: 10,
  },
  statsRow: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    height: 76,
    borderRadius: Radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'space-between',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  tile: {
    flex: 1,
    height: 108,
    borderRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 10,
    gap: 8,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
  },
});
