import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { OutlineButton, PrimaryButton, TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { SegmentedControl } from '@/components/segmented-control';
import { EQUIPMENT } from '@/lib/kitchen';
import { useApp } from '@/store/app-store';
import { setAppearance, type Appearance } from '@/theme/appearance';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, appearance } = useTheme();
  const { state, account, resetApp, signOut, startKitchen } = useApp();
  const [confirm, setConfirm] = useState<'clear' | 'reset-demo' | null>(null);
  const [saving, setSaving] = useState(false);
  const { prefs } = state;
  const equipment = prefs.equipment === undefined
    ? 'Any equipment'
    : EQUIPMENT.filter(({ id }) => prefs.equipment?.includes(id)).map(({ label }) => label).join(', ') || 'No cooking equipment';

  return (
    <Page scroll topPadding={22}>
      <AppText accessibilityRole="header" variant="display">Kitchen settings</AppText>
      <View style={{ gap: 12, padding: 18, borderRadius: Radius.xxl, borderWidth: 1, marginTop: 18, backgroundColor: colors.surface, borderColor: colors.line }}>
        <AppText variant="heading">Appearance</AppText>
        <SegmentedControl<Appearance>
          options={[
            { label: 'System', value: 'system' },
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
          ]}
          value={appearance}
          onChange={setAppearance}
        />
      </View>
      <View style={{ gap: 12, padding: 18, borderRadius: Radius.xxl, borderWidth: 1, marginTop: 14, backgroundColor: colors.surface, borderColor: colors.line }}>
        <AppText variant="heading">Cooking preferences</AppText>
        <AppText color={colors.sub}>Time per meal · {prefs.time}</AppText>
        <AppText color={colors.sub}>Equipment · {equipment}</AppText>
        <AppText color={colors.sub}>Dietary preferences · {prefs.dietary.join(', ') || 'None'}</AppText>
        <AppText color={colors.sub}>Cooking skill · {prefs.skill}</AppText>
        <AppText color={colors.sub}>Goals · {prefs.goals.join(', ') || 'None'}</AppText>
        <TextLink label="Edit cooking preferences" onPress={() => router.push('/onboarding?edit=1')} />
      </View>
      <View style={{ gap: 12, padding: 18, borderRadius: Radius.xxl, borderWidth: 1, marginTop: 14, backgroundColor: colors.surface, borderColor: colors.line }}>
        <AppText variant="heading">Pantry</AppText>
        <TextLink label={`Open pantry (${state.pantry.length})`} onPress={() => router.navigate('/pantry')} />
      </View>
      <View style={{ gap: 12, padding: 18, borderRadius: Radius.xxl, borderWidth: 1, marginTop: 14, backgroundColor: colors.surface, borderColor: colors.line }}>
        <AppText variant="heading">{state.demo ? 'Demo kitchen' : 'Your kitchen data'}</AppText>
        {account && <AppText color={colors.sub}>{account.email}</AppText>}
        {confirm ? (
          <>
            <AppText color={colors.accent}>
              {confirm === 'reset-demo'
                ? 'This replaces your current demo pantry, preferences, and meal history with sample data.'
                : 'This clears the current pantry, preferences, and meal history.'}
            </AppText>
            <PrimaryButton label={confirm === 'reset-demo' ? 'Reset demo data' : 'Clear kitchen'} disabled={saving} onPress={async () => {
              if (confirm === 'reset-demo') {
                startKitchen(true);
                setConfirm(null);
              } else {
                setSaving(true);
                const reset = await resetApp();
                setSaving(false);
                if (reset) router.replace(account ? '/onboarding' : '/');
              }
            }} />
            <TextLink label="Cancel" onPress={() => setConfirm(null)} />
          </>
        ) : (
          <>
            {state.demo && <OutlineButton label="Reset demo data" onPress={() => setConfirm('reset-demo')} />}
            <OutlineButton label={state.demo ? 'Leave demo and start fresh' : 'Reset kitchen'} onPress={() => setConfirm('clear')} />
          </>
        )}
      </View>
      <TextLink label={account ? 'Sign out' : 'Back to sign-up'} disabled={saving} onPress={async () => {
        if (account) {
          setSaving(true);
          const signedOut = await signOut();
          setSaving(false);
          if (!signedOut) return;
        }
        router.replace('/');
      }} style={{ alignSelf: 'center', marginTop: 20 }} />
    </Page>
  );
}
