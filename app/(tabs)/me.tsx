// Me: profile, level, 3 tiles, next level, a wins-only coach line, this week, and the Done list.
import { router } from 'expo-router';
import { Check, Star } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { SyncCloud } from '@/components/SyncCloud';
import { Card, ProgressBar, Screen } from '@/components/ui';
import { dayKey, levelFor, selectName, useStore, type Task } from '@/data/store';
import { colors, font, radius } from '@/theme';

const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function formatFocus(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function dayTitle(key: string) {
  if (key === dayKey()) return 'Today';
  if (key === dayKey(daysAgo(1))) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long' });
}

export default function MeScreen() {
  const name = useStore(selectName);
  const score = useStore((s) => s.score);
  const goodDays = useStore((s) => s.goodDays.length);
  const focusMinutes = useStore((s) => s.focusMinutes);
  const doneTasks = useStore(useShallow((s) => s.tasks.filter((t) => t.doneAt)));

  const { stage, level, next } = levelFor(score);

  // Tasks done per day key.
  const byDay = new Map<string, Task[]>();
  for (const t of doneTasks) {
    const k = dayKey(t.doneAt!);
    byDay.set(k, [...(byDay.get(k) ?? []), t]);
  }

  const lastThreeDays = [0, 1, 2].reduce((n, i) => n + (byDay.get(dayKey(daysAgo(i)))?.length ?? 0), 0);

  // This week, Monday to Sunday.
  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;
  const week = WEEK_LETTERS.map((letter, i) => {
    const d = daysAgo(mondayOffset - i);
    const key = dayKey(d);
    return { letter, key, count: byDay.get(key)?.length ?? 0, isToday: key === dayKey() };
  });
  const maxCount = Math.max(1, ...week.map((d) => d.count));

  // Done list: the last 7 days that have wins, newest first.
  const doneDays = [...byDay.keys()]
    .filter((k) => k >= dayKey(daysAgo(6)))
    .sort()
    .reverse();

  return (
    <Screen scroll contentStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <ProfilePhoto size={76} border={3} />
        <View style={styles.headerText}>
          <Text style={styles.name} accessibilityRole="header">
            {name || 'Friend'}
          </Text>
          <Text style={styles.level}>
            {stage} · Level {level}
          </Text>
        </View>
        <SyncCloud />
      </View>

      {/* Tiles */}
      <View style={styles.tiles}>
        <Tile label="Points" value={String(score)} color={colors.yellow} />
        <Tile label="Good days" value={String(goodDays)} color={colors.green} />
        <Tile label="Focused" value={formatFocus(focusMinutes)} color={colors.blue} />
      </View>

      {/* Next level */}
      <Card style={styles.gap10}>
        {next ? (
          <>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Next level: {next.name}</Text>
              <Text style={styles.cardMeta}>
                {score} / {next.min}
              </Text>
            </View>
            <ProgressBar kind="day" height={10} value={score / next.min} />
          </>
        ) : (
          <Text style={styles.cardTitle}>You grew a whole Forest 🌳</Text>
        )}
      </Card>

      {/* Coach */}
      <View style={styles.coach}>
        <Star size={22} color={colors.yellow} strokeWidth={2.2} />
        <Text style={styles.coachText}>
          {lastThreeDays > 0 ? (
            <>
              In the last 3 days you finished <Text style={styles.bold}>{lastThreeDays} {lastThreeDays === 1 ? 'task' : 'tasks'}</Text>.
            </>
          ) : (
            'Every small start counts. One tiny thing is enough today.'
          )}
        </Text>
      </View>

      {/* This week */}
      <Card style={styles.gap10}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>This week</Text>
          <Text style={styles.cardMeta}>Tasks done</Text>
        </View>
        <View style={styles.bars} accessibilityLabel={`Tasks done this week: ${week.map((d) => d.count).join(', ')}`}>
          {week.map((d) => (
            <View key={d.key} style={styles.barCol}>
              <View style={styles.barArea}>
                <View
                  style={[
                    styles.bar,
                    d.count === 0
                      ? styles.barStub
                      : { height: Math.max(10, (d.count / maxCount) * 80), backgroundColor: d.isToday ? colors.yellow : colors.green },
                  ]}
                />
              </View>
              <Text style={styles.barLetter}>{d.letter}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Done list */}
      <View style={styles.rowBetween}>
        <Text style={styles.section}>Done list 💚</Text>
        <Text style={styles.cardMeta}>Only wins here</Text>
      </View>
      {doneDays.length === 0 && <Text style={styles.empty}>Your wins will show up here.</Text>}
      {doneDays.map((key) => {
        const tasks = byDay.get(key)!;
        return (
          <Card key={key} style={styles.gap10}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{dayTitle(key)}</Text>
              <Text style={styles.doneCount}>{tasks.length} done</Text>
            </View>
            {tasks.map((t) => (
              <View key={t.id} style={styles.doneRow}>
                <Text style={styles.doneEmoji}>{t.emoji}</Text>
                <Text style={styles.doneTitle} numberOfLines={1}>
                  {t.title}
                </Text>
                <Check size={18} color={colors.green} strokeWidth={3} />
              </View>
            ))}
          </Card>
        );
      })}

      <Pressable onPress={() => router.push('/welcome-guide')} accessibilityRole="link" style={styles.guideLink}>
        <Text style={styles.guideText}>See the welcome guide again</Text>
      </Pressable>
    </Screen>
  );
}

function Tile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.tile}>
      <Text style={[styles.tileValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: TAB_SCROLL_BOTTOM },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerText: { flex: 1, gap: 2 },
  name: { fontFamily: font[800], fontSize: 24, color: colors.text },
  level: { fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    padding: 12,
    gap: 2,
  },
  tileValue: { fontFamily: font[800], fontSize: 24 },
  tileLabel: { fontFamily: font[700], fontSize: 13, color: colors.textMuted },
  gap10: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: font[800], fontSize: 16, color: colors.text, flexShrink: 1 },
  cardMeta: { fontFamily: font[700], fontSize: 13, color: colors.textMuted },
  coach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.cardStrong,
    borderRadius: radius.card,
    padding: 14,
  },
  coachText: { flex: 1, fontFamily: font[400], fontSize: 15, lineHeight: 21, color: colors.text },
  bold: { fontFamily: font[800] },
  bars: { flexDirection: 'row', gap: 8 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barArea: { height: 80, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 6 },
  barStub: { height: 6, backgroundColor: colors.line },
  barLetter: { fontFamily: font[700], fontSize: 12, color: colors.textMuted },
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  empty: { fontFamily: font[600], fontSize: 15, color: colors.textSoft },
  doneCount: { fontFamily: font[800], fontSize: 13, color: colors.green },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  doneEmoji: { fontSize: 18 },
  doneTitle: { flex: 1, fontFamily: font[700], fontSize: 15, color: colors.text },
  guideLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  guideText: { fontFamily: font[700], fontSize: 14, color: colors.textSoft, textDecorationLine: 'underline' },
});
