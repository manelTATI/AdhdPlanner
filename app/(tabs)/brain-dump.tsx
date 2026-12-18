// Brain dump: type anything, press Enter, it's saved. No required fields.
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { GlassCard } from '@/components/ui/GlassCard';
import { ForestScreen } from '@/components/ui/ForestScreen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { MAX_TITLE_LENGTH, MAX_TODAY, selectInbox, selectToday, useTasks } from '@/data/tasks';
import { useUi } from '@/store/ui';
import { keepFocusOnSubmit } from '@/lib/keepFocus';
import { tokens } from '@/theme/tokens';

export default function BrainDumpScreen() {
  const draft = useUi((s) => s.inboxDraft);
  const setDraft = useUi((s) => s.setInboxDraft);
  const tasks = useTasks(useShallow(selectInbox));
  const addTask = useTasks((s) => s.addTask);
  const deleteTask = useTasks((s) => s.deleteTask);
  const moveToToday = useTasks((s) => s.moveToToday);
  const todayCount = useTasks((s) => selectToday(s).length);
  const [fullNotice, setFullNotice] = useState(false);
  const [focused, setFocused] = useState(false);

  // Hide the "Today is full" note after a few seconds.
  useEffect(() => {
    if (!fullNotice) return;
    const t = setTimeout(() => setFullNotice(false), 3500);
    return () => clearTimeout(t);
  }, [fullNotice]);

  function onToday(id: string) {
    setFullNotice(!moveToToday(id));
  }

  function onSubmit() {
    if (addTask(draft)) setDraft('');
  }

  return (
    <ForestScreen>
      <ScreenHeader
        eyebrow={tasks.length ? `${tasks.length} waiting` : 'Capture'}
        title="Brain dump"
        subtitle="Get it out of your head. Sort it later."
      />

      <TextInput
        style={[styles.input, focused && styles.inputFocused]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={onSubmit}
        {...keepFocusOnSubmit}
        placeholder="What's on your mind? Press Enter"
        placeholderTextColor={tokens.muted}
        maxLength={MAX_TITLE_LENGTH}
        returnKeyType="done"
        autoFocus
      />

      {fullNotice && (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          Today is full ({MAX_TODAY}). Finish one or tap “Not today” first.
        </Text>
      )}

      <FlatList
        data={tasks}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <GlassCard style={styles.row}>
            <Text style={styles.rowText}>{item.title}</Text>
            <Pressable
              onPress={() => onToday(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Move ${item.title} to Today`}
              accessibilityHint={`${todayCount} of ${MAX_TODAY} picked`}
              hitSlop={8}
              style={({ pressed }) => [styles.todayPill, (pressed || todayCount >= MAX_TODAY) && { opacity: 0.5 }]}
            >
              <Text style={styles.todayPillText}>Today →</Text>
            </Pressable>
            <Pressable
              onPress={() => deleteTask(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.title}`}
              hitSlop={12}
              style={styles.delete}
            >
              <Text style={styles.deleteText}>×</Text>
            </Pressable>
          </GlassCard>
        )}
        ListEmptyComponent={<Text style={styles.empty}>Nothing here yet. Type your first thought above.</Text>}
      />
    </ForestScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: tokens.glass,
    borderColor: tokens.glassBorder,
    borderWidth: 1,
    borderRadius: tokens.radius,
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 17,
    fontFamily: tokens.font.semibold,
    color: tokens.text,
    outlineWidth: 0, // web: use our own glow instead of the browser outline
  },
  inputFocused: { borderColor: tokens.glow, boxShadow: `0px 0px 0px 3px rgba(155, 196, 106, 0.25)` },
  list: { gap: 10, paddingTop: tokens.space, paddingBottom: tokens.space * 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 },
  rowText: { flex: 1, fontFamily: tokens.font.semibold, fontSize: 16, color: tokens.text },
  todayPill: { backgroundColor: tokens.softButton, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, marginLeft: 12 },
  todayPillText: { fontFamily: tokens.font.bold, fontSize: 14, color: tokens.accent },
  notice: { fontFamily: tokens.font.semibold, fontSize: 15, color: tokens.accent, marginTop: 12, textAlign: 'center' },
  delete: { paddingLeft: 12 },
  deleteText: { fontSize: 22, color: tokens.muted, fontFamily: tokens.font.bold },
  empty: { fontFamily: tokens.font.regular, color: tokens.muted, textAlign: 'center', marginTop: tokens.space * 2 },
});
