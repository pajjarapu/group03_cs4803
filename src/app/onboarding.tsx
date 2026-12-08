import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PrimaryButton, TextLink } from '@/components/button';
import { Chip, ChipRow } from '@/components/chip';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { DIETARY, EQUIPMENT } from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { Preferences } from '@/types';

const TIMES = ['15 min', '30 min', '45 min', '60+'];
const SKILLS = ['Beginner', 'Comfortable', 'Confident'];
const GOALS = ['Cook more often', 'Save money', 'Use up food', 'Learn new dishes'];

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
    if (!ready || saving) return;
    setSaving(true);
    try {
      if (!await setPreferences(skip ? {} : draft, !edit)) return;
      if (edit) goBack();
      else router.replace('/pantry');
    } finally {
      setSaving(false);
    }
  };

  if (ready && !account && !state.demo) return <Redirect href="/" />;

  return (
    <Page
      scroll
      title={edit ? 'Preferences' : 'Kitchen setup'}
      onBack={goBack}
      headerRight={!edit && ready ? <TextLink label="Skip" onPress={() => void finish(true)} /> : undefined}
      footer={<PrimaryButton label={saving ? 'Saving…' : edit ? 'Save preferences' : 'Continue to pantry'} disabled={!ready || saving} onPress={() => void finish()} />}>
      <View style={{ gap: 22, borderRadius: Radius.xxl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 20 }}>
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
