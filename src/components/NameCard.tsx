// Mochi asks your name, once per device, when the app does not know it yet.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { selectName, useStore } from '@/data/store';
import { colors, font } from '@/theme';

import { MochiAvatar } from './MochiAvatar';
import { Card, PrimaryButton, SecondaryButton } from './ui';

/** After logging in, your saved name needs a moment to arrive. */
const WAIT_MS = 2500;

export function NameCard() {
  const needsName = useStore((s) => !s.nameAsked && !selectName(s));
  const setName = useStore((s) => s.setName);
  const skipName = useStore((s) => s.skipName);
  const [waited, setWaited] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!needsName || !waited) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <MochiAvatar size={36} />
        <Text style={styles.title}>What should I call you?</Text>
      </View>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={() => setName(draft)}
        placeholder="Your first name"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="What should Mochi call you?"
        autoCapitalize="words"
        autoComplete="given-name"
        returnKeyType="done"
        maxLength={60}
        style={styles.input}
      />
      <View style={styles.row}>
        <SecondaryButton title="Not now" onPress={skipName} style={styles.flex} />
        <PrimaryButton title="Save" onPress={() => setName(draft)} disabled={!draft.trim()} style={styles.flex} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  title: { flex: 1, fontFamily: font[800], fontSize: 17, color: colors.text },
  input: {
    height: 48,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: font[700],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
});
