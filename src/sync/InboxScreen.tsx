import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import { SyncStatusLine } from '@/components/SyncStatusLine';
import { addTask, MAX_TITLE_LENGTH, useInboxTasks } from '@/db/queries/tasks';
import { useAuth } from '@/store/auth';
import { useUi } from '@/store/ui';
import { theme } from '@/sync/legacyTheme';

export default function InboxScreen() {
  const userId = useAuth((s) => s.session?.user.id);
  const draft = useUi((s) => s.inboxDraft);
  const setDraft = useUi((s) => s.setInboxDraft);
  const { data: tasks, isLoading, error } = useInboxTasks();

  async function onSubmit() {
    if (!userId) return;
    const added = await addTask(userId, draft);
    if (added) setDraft('');
  }

  return (
    <View style={styles.screen}>
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={onSubmit}
        submitBehavior="submit" // keep the keyboard open for fast capture
        placeholder="Add a task, press Enter"
        maxLength={MAX_TITLE_LENGTH}
        returnKeyType="done"
        autoFocus
      />
      <SyncStatusLine />
      {error ? <Text style={styles.error}>Could not load tasks: {error.message}</Text> : null}
      <FlatList
        data={tasks}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <Text style={styles.row}>{item.title}</Text>}
        ListEmptyComponent={isLoading ? undefined : <Text style={styles.muted}>Inbox is empty.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: theme.space, gap: theme.space / 2 },
  input: {
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  row: { paddingVertical: 10, fontSize: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  muted: { color: theme.muted, paddingVertical: 10 },
  error: { color: theme.danger },
});
