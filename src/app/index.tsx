import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { PrimaryButton, TextLink } from '@/components/button';
import { Page } from '@/components/page';
import { TextField } from '@/components/text-field';
import { useApp } from '@/store/app-store';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export default function SignUpScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { state, ready, account, authenticate, startDemo } = useApp();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string>();
  const signingUp = mode === 'signup';
  const label = signingUp ? 'Sign up' : 'Sign in';

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') {
        router.prefetch('/onboarding');
      }
    }, [router]),
  );

  const emailInvalid = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordMissing = !password.length;
  const passwordShort = signingUp && password.length < 8;
  const error = (submitted && (
    emailInvalid ? 'Enter a valid email address.' : passwordMissing ? 'Enter a password.'
      : passwordShort ? 'Use at least 8 characters for your password.' : null
  )) || requestError;

  const submit = async () => {
    if (!ready || busy) return;
    setSubmitted(true);
    setRequestError(undefined);
    if (emailInvalid || passwordMissing || passwordShort) return;
    setBusy(true);
    try {
      await authenticate(mode, email, password);
      setPassword('');
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Could not connect to Stoveside.');
    } finally {
      setBusy(false);
    }
  };

  if (ready && account) return <Redirect href={state.started ? '/home' : '/onboarding'} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page scroll title={label} contentStyle={styles.page}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <TextField
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(value) => { setEmail(value); setRequestError(undefined); }}
            error={submitted && emailInvalid}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
          />
          <TextField
            label="Password"
            placeholder={signingUp ? 'At least 8 characters' : 'Your password'}
            value={password}
            onChangeText={(value) => { setPassword(value); setRequestError(undefined); }}
            error={submitted && (passwordMissing || passwordShort)}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            maxLength={128}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          {error && <AppText accessibilityRole="alert" color={colors.accent} variant="meta">{error}</AppText>}
          <PrimaryButton label={busy ? 'Please wait…' : label} disabled={!ready || busy} onPress={submit} />
          <TextLink label={signingUp ? 'Already have an account? Sign in' : 'Create an account'} onPress={() => {
            if (busy) return;
            setMode(signingUp ? 'login' : 'signup');
            setSubmitted(false);
            setRequestError(undefined);
            setPassword('');
          }} style={{ alignSelf: 'center' }} />
        </View>
        {ready && (
          <TextLink
            label={state.started ? 'Open my kitchen' : 'Try the demo'}
            onPress={() => {
              if (busy) return;
              startDemo();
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
  alternate: { alignSelf: 'center', paddingVertical: 8 },
});
