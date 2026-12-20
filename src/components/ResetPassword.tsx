// "Forgot my password" on the login page: email -> code from the email -> new password.
// A code, not a link: on iPhone a link opens Safari, which does not share its login with the Home Screen app.
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { choosePassword, MIN_PASSWORD, sendResetCode, checkResetCode } from '@/data/auth';
import { colors, font } from '@/theme';

import { PrimaryButton, SecondaryButton } from './ui';

type Props = { startEmail: string; looksLikeEmail: (s: string) => boolean; onBack: () => void; onDone: () => void };

export function ResetPassword({ startEmail, looksLikeEmail, onBack, onDone }: Props) {
  const [email, setEmail] = useState(startEmail);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  /** The code works only once. After that, only the password still has to be saved. */
  const [codeOk, setCodeOk] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const send = async () => {
    if (busy) return;
    if (!looksLikeEmail(email)) return setMessage('Type your email first, like name@example.com.');
    setBusy(true);
    const problem = await sendResetCode(email);
    setBusy(false);
    setMessage(problem);
    if (!problem) {
      setSent(true);
      setCode('');
    }
  };

  const save = async () => {
    if (busy) return;
    if (!codeOk && code.length < 6) return setMessage('Type the code from the email first.');
    if (password.length < MIN_PASSWORD) {
      return setMessage(`Let's make the password a little longer: ${MIN_PASSWORD} characters or more.`);
    }
    setMessage(null);
    setBusy(true);
    let problem = codeOk ? null : await checkResetCode(email, code);
    if (!problem) {
      setCodeOk(true);
      problem = await choosePassword(password);
    }
    setBusy(false);
    if (problem) setMessage(problem);
    else onDone();
  };

  return (
    <View style={styles.form}>
      {!sent ? (
        <>
          <TextInput
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setMessage(null);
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
            returnKeyType="send"
            maxLength={254}
            style={styles.input}
          />
          <Message text={message} />
          <PrimaryButton title={busy ? 'Sending…' : 'Email me a code'} onPress={send} disabled={busy} />
        </>
      ) : (
        <>
          {!codeOk && (
            <>
              <Text style={styles.text}>If {email.trim()} has an account, a code is on its way. Look in spam too.</Text>
              <TextInput
                value={code}
                onChangeText={(t) => {
                  setCode(t.replace(/\D/g, ''));
                  setMessage(null);
                }}
                placeholder="Code from the email"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Code from the email"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={10}
                style={styles.input}
              />
            </>
          )}
          <TextInput
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setMessage(null);
            }}
            onSubmitEditing={save}
            placeholder={`New password (${MIN_PASSWORD}+ characters)`}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="New password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            maxLength={72}
            style={styles.input}
          />
          <Message text={message} />
          <PrimaryButton title={busy ? 'Saving…' : 'Save and log in'} onPress={save} disabled={busy} />
          {!codeOk && (
            <SecondaryButton
              title="Send it again"
              onPress={() => {
                setSent(false);
                setMessage(null);
              }}
              disabled={busy}
            />
          )}
        </>
      )}
      <SecondaryButton title="Back to log in" onPress={onBack} disabled={busy} />
    </View>
  );
}

function Message({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text style={styles.text} accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  form: { alignSelf: 'stretch', gap: 12, marginTop: 14 },
  text: { fontFamily: font[600], fontSize: 15, lineHeight: 21, color: colors.textSoft, textAlign: 'center' },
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
});
