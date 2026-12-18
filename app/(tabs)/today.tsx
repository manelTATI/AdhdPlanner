// Today: at most 5 tasks picked from Brain dump. Break each into tiny steps.
import { router } from 'expo-router';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { TodayTaskCard } from '@/components/TodayTaskCard';
import { Button } from '@/components/ui/Button';
import { ForestScreen } from '@/components/ui/ForestScreen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { MAX_TODAY, selectToday, useTasks } from '@/data/tasks';
import { tokens } from '@/theme/tokens';

export default function TodayScreen() {
  const tasks = useTasks(useShallow(selectToday));

  return (
    <ForestScreen>
      <ScreenHeader
        eyebrow={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        title="Today"
        subtitle="Just these. Everything else can wait."
        right={
          <View style={styles.countPill} accessibilityLabel={`${tasks.length} of ${MAX_TODAY} tasks picked`}>
            <Text style={styles.count}>
              {tasks.length}/{MAX_TODAY}
            </Text>
          </View>
        }
      />

      <FlatList
        data={tasks}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => <TodayTaskCard task={item} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Nothing picked for today yet.</Text>
            <Text style={styles.emptyHint}>In Brain dump, tap “Today” on up to {MAX_TODAY} things.</Text>
            <Button title="Go to Brain dump" variant="soft" onPress={() => router.navigate('/brain-dump')} />
          </View>
        }
      />
    </ForestScreen>
  );
}

const styles = StyleSheet.create({
  countPill: { backgroundColor: tokens.softButton, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 14 },
  count: { fontFamily: tokens.font.black, fontSize: 16, color: tokens.accent },
  list: { gap: 12, paddingTop: 4, paddingBottom: tokens.space * 2 },
  empty: { alignItems: 'center', gap: 10, marginTop: tokens.space * 2 },
  emptyText: { fontFamily: tokens.font.bold, fontSize: 17, color: tokens.text },
  emptyHint: { fontFamily: tokens.font.regular, fontSize: 15, color: tokens.muted, textAlign: 'center', marginBottom: 6 },
});
