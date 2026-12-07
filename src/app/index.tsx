import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Wordmark } from '@/components/brand';
import { PrimaryButton, TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { TextField } from '@/components/text-field';
import { apiEnabled } from '@/lib/kitchen-api';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, account, startupError, authenticate, retryConnection, startKitchen } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState('');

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
    emailInvalid ? 'Enter a valid email address.' : passwordMissing ? 'Enter a password.' : authError || null
  );

  const signUp = async () => {
    if (!ready || busy) return;
    setSubmitted(true);
    setAuthError('');
    if (emailInvalid || passwordMissing) return;
    setBusy(true);
    try {
      const kitchen = apiEnabled ? await authenticate(signingIn ? 'login' : 'signup', email.trim(), password) : null;
      setEmail('');
      setPassword('');
      setSubmitted(false);
      router.push(kitchen?.onboardingComplete ? '/home' : '/onboarding');
    } catch (failure) {
      setAuthError(failure instanceof Error ? failure.message : 'Could not open your kitchen. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const title = signingIn ? 'Sign in' : 'Sign up';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page scroll topPadding={42} contentStyle={styles.page}>
        <Wordmark />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <AppText accessibilityRole="header" variant="title">{account ? 'Your kitchen' : title}</AppText>
          {account ? (
            <PrimaryButton label={state.started ? 'Open my kitchen' : 'Finish setting up'} onPress={() =>
              router.replace(state.started ? '/home' : '/onboarding')} />
          ) : (
            <>
              {!signingIn && <AppText color={colors.sub}>Create a kitchen for your pantry, recipes, and cooking wins.</AppText>}
              {!apiEnabled && (
                <AppText variant="meta" color={colors.sub} style={[styles.notice, { backgroundColor: colors.surfaceAlt }]}>
                  Use a sample email and password for this prototype. Neither is saved.
                </AppText>
              )}
              {startupError && (
                <>
                  <AppText accessibilityRole="alert" color={colors.accent}>{startupError}</AppText>
                  <TextLink label="Retry connection" disabled={!ready || busy} onPress={() => void retryConnection()} />
                </>
              )}
              <TextField
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChangeText={(value) => { setEmail(value); setAuthError(''); }}
                error={submitted && emailInvalid}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="next"
              />
              <TextField
                label="Password"
                placeholder={apiEnabled ? 'Password' : 'Sample password'}
                value={password}
                onChangeText={(value) => { setPassword(value); setAuthError(''); }}
                error={submitted && passwordMissing}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="off"
                returnKeyType="done"
                onSubmitEditing={signUp}
              />
              {error && <AppText accessibilityRole="alert" color={colors.accent} variant="meta">{error}</AppText>}
              <PrimaryButton label={busy ? 'Connecting…' : title} disabled={!ready || busy} onPress={signUp} />
              {apiEnabled && (
                <TextLink label={signingIn ? 'Create an account' : 'Already have an account? Sign in'} disabled={busy} onPress={() => {
                  setSigningIn(!signingIn);
                  setSubmitted(false);
                  setAuthError('');
                }} />
              )}
            </>
          )}
        </View>
        {ready && !account && !busy && (
          <TextLink
            label={state.started ? (apiEnabled ? 'Open local kitchen' : 'Open my kitchen') : 'Try the demo'}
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
