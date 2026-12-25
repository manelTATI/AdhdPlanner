// The list Mochi read from a photo or a text. You check and change it here; nothing is saved before "Save".
import { router, useLocalSearchParams } from 'expo-router';
import { Check, X } from '@/components/icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlanFields } from '@/components/PlanFields';
import { Card, PrimaryButton, Screen } from '@/components/ui';
import { entries } from '@/data/calendar';
import { saveDraftList, saveRows, worldNow } from '@/data/mochi';
import { draftRows } from '@/data/mochiOps';
import { dayName } from '@/data/mochiWords';
import { checkItem, plain } from '@/data/planRules';
import { dayKey, useStore, type DraftItem } from '@/data/store';
import { colors, font } from '@/theme';

const NOTE: Record<NonNullable<DraftItem['note']>, (written: string) => string> = {
  missing: () => 'No date was written.',
  unclear: (w) => `It says “${w}”. Which day is that?`,
  past: (w) => `It says “${w}”, and that day has passed.`,
  weekday: (w) => `It says “${w}”, but the weekday and the date don't match.`,
  year: (w) => `It says “${w}” without a year. I took the next one, is that right?`,
};

export default function ReviewPlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = useStore((s) => s.cards[id]);
  const [items, setItems] = useState<DraftItem[]>(() => (card?.kind === 'review' ? card.items : []));
  const tasks = useStore((s) => s.tasks);
  const calendar = useStore((s) => s.calendar);

  const go = () => (router.canGoBack() ? router.back() : router.replace('/brain-dump'));
  const leave = () => {
    if (card?.kind === 'review') saveDraftList(id, items); // your changes wait for you
    go();
  };
  const change = (key: string, patch: Partial<DraftItem>) => setItems((all) => all.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  const today = dayKey();
  const saved = entries({ tasks, calendar }).filter((i) => !i.done);
  const on = items.filter((d) => d.on);
  const checked = items.map((d) => ({
    draft: d,
    problems: d.on ? checkItem(d, [...saved, ...on.filter((o) => o.key !== d.key)], today) : [],
    double: d.on && saved.some((i) => i.date === d.date && plain(i.title) === plain(d.title)),
  }));
  const open = checked.filter((c) => c.problems.some((p) => p.blocking)).length;

  const save = () => {
    if (open || !on.length) return;
    saveRows(
      id,
      draftRows(on, worldNow()),
      on.map((d) => `➕ ${d.title.trim()}${d.date ? ` → ${dayName(d.date)}${d.start ? `, ${d.start}` : ''}` : ''}`),
    );
    go();
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <X size={22} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Check the plan
        </Text>
        <View style={styles.space} />
      </View>
      <Text style={styles.intro}>{items.length ? 'Change anything you like. Nothing is saved yet.' : 'This list is already saved or gone 🐾'}</Text>

      {checked.map(({ draft, problems, double }) => (
        <Card key={draft.key} style={[styles.card, !draft.on && styles.off]}>
          <Pressable
            onPress={() => change(draft.key, { on: !draft.on })}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: draft.on }}
            accessibilityLabel={`Save ${draft.title}`}
            style={styles.keep}
          >
            <View style={[styles.box, draft.on && styles.boxOn]}>{draft.on && <Check size={14} color={colors.bg} strokeWidth={3} />}</View>
            <Text style={styles.keepText} numberOfLines={1}>
              {draft.on ? 'Save this one' : `Leave out: ${draft.title}`}
            </Text>
          </Pressable>
          {draft.on && (
            <>
              <PlanFields value={draft} onChange={(patch) => change(draft.key, patch)} problems={problems} />
              {draft.note && <Text style={styles.note}>📝 {NOTE[draft.note](draft.written)}</Text>}
              {double && <Text style={styles.note}>You already have this one on that day.</Text>}
            </>
          )}
        </Card>
      ))}

      {open > 0 && (
        <Text style={styles.intro} accessibilityLiveRegion="polite">
          {open === 1 ? 'One line needs' : `${open} lines need`} a quick look first 👆
        </Text>
      )}
      {items.length > 0 && <PrimaryButton title={on.length ? `Save ${on.length}` : 'Nothing picked'} onPress={save} disabled={open > 0 || !on.length} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  space: { width: 44 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text },
  intro: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center' },
  card: { gap: 10 },
  off: { opacity: 0.6 },
  keep: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  box: { width: 24, height: 24, borderRadius: 8, borderWidth: 2.5, borderColor: colors.ringIdle, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.green, borderColor: colors.green },
  keepText: { flex: 1, fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  note: { fontFamily: font[600], fontSize: 14, color: colors.catCream },
});
