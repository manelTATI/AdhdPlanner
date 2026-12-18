// Brain dump: a simple capture list. Write anything; make it a task only if you want.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { MochiAvatar } from '@/components/MochiAvatar';
import { PrimaryButton, Screen } from '@/components/ui';
import { MAX_TEXT, useStore, type Thought } from '@/data/store';
import { keepFocusOnSubmit } from '@/lib/keepFocus';
import { colors, font, radius } from '@/theme';

export default function BrainDumpScreen() {
  const thoughts = useStore((s) => s.thoughts);
  const addThought = useStore((s) => s.addThought);
  const [draft, setDraft] = useState('');

  function drop() {
    if (addThought(draft)) setDraft('');
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <MochiAvatar size={44} circle={52} />
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            Brain dump
          </Text>
          <Text style={styles.subtitle}>Empty your head here. Sort it later, or never.</Text>
        </View>
      </View>

      <View style={styles.inputCard}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={drop}
          {...keepFocusOnSubmit}
          placeholder="What's on your mind?"
          placeholderTextColor={colors.textMuted}
          maxLength={MAX_TEXT}
          returnKeyType="done"
          accessibilityLabel="What's on your mind?"
        />
        <PrimaryButton title="Drop it in" onPress={drop} disabled={!draft.trim()} style={styles.drop} />
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.section}>In my head ({thoughts.length})</Text>
        <Text style={styles.newest}>Newest first</Text>
      </View>

      <View style={styles.list}>
        {thoughts.map((t) => (
          <Animated.View key={t.id} entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(200)}>
            <ThoughtCard thought={t} />
          </Animated.View>
        ))}
        {thoughts.length === 0 && <Text style={styles.empty}>Nothing here yet. Anything on your mind can go here.</Text>}
      </View>
    </Screen>
  );
}

function ThoughtCard({ thought }: { thought: Thought }) {
  const letGo = useStore((s) => s.letGo);
  const task = useStore((s) => (thought.taskId ? s.tasks.find((t) => t.id === thought.taskId) : undefined));

  return (
    <View style={styles.card}>
      <Text style={styles.text}>{thought.text}</Text>
      <View style={styles.pills}>
        {thought.taskId ? (
          <Text style={styles.added}>Added to {task?.list === 'someday' ? 'Someday' : 'Today'} ✓</Text>
        ) : (
          <Pressable
            onPress={() => router.push({ pathname: '/add-task', params: { text: thought.text, thoughtId: thought.id } })}
            accessibilityRole="button"
            hitSlop={4}
            style={({ pressed }) => [styles.pill, styles.makeTask, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.makeTaskText}>Make it a task</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => letGo(thought.id)}
          accessibilityRole="button"
          accessibilityLabel={`Let it go: ${thought.text}`}
          hitSlop={4}
          style={({ pressed }) => [styles.pill, styles.letGo, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.letGoText}>Let it go</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 110 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  title: { fontFamily: font[800], fontSize: 24, color: colors.text },
  subtitle: { fontFamily: font[400], fontSize: 14, color: colors.textSoft },
  inputCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    padding: 12,
    gap: 10,
  },
  input: {
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 14,
    fontFamily: font[600],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  drop: { height: 44, borderRadius: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  newest: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  list: { gap: 10 },
  empty: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center', paddingVertical: 12 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  text: { fontFamily: font[600], fontSize: 16, color: colors.text },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center' },
  makeTask: { backgroundColor: colors.line },
  makeTaskText: { fontFamily: font[800], fontSize: 13, color: colors.yellow },
  letGo: { borderWidth: 2, borderColor: colors.line },
  letGoText: { fontFamily: font[700], fontSize: 13, color: colors.textSoft },
  added: { fontFamily: font[800], fontSize: 13, color: colors.green, paddingHorizontal: 4 },
});
