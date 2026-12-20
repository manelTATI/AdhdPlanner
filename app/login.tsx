// Login: shown before the Welcome guide when nobody is logged in. Email and password, no confirmation email.
// Two tabs, "I'm new" and "I have an account", each with one button, so nobody presses the wrong one.
import { router } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { ResetPassword } from '@/components/ResetPassword';
import { PrimaryButton } from '@/components/ui';
import { createAccount, logIn, MIN_PASSWORD, useAuth } from '@/data/auth';
import { colors, font } from '@/theme';

type Mode = 'new' | 'have';
const TABS: { mode: Mode; label: string }[] = [
  { mode: 'new', label: "I'm new" },
  { mode: 'have', label: 'I have an account' },
];

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const signedIn = useAuth((s) => s.session != null);
  const setLocalOnly = useAuth((s) => s.setLocalOnly);
  const [mode, setMode] = useState<Mode>(() => (useAuth.getState().hadAccount ? 'have' : 'new'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  // Logged in: on to the app. (The reset code also logs you in: stay here until the new password is saved.)
  useEffect(() => {
    if (signedIn && !forgot) router.replace('/');
  }, [signedIn, forgot]);

  const submit = async () => {
    if (busy) return;
    if (!looksLikeEmail(email)) return setMessage('Type your email first, like name@example.com.');
    if (!password) return setMessage('Now type your password.');
    if (mode === 'new' && password.length < MIN_PASSWORD) {
      return setMessage(`Let's make the password a little longer: ${MIN_PASSWORD} characters or more.`);
    }
    setMessage(null);
    setBusy(true);
    if (mode === 'have') {
      setMessage(await logIn(email, password));
    } else {
      const result = await createAccount(email, password);
      setMessage(result.message);
      if (result.exists) {
        setMode('have');
        setPassword('');
        passwordRef.current?.focus();
      }
    }
    setBusy(false);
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
        style={styles.fill}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 }]}
        >
          <MochiAvatar size={128} circle={150} style={styles.glow} />
          <Text style={styles.title} accessibilityRole="header">
            Welcome to your calm todo 🌱
          </Text>
          <Text style={styles.subtitle}>{forgot ? "It happens to everyone. Let's get you back in." : mode === 'new' ? 'Make a free account, so your tasks follow you on phone and laptop.' : 'Welcome back! Log in to see your tasks.'}</Text>

          {forgot ? (
            <ResetPassword startEmail={email} looksLikeEmail={looksLikeEmail} onBack={() => setForgot(false)} onDone={() => setForgot(false)} />
          ) : (
            <View style={styles.form}>
              <View style={styles.tabs} accessibilityRole="tablist">
                {TABS.map((t) => {
                  const selected = t.mode === mode;
                  return (
                    <Pressable
                      key={t.mode}
                      onPress={() => {
                        setMode(t.mode);
                        setMessage(null);
                      }}
                      disabled={busy}
                      accessibilityRole="tab"
                      aria-selected={selected}
                      style={[styles.tab, selected && styles.tabSelected]}
                    >
                      <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{t.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  setMessage(null);
                }}
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="Your email"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Your email"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                inputMode="email"
                textContentType="username"
                returnKeyType="next"
                submitBehavior="submit"
                maxLength={254}
                style={styles.input}
              />
              <View>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    setMessage(null);
                  }}
                  onSubmitEditing={submit}
                  placeholder={mode === 'new' ? `Choose a password (${MIN_PASSWORD}+ characters)` : 'Your password'}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
                  textContentType={mode === 'new' ? 'newPassword' : 'password'}
                  returnKeyType="go"
                  maxLength={72}
                  style={[styles.input, styles.passwordInput]}
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  style={styles.eye}
                >
                  {showPassword ? <EyeOff size={22} color={colors.textSoft} /> : <Eye size={22} color={colors.textSoft} />}
                </Pressable>
              </View>
              {message && (
                <Text style={styles.gentle} accessibilityLiveRegion="polite">
                  {message}
                </Text>
              )}
              {mode === 'new' ? (
                <PrimaryButton title={busy ? 'Creating…' : 'Create my account'} onPress={submit} disabled={busy} />
              ) : (
                <>
                  <PrimaryButton title={busy ? 'Logging in…' : 'Log in'} onPress={submit} disabled={busy} />
                  <Pressable
                    onPress={() => {
                      setMessage(null);
                      setForgot(true);
                    }}
                    disabled={busy}
                    accessibilityRole="button"
                    style={styles.forgot}
                  >
                    <Text style={styles.skipText}>Forgot my password</Text>
                  </Pressable>
                </>
              )}
            </View>
          )}

          <Pressable onPress={skip} accessibilityRole="button" hitSlop={8} style={styles.skip}>
            <Text style={styles.skipText}>Continue without an account</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  glow: { boxShadow: '0px 0px 60px rgba(242,166,90,0.45)', marginBottom: 10 },
  title: { fontFamily: font[800], fontSize: 28, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: font[400], fontSize: 16, color: colors.textSoft, textAlign: 'center', maxWidth: 300 },
  form: { alignSelf: 'stretch', gap: 12, marginTop: 14 },
  tabs: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 18, backgroundColor: colors.bgDeep },
  tab: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tabSelected: { backgroundColor: colors.line },
  tabText: { fontFamily: font[700], fontSize: 15, color: colors.textMuted },
  tabTextSelected: { fontFamily: font[800], color: colors.text },
  forgot: { minHeight: 44, alignSelf: 'center', justifyContent: 'center' },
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
  passwordInput: { paddingRight: 56 },
  eye: { position: 'absolute', right: 4, top: 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  gentle: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center' },
  skip: { minHeight: 44, justifyContent: 'center', marginTop: 6 },
  skipText: { fontFamily: font[700], fontSize: 14, color: colors.textSoft, textDecorationLine: 'underline' },
});
