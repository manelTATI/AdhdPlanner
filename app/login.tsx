// Login: shown before the Welcome guide when nobody is logged in. Email magic link, no password.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { sendMagicLink, useAuth } from '@/data/auth';
import { magicLinkRedirectUrl } from '@/lib/authLinks';
import { colors, font } from '@/theme';

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const signedIn = useAuth((s) => s.session != null);
  const setLocalOnly = useAuth((s) => s.setLocalOnly);
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  // Logged in (from the magic link): on to the app.
  useEffect(() => {
    if (signedIn) router.replace('/');
  }, [signedIn]);

  const send = async () => {
    if (!looksLikeEmail(email) || state === 'sending') return;
    setState('sending');
    setState((await sendMagicLink(email, magicLinkRedirectUrl())) ? 'sent' : 'error');
  };

  const skip = () => {
    setLocalOnly(true);
    router.replace('/');
  };

  return (
    <View style={styles.screen}>
      <MovingBackground />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 }]}
      >
        <MochiAvatar size={128} circle={150} style={styles.glow} />
        <Text style={styles.title} accessibilityRole="header">
          Welcome to your calm todo 🌱
        </Text>
        <Text style={styles.subtitle}>Log in so your tasks follow you on phone and laptop.</Text>

        {state === 'sent' ? (
          <View style={styles.form}>
            <Text style={styles.sent} accessibilityLiveRegion="polite">
              Check your email 💌 The link logs you in.
            </Text>
            <SecondaryButton title="Use another email" onPress={() => setState('idle')} />
          </View>
        ) : (
          <View style={styles.form}>
            <TextInput
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (state === 'error') setState('idle');
              }}
              onSubmitEditing={send}
              placeholder="Your email"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Your email"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              inputMode="email"
              textContentType="emailAddress"
              returnKeyType="send"
              maxLength={254}
              style={styles.input}
            />
            <PrimaryButton
              title={state === 'sending' ? 'Sending…' : 'Send me a magic link'}
              onPress={send}
              disabled={!looksLikeEmail(email) || state === 'sending'}
            />
            {state === 'error' && (
              <Text style={styles.gentle} accessibilityLiveRegion="polite">
                Hmm, that didn&apos;t work. Try again in a moment?
              </Text>
            )}
          </View>
        )}

        <Pressable onPress={skip} accessibilityRole="button" hitSlop={8} style={styles.skip}>
          <Text style={styles.skipText}>Continue without an account</Text>
        </Pressable>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  glow: { boxShadow: '0px 0px 60px rgba(242,166,90,0.45)', marginBottom: 10 },
  title: { fontFamily: font[800], fontSize: 28, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: font[400], fontSize: 16, color: colors.textSoft, textAlign: 'center', maxWidth: 300 },
  form: { alignSelf: 'stretch', gap: 12, marginTop: 14 },
  input: {
    height: 56,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontFamily: font[600],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  sent: { fontFamily: font[700], fontSize: 17, color: colors.text, textAlign: 'center', marginBottom: 4 },
  gentle: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center' },
  skip: { minHeight: 44, justifyContent: 'center', marginTop: 6 },
  skipText: { fontFamily: font[700], fontSize: 14, color: colors.textSoft, textDecorationLine: 'underline' },
});
