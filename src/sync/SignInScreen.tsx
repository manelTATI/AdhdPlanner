// Magic-link sign-in.
// Step 1: type your email → Supabase sends an email with a link AND a 6-digit code.
// Step 2: laptop → click the link. Phone → type the code here.
import { useState } from 'react';
import { Button, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { phoneRedirectUrl } from '@/lib/authLinks';
import { supabase } from '@/lib/supabase';
import { theme } from '@/sync/legacyTheme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function sendLink() {
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) return setMessage('Please enter a valid email.');
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: clean,
      options: {
        // Web: come back to this page. Phone: open the link straight into the app.
        emailRedirectTo: Platform.OS === 'web' ? window.location.origin : phoneRedirectUrl(),
      },
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setSentTo(clean);
  }

  async function verifyCode() {
    if (!sentTo) return;
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMessage(error.message);
    // On success the auth listener updates the session and the app switches to the Inbox.
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Sign in</Text>
      {!sentTo ? (
        <>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={sendLink}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
          />
          <Button title={busy ? 'Sending…' : 'Email me a sign-in link'} onPress={sendLink} disabled={busy} />
        </>
      ) : (
        <>
          <Text>Check {sentTo} and tap the link (on this device). If your email shows a code, type it here:</Text>
          <TextInput
            style={styles.input}
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
            onSubmitEditing={verifyCode}
            placeholder="123456"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={10}
          />
          <Button title={busy ? 'Checking…' : 'Sign in with code'} onPress={verifyCode} disabled={busy || code.length < 6} />
          <Button title="Use a different email" onPress={() => { setSentTo(null); setCode(''); }} />
        </>
      )}
      {message ? <Text style={styles.error}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12, maxWidth: 420, width: '100%', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: theme.danger },
});
