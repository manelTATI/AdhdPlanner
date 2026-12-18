// Phase 1 screen E2 (Add task), built next. For now: a close button and a note.
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import { colors, font } from '@/theme';

export default function AddTaskScreen() {
  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <X size={22} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title}>New task</Text>
        <View style={styles.spacer} />
      </View>
      <Text style={styles.note}>This screen is being built next 🌱</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  spacer: { width: 44, height: 44 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text },
  note: { fontFamily: font[700], fontSize: 16, color: colors.textSoft, textAlign: 'center', marginTop: 40 },
});
