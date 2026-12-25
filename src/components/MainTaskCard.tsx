// "Your task today": one clear thing with one big button. When it's done, the rest of the day is a bonus.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Check } from '@/components/icons';
import { PomoCount } from '@/components/StartPomo';
import { Card, PrimaryButton, SecondaryButton, Sheet } from '@/components/ui';
import { useFocus } from '@/data/focus';
import type { MainPick } from '@/data/mainTask';
import { acceptMain, chooseMain, runCalls } from '@/data/mochi';
import { dayKey, selectDay, useStore } from '@/data/store';
import { colors, font, radius } from '@/theme';

type Props = {
  main: MainPick;
  finishing: boolean;
  /** Tick the task (Today plays the animation and gives the points). */
  onFinish: (taskId: string) => void;
  /** Start the pomodoro of the task. */
  onStart: (taskId: string | null) => void;
  onOpenSteps: (taskId: string) => void;
  onSmallTask: () => void;
};

export function MainTaskCard({ main, finishing, onFinish, onStart, onOpenSteps, onSmallTask }: Props) {
  const tasks = useStore((s) => s.tasks);
  const savedDay = useStore((s) => s.day);
  const day = selectDay({ day: savedDay });
  const focusOn = useFocus((f) => f.mode === 'running' || f.mode === 'paused');
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const rest = (on: boolean) => useStore.setState({ day: { ...day, date: dayKey(), rest: on } });
  const start = () => {
    setNote(null);
    onStart(acceptMain());
  };
  const notToday = () => {
    if (!main.task) acceptMain(); // an idea such as "Revise Physics" becomes a task first
    setNote(runCalls('today', [{ name: 'move_main', args: {} }], {}, [], 'en') ? 'Moved to another day 💚 No rush.' : null);
  };

  if (main.done) {
    return (
      <Card big style={styles.card}>
        <Text style={styles.label}>Main task done 💚</Text>
        <Text style={styles.title}>{day.rest ? 'That was enough for today.' : 'The rest is a bonus.'}</Text>
        {day.rest ? (
          <SecondaryButton title="I want to do a bit more" onPress={() => rest(false)} />
        ) : (
          <>
            <SecondaryButton title="A small task" onPress={onSmallTask} />
            <SecondaryButton
              title="A break 🍵"
              onPress={() => {
                if (!focusOn) useFocus.getState().startBreak(5);
                router.navigate('/focus');
              }}
            />
            <SecondaryButton title="Stop for today" onPress={() => rest(true)} />
          </>
        )}
      </Card>
    );
  }

  const { task } = main;
  const step = task?.steps.find((s) => !s.done)?.title ?? 'Open it and look for 2 minutes';
  const others = tasks.filter((t) => !t.doneAt && t.id !== task?.id).sort((a, b) => Number(a.list === 'someday') - Number(b.list === 'someday'));

  return (
    <Card big style={styles.card}>
      <Text style={styles.label}>⭐ Your task today</Text>
      <View style={styles.row}>
        {task && (
          <Pressable
            onPress={() => onFinish(task.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: finishing }}
            accessibilityLabel={`Mark ${main.title} as done`}
            hitSlop={8}
            style={[styles.circle, finishing && styles.circleDone]}
          >
            {finishing && <Check size={18} color={colors.bg} strokeWidth={3} />}
          </Pressable>
        )}
        <Pressable onPress={start} accessibilityRole="button" accessibilityLabel={`${main.title}. Start a pomodoro`} style={styles.flex}>
          <Text style={styles.title}>{main.title}</Text>
          <Text style={styles.soft}>{main.why}</Text>
        </Pressable>
        {task && <PomoCount taskId={task.id} />}
      </View>
      <Text style={styles.step}>
        <Text style={styles.bold}>First: </Text>
        {step}
      </Text>
      <PrimaryButton title={focusOn ? 'Go to the timer' : 'Start'} onPress={focusOn ? () => router.navigate('/focus') : start} accessibilityLabel={focusOn ? 'Go to the timer' : `Start ${main.title}`} />
      <View style={styles.links}>
        {task && <Link title="Steps" onPress={() => onOpenSteps(task.id)} />}
        {others.length > 0 && <Link title="Change" onPress={() => setPicking(true)} />}
        <Link title="Not today" onPress={notToday} />
      </View>
      {note && (
        <Text style={styles.soft} accessibilityLiveRegion="polite">
          {note}
        </Text>
      )}

      <Sheet visible={picking} onClose={() => setPicking(false)}>
        <Text style={styles.title}>Which one matters most today?</Text>
        {others.slice(0, 8).map((t) => (
          <Pressable
            key={t.id}
            onPress={() => {
              chooseMain(t.id);
              setPicking(false);
              setNote(null);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.choice, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.choiceText} numberOfLines={2}>
              {t.emoji} {t.title}
            </Text>
          </Pressable>
        ))}
      </Sheet>
    </Card>
  );
}

function Link({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontFamily: font[800], fontSize: 14, color: colors.yellow },
  title: { fontFamily: font[800], fontSize: 22, color: colors.text },
  soft: { fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  step: { fontFamily: font[600], fontSize: 16, lineHeight: 22, color: colors.text },
  bold: { fontFamily: font[800] },
  circle: { width: 32, height: 32, borderRadius: 16, borderWidth: 2.5, borderColor: colors.ringIdle, alignItems: 'center', justifyContent: 'center' },
  circleDone: { backgroundColor: colors.green, borderColor: colors.green },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  linkText: { fontFamily: font[700], fontSize: 15, color: colors.textSoft, textDecorationLine: 'underline' },
  choice: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.input, backgroundColor: colors.bgDeep },
  choiceText: { fontFamily: font[700], fontSize: 16, color: colors.text },
});
