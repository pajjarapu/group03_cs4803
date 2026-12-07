import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Wordmark } from '@/components/brand';
import { BackButton, PrimaryButton, TextLink } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { DIETARY, EQUIPMENT, GOALS, SKILLS, TIMES } from '@/lib/cooking-preferences';
import { apiEnabled } from '@/lib/kitchen-api';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { Preferences } from '@/types';

function toggleChoice(values: string[], label: string) {
  return values.includes(label) ? values.filter((item) => item !== label) : [...values, label];
}

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, account, setPreferences } = useApp();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [draft, setDraft] = useState<Partial<Preferences>>({});
  const [saving, setSaving] = useState(false);
  const prefs = { ...state.prefs, ...draft };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(edit ? '/home' : '/');
  };

  const finish = async (skip = false) => {
    if (saving) return;
    setSaving(true);
    const saved = await setPreferences(skip ? {} : draft, !edit);
    setSaving(false);
    if (!saved) return;
    if (edit) goBack();
    else router.replace('/pantry');
  };

  if (apiEnabled && ready && !account && !state.started) return <Redirect href="/" />;

  return (
    <Page scroll topPadding={26} footer={<PrimaryButton label={edit ? 'Save preferences' : 'Continue to pantry'} disabled={!ready || saving} onPress={() => void finish()} />}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginBottom: 25 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton onPress={goBack} />
          <Wordmark />
        </View>
        {!edit && ready && <TextLink label="Skip" disabled={saving} onPress={() => void finish(true)} />}
      </View>
      <AppText accessibilityRole="header" variant="display">{edit ? 'Cooking preferences' : 'Set up your kitchen'}</AppText>
      <View style={{ gap: 22, marginTop: 22, borderRadius: Radius.xxl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 20 }}>
        <View style={{ gap: 9 }}>
          <AppText variant="section">How much time do you usually have?</AppText>
          <SegmentedControl options={TIMES.map((label) => ({ label, value: label }))} value={prefs.time}
            onChange={(time) => setDraft((prev) => ({ ...prev, time }))} />
        </View>
        <View style={{ gap: 9 }}>
          <AppText variant="section">What can you cook with?</AppText>
          <ChipRow>
            {EQUIPMENT.map(({ id, label }) => (
              <Chip key={id} label={label} selected={prefs.equipment?.includes(id)} onPress={() =>
                setDraft((prev) => ({
                  ...prev, equipment: prefs.equipment?.includes(id)
                    ? prefs.equipment.filter((item) => item !== id) : [...(prefs.equipment ?? []), id],
                }))
              } />
            ))}
            <Chip label="Any equipment" selected={prefs.equipment === undefined}
              onPress={() => setDraft((prev) => ({ ...prev, equipment: undefined }))} />
            <Chip label="No cooking equipment" selected={prefs.equipment?.length === 0}
              onPress={() => setDraft((prev) => ({ ...prev, equipment: [] }))} />
          </ChipRow>
        </View>
        <View style={{ gap: 9 }}>
          <AppText variant="section">Dietary preferences</AppText>
          <ChipRow>
            {DIETARY.map((label) => (
              <Chip key={label} label={label} selected={label === 'None' ? prefs.dietary.length === 0 : prefs.dietary.includes(label)} onPress={() =>
                setDraft((prev) => ({
                  ...prev, dietary: label === 'None' ? [] : toggleChoice(prefs.dietary, label),
                }))
              } />
            ))}
          </ChipRow>
        </View>
        <View style={{ gap: 9 }}>
          <AppText variant="section">Cooking skill</AppText>
          <SegmentedControl options={SKILLS.map((label) => ({ label, value: label }))} value={prefs.skill}
            onChange={(skill) => setDraft((prev) => ({ ...prev, skill }))} />
        </View>
        <View style={{ gap: 9 }}>
          <AppText variant="section">Your goals</AppText>
          <ChipRow>
            {GOALS.map((label) => (
              <Chip key={label} label={label} selected={prefs.goals.includes(label)} onPress={() =>
                setDraft((prev) => ({ ...prev, goals: toggleChoice(prefs.goals, label) }))
              } />
            ))}
          </ChipRow>
        </View>
      </View>
    </Page>
  );
}
