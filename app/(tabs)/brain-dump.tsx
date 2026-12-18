// Brain dump: type anything, press Enter, it's saved. No required fields.
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { GlassCard } from '@/components/ui/GlassCard';
import { ForestScreen } from '@/components/ui/ForestScreen';
import { MAX_TITLE_LENGTH, selectInbox, useTasks } from '@/data/tasks';
import { useUi } from '@/store/ui';
import { tokens } from '@/theme/tokens';

export default function BrainDumpScreen() {
  const draft = useUi((s) => s.inboxDraft);
  const setDraft = useUi((s) => s.setInboxDraft);
  const tasks = useTasks(useShallow(selectInbox));
  const addTask = useTasks((s) => s.addTask);
  const deleteTask = useTasks((s) => s.deleteTask);

  function onSubmit() {
    if (addTask(draft)) setDraft('');
  }

  return (
    <ForestScreen>
      <Text style={styles.title}>Brain dump</Text>
      <Text style={styles.subtitle}>Get it out of your head. Sort it later.</Text>

      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={onSubmit}
        submitBehavior="submit" // keep the keyboard open for fast capture
        placeholder="What's on your mind? Press Enter"
        placeholderTextColor={tokens.muted}
        maxLength={MAX_TITLE_LENGTH}
        returnKeyType="done"
        autoFocus
      />

      <FlatList
        data={tasks}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <GlassCard style={styles.row}>
            <Text style={styles.rowText}>{item.title}</Text>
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
  title: { fontFamily: tokens.font.black, fontSize: 32, color: tokens.text },
  subtitle: { fontFamily: tokens.font.regular, fontSize: 16, color: tokens.muted, marginTop: 4, marginBottom: tokens.space },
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
  },
  list: { gap: 10, paddingTop: tokens.space, paddingBottom: tokens.space * 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 },
  rowText: { flex: 1, fontFamily: tokens.font.semibold, fontSize: 16, color: tokens.text },
  delete: { paddingLeft: 12 },
  deleteText: { fontSize: 22, color: tokens.muted, fontFamily: tokens.font.bold },
  empty: { fontFamily: tokens.font.regular, color: tokens.muted, textAlign: 'center', marginTop: tokens.space * 2 },
});
