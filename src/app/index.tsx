import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Wordmark } from '@/components/brand';
import { PrimaryButton, TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { TextField } from '@/components/text-field';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, startKitchen } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') {
        router.prefetch('/onboarding');
      }
    }, [router]),
  );

  const emailInvalid = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordMissing = password.trim().length === 0;
  const error = submitted && (
    emailInvalid ? 'Enter a valid email address.' : passwordMissing ? 'Enter a password.' : null
  );

  const signUp = () => {
    if (!ready) return;
    setSubmitted(true);
    if (emailInvalid || passwordMissing) return;
    setEmail('');
    setPassword('');
    setSubmitted(false);
    router.push('/onboarding');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page scroll topPadding={42} contentStyle={styles.page}>
        <Wordmark />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <AppText accessibilityRole="header" variant="title">Sign up</AppText>
          <AppText color={colors.sub}>Create a kitchen for your pantry, recipes, and cooking wins.</AppText>
          <AppText variant="meta" color={colors.sub} style={[styles.notice, { backgroundColor: colors.surfaceAlt }]}>
            Use a sample email and password for this prototype. Neither is saved.
          </AppText>
          <TextField
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            error={submitted && emailInvalid}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
          />
          <TextField
            label="Password"
            placeholder="Sample password"
            value={password}
            onChangeText={setPassword}
            error={submitted && passwordMissing}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={signUp}
          />
          {error && <AppText accessibilityRole="alert" color={colors.accent} variant="meta">{error}</AppText>}
          <PrimaryButton label="Sign up" disabled={!ready} onPress={signUp} />
        </View>
        {ready && (
          <TextLink
            label={state.started ? 'Open my kitchen' : 'Try the demo'}
            onPress={() => {
              if (!state.started) startKitchen(true);
              router.replace('/home');
            }}
            style={styles.alternate}
          />
        )}
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { maxWidth: 480, gap: 24 },
  card: { borderWidth: 1, borderRadius: Radius.xxl, padding: 20, gap: 14 },
  notice: { padding: 10, borderRadius: Radius.md },
  alternate: { alignSelf: 'center', paddingVertical: 8 },
});
