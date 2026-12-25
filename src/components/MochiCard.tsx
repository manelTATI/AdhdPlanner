// The card under a Mochi message: what changed with an Undo button, a question before big changes,
// or a plan to check before anything is saved.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cancelCard, confirmCard, undoCard } from '@/data/mochi';
import { useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { colors, font, radius } from '@/theme';

const SHORT = 8;

/** `closable`: outside the chat, the card can be put away once you have seen it. */
export function MochiCard({ id, closable }: { id: string; closable?: boolean }) {
  const card = useStore((s) => s.cards[id]);
  const [all, setAll] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (!card) return null;
  const close = () => {
    setNote(null);
    useStore.getState().dropCard(id);
  };

  if (card.kind === 'review') {
    return (
      <View style={styles.card}>
        {card.items.slice(0, 4).map((d) => (
          <Text key={d.key} style={styles.line} numberOfLines={1}>
            {d.date ? '🗓️' : '❔'} {d.title}
          </Text>
        ))}
        {card.items.length > 4 && <Text style={styles.more}>and {card.items.length - 4} more</Text>}
        <Button title="Check the list" main onPress={() => router.push({ pathname: '/review-plan', params: { id } })} />
      </View>
    );
  }

  // Asking first: always show everything it would touch.
  const lines = all || card.state === 'ask' ? card.lines : card.lines.slice(0, SHORT);
  const off = card.state === 'undone' || card.state === 'cancelled';
  return (
    <View style={styles.card}>
      {lines.map((l, i) => (
        <Text key={i} style={[styles.line, off && styles.off]}>
          {l}
        </Text>
      ))}
      {lines.length < card.lines.length && (
        <Pressable onPress={() => setAll(true)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.more}>and {card.lines.length - lines.length} more</Text>
        </Pressable>
      )}
      {card.state === 'ask' && (
        <View style={styles.buttons}>
          <Button title="Yes, do it" main onPress={() => (stepTick(), setNote(confirmCard(id)))} />
          <Button title="No, keep it all" onPress={() => cancelCard(id)} />
        </View>
      )}
      {off && <Text style={styles.state}>{note ?? (card.state === 'undone' ? 'Undone ✓' : 'Nothing was changed 💚')}</Text>}
      {card.state !== 'ask' && (
        <View style={styles.buttons}>
          {card.state === 'done' && <Button title="Undo" onPress={() => setNote(undoCard(id))} />}
          {closable && <Button title="OK" onPress={close} />}
        </View>
      )}
    </View>
  );
}

function Button({ title, main, onPress }: { title: string; main?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4} style={({ pressed }) => [styles.button, main ? styles.main : styles.second, pressed && { opacity: 0.85 }]}>
      <Text style={[styles.buttonText, main && styles.mainText]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '92%',
    gap: 6,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(123,211,137,0.25)',
    backgroundColor: 'rgba(23,58,43,0.92)',
  },
  line: { fontFamily: font[700], fontSize: 14, lineHeight: 20, color: colors.text },
  off: { color: colors.textMuted, textDecorationLine: 'line-through' },
  more: { fontFamily: font[700], fontSize: 13, color: colors.textMuted },
  state: { fontFamily: font[800], fontSize: 13, color: colors.green },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { height: 40, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 4 },
  main: { backgroundColor: colors.yellow },
  second: { borderWidth: 2, borderColor: colors.line },
  buttonText: { fontFamily: font[800], fontSize: 14, color: colors.text },
  mainText: { color: colors.bg },
});
