// The list of all sounds, by kind. Opens from the mini player.
import { Pause, Play } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePlayer } from '@/data/player';
import { KIND_LABEL, KINDS, TRACKS } from '@/data/tracks';
import { colors, font } from '@/theme';

import { Sheet } from './ui';

export function SoundList({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const trackId = usePlayer((s) => s.trackId);
  const playing = usePlayer((s) => s.playing);
  const { playTrack, pause } = usePlayer.getState();

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title} accessibilityRole="header">
        Pick a sound 🎧
      </Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {KINDS.map((kind) => (
          <View key={kind} style={styles.group}>
            <Text style={styles.label}>{KIND_LABEL[kind]}</Text>
            {TRACKS.filter((t) => t.kind === kind).map((t) => {
              const on = playing && t.id === trackId;
              const Icon = on ? Pause : Play;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => (on ? pause() : playTrack(t.id))}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.title}. ${on ? 'Playing. Tap to pause' : 'Tap to play'}`}
                  style={({ pressed }) => [styles.row, t.id === trackId && styles.rowOn, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.name} numberOfLines={1}>
                    {t.title}
                  </Text>
                  <Icon size={18} color={colors.yellow} fill={colors.yellow} strokeWidth={2.2} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center', marginBottom: 10 },
  list: { maxHeight: 420 },
  content: { gap: 14, paddingBottom: 4 },
  group: { gap: 8 },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.line,
  },
  rowOn: { borderColor: colors.yellow, backgroundColor: 'rgba(245,200,76,0.12)' },
  name: { flex: 1, fontFamily: font[700], fontSize: 16, color: colors.text },
});
