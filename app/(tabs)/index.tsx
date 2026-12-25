// Today (home tab): greeting, day progress with Mochi, up to 5 open tasks, Done today.
import { router } from 'expo-router';
import { Bell, CalendarDays, Check, ChevronRight, Plus, Star } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, FadeOutRight, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';

import { calendarHint } from '@/data/calendar';
import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { DueCard } from '@/components/DueCard';
import { MainTaskCard } from '@/components/MainTaskCard';
import { MochiAvatar } from '@/components/MochiAvatar';
import { MochiCard } from '@/components/MochiCard';
import { HomeScreenCard } from '@/components/HomeScreenGuide';
import { NameCard } from '@/components/NameCard';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { openMenu } from '@/components/SideMenu';
import { PomoCount, useStartPomo } from '@/components/StartPomo';
import { useStartSheet } from '@/components/StartSheet';
import { StepsSheet } from '@/components/StepsSheet';
import { TaskCard } from '@/components/TaskCard';
import { Card, PrimaryButton, ProgressBar, Screen, SecondaryButton, Sheet } from '@/components/ui';
import { pickMain } from '@/data/mainTask';
import { acceptMain } from '@/data/mochi';
import { useHasNewNudge } from '@/data/nudges';
import { toggleSomeday, useSomedayUi } from '@/data/somedayUi';
import { dayKey, MAX_TODAY, selectDoneToday, selectName, selectOpenToday, selectSomeday, useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { colors, font, radius, space } from '@/theme';

const MOCHI_LINES = [
  'Pick one small thing. That is enough to start.',
  'Nice start! One down.',
  'Look at you go. Halfway there.',
  'Almost done. Rest is allowed too.',
  'All done today. You did great!',
];

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const name = useStore(selectName);
  const score = useStore((s) => s.score);
  const open = useStore(useShallow(selectOpenToday)).slice(0, MAX_TODAY);
  const done = useStore(useShallow(selectDoneToday));
  const completeTask = useStore((s) => s.completeTask);
  const someday = useStore(useShallow(selectSomeday));
  const moveToToday = useStore((s) => s.moveToToday);
  const moveToSomeday = useStore((s) => s.moveToSomeday);
  const hasNewNudge = useHasNewNudge();
  const undoTask = useStore((s) => s.undoTask);
  const hint = useStore(calendarHint);
  const tasks = useStore((s) => s.tasks);
  const calendar = useStore((s) => s.calendar);
  const main = pickMain({ tasks, calendar }, dayKey());
  // One clear thing first: the others wait, folded, until you want them.
  const others = open.filter((t) => t.id !== main?.task?.id);
  const [showOthers, setShowOthers] = useState(false);
  const unfolded = showOthers || !main;

  const [stepsFor, setStepsFor] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [fullNote, setFullNote] = useState(false);
  const start = useStartSheet();
  const pomo = useStartPomo();

  // Finish a task: the circle pops, then the card slides into Done today.
  const reduceMotion = useReducedMotion();
  const [finishing, setFinishing] = useState<string[]>([]);
  const finish = (id: string, wait = 0) => {
    if (finishing.includes(id)) return;
    const pop = () => {
      setFinishing((ids) => [...ids, id]);
      stepTick();
      setTimeout(
        () => {
          if (id === main?.task?.id && !main.chosen) acceptMain(); // it was today's main task
          completeTask(id);
          setFinishing((ids) => ids.filter((x) => x !== id));
        },
        reduceMotion ? 0 : 320,
      );
    };
    if (wait) setTimeout(pop, wait);
    else pop();
  };

  // "Someday" in the ☰ menu: open the list and scroll to it.
  const somedayOpen = useSomedayUi((s) => s.open);
  const jump = useSomedayUi((s) => s.jump);
  const scroll = useRef<ScrollViewInstance>(null);
  const somedayY = useRef(0);
  useEffect(() => {
    if (!jump) return;
    const timer = setTimeout(() => {
      scroll.current?.scrollTo({ y: Math.max(0, somedayY.current - 60), animated: true });
      useSomedayUi.setState({ jump: false });
    }, 400);
    return () => clearTimeout(timer);
  }, [jump]);
  const cheering = useCheering();

  const total = open.length + done.length;
  const moving = open.find((t) => t.id === movingId);

  return (
    <Screen scroll scrollRef={scroll} contentStyle={styles.content}>
      {/* 1. Header */}
      <View style={styles.header}>
        <Pressable onPress={openMenu} accessibilityRole="button" accessibilityLabel="Menu" style={styles.menu}>
          <View style={[styles.menuLine, { width: 16 }]} />
          <View style={[styles.menuLine, { width: 11 }]} />
          <View style={[styles.menuLine, { width: 16 }]} />
        </Pressable>
        <ProfilePhoto size={52} />
        <View style={styles.hello}>
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting()}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {name || 'Friend'}
          </Text>
        </View>
        <Pressable
          onPress={() => router.navigate('/nudges')}
          accessibilityRole="button"
          accessibilityLabel={hasNewNudge ? 'Reminders, something new' : 'Reminders'}
          style={({ pressed }) => [styles.bell, pressed && { opacity: 0.85 }]}
        >
          <Bell size={22} color={colors.text} strokeWidth={2.2} />
          {hasNewNudge && <View style={styles.bellDot} />}
        </Pressable>
        <Pressable
          onPress={() => router.navigate('/me')}
          accessibilityRole="button"
          accessibilityLabel={`Score ${score} points. Open Me`}
          style={({ pressed }) => [styles.score, pressed && { opacity: 0.85 }]}
        >
          <Star size={18} color={colors.yellow} strokeWidth={2.2} />
          <Text style={styles.scoreText}>{score}</Text>
        </Pressable>
      </View>

      <NameCard />
      <HomeScreenCard />

      <DueCard onStart={pomo.start} />
      {main && (
        <MainTaskCard
          key={dayKey()}
          main={main}
          finishing={!!main.task && finishing.includes(main.task.id)}
          onFinish={(id) => finish(id)}
          onStart={pomo.start}
          onOpenSteps={setStepsFor}
          onSmallTask={start.open}
        />
      )}
      <MochiCard id="today" closable />

      {/* 2. Today card */}
      <Card big style={styles.todayCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.h2}>Today</Text>
          <Text style={styles.count}>
            {total === 0 ? 'Nothing yet' : `${done.length} of ${total} done`}
          </Text>
        </View>
        <ProgressBar kind="day" value={total ? done.length / total : 0} />
        <View style={styles.mochiRow}>
          <MochiAvatar size={26} circle={30} mood={cheering ? 'cheering' : 'normal'} />
          <Text style={styles.mochiLine}>
            <Text style={styles.mochiName}>Mochi: </Text>
            {open.length === 0 && done.length > 0 ? MOCHI_LINES[4] : MOCHI_LINES[Math.min(done.length, 3)]}
          </Text>
        </View>
      </Card>
      <Pressable
        onPress={() => router.navigate('/calendar')}
        accessibilityRole="button"
        accessibilityLabel={`Calendar. ${hint}`}
        style={({ pressed }) => [styles.calendarRow, pressed && { opacity: 0.85 }]}
      >
        <CalendarDays size={20} color={colors.text} strokeWidth={2.2} />
        <Text style={styles.calendarText}>Calendar</Text>
        <Text style={styles.calendarHint} numberOfLines={1}>
          {hint}
        </Text>
        <ChevronRight size={18} color={colors.textMuted} strokeWidth={2.4} />
      </Pressable>
      {open.length > 0 && !main && (
        <Pressable
          onPress={start.open}
          accessibilityRole="button"
          style={({ pressed }) => [styles.startPill, pressed && { opacity: 0.85 }]}
        >
          <MochiAvatar size={20} circle={24} />
          <Text style={styles.startText}>Where do I start?</Text>
        </Pressable>
      )}

      {/* 3. My tasks */}
      <View style={styles.rowBetween}>
        {main && others.length > 0 ? (
          <Pressable onPress={() => setShowOthers((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showOthers }} style={styles.fold}>
            <Text style={styles.section}>Later today ({others.length})</Text>
            <Text style={styles.doneToggle}>{showOthers ? 'hide' : 'tap to see'}</Text>
          </Pressable>
        ) : (
          <Text style={styles.section}>{main ? 'Nothing else today 🌱' : 'My tasks'}</Text>
        )}
        <Pressable
          onPress={() => router.push('/add-task')}
          accessibilityRole="button"
          accessibilityLabel="Add task"
          hitSlop={4}
          style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.85 }]}
        >
          <Plus size={16} color={colors.bg} strokeWidth={2.6} />
          <Text style={styles.addText}>Add task</Text>
        </Pressable>
      </View>

      {/* 4. Task cards */}
      <View style={styles.list}>
        {(unfolded ? others : []).map((task) => (
          <Animated.View key={task.id} entering={FadeIn.duration(200)} exiting={FadeOutRight.duration(250)} layout={LinearTransition.duration(250)}>
            <TaskCard
              task={task}
              finishing={finishing.includes(task.id)}
              onCheck={() => finish(task.id)}
              onStart={() => pomo.start(task.id)}
              onOpenSteps={() => setStepsFor(task.id)}
              onLongPress={() => setMovingId(task.id)}
            />
          </Animated.View>
        ))}
        {open.length === 0 && done.length === 0 && (
          <Text style={styles.empty}>Nothing here yet. Add one small thing.</Text>
        )}
      </View>

      {/* 5. Done today */}
      {done.length > 0 && (
        <Animated.View layout={LinearTransition.duration(250)} style={styles.list}>
          <Pressable
            onPress={() => setShowDone((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showDone }}
            style={styles.doneRow}
          >
            <Text style={styles.doneLabel}>✓ {done.length} done today 💚</Text>
            <Text style={styles.doneToggle}>{showDone ? 'hide' : 'tap to see'}</Text>
          </Pressable>
          {showDone &&
            done.map((task) => (
              <Animated.View key={task.id} entering={FadeIn.duration(200)} style={styles.doneItem}>
                <Text style={styles.doneEmoji}>{task.emoji}</Text>
                <Text style={styles.doneTitle} numberOfLines={1}>
                  {task.title}
                </Text>
                <PomoCount taskId={task.id} hideZero />
                <Pressable
                  onPress={() => undoTask(task.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Undo ${task.title}`}
                  hitSlop={6}
                  style={styles.undo}
                >
                  <Check size={18} color={colors.bg} strokeWidth={3} />
                </Pressable>
              </Animated.View>
            ))}
        </Animated.View>
      )}

      {/* 6. Someday */}
      {someday.length > 0 && (
        <Animated.View
          layout={LinearTransition.duration(250)}
          onLayout={(e) => {
            somedayY.current = e.nativeEvent.layout.y;
          }}
          style={styles.list}
        >
          <Pressable onPress={toggleSomeday} accessibilityRole="button" accessibilityState={{ expanded: somedayOpen }} style={styles.doneRow}>
            <Text style={styles.somedayLabel}>Someday 🌙 ({someday.length})</Text>
            <Text style={styles.doneToggle}>{somedayOpen ? 'hide' : 'tap to see'}</Text>
          </Pressable>
          {somedayOpen && fullNote && open.length >= MAX_TODAY && (
            <Text style={styles.fullNote} accessibilityLiveRegion="polite">
              Today is full. Finish or move one first 💚
            </Text>
          )}
          {somedayOpen &&
            someday.map((task) => (
              <Animated.View key={task.id} entering={FadeIn.duration(200)} style={styles.somedayItem}>
                <Text style={styles.doneEmoji}>{task.emoji}</Text>
                <Text style={styles.doneTitle} numberOfLines={2}>
                  {task.title}
                </Text>
                <Pressable
                  onPress={() => setFullNote(!moveToToday(task.id))}
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${task.title} to Today`}
                  hitSlop={6}
                  style={({ pressed }) => [styles.toToday, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.toTodayText}>+ Today</Text>
                </Pressable>
              </Animated.View>
            ))}
        </Animated.View>
      )}

      <StepsSheet taskId={stepsFor} onClose={() => setStepsFor(null)} onAllDone={(id) => finish(id, 350)} />
      <Sheet visible={moving != null} onClose={() => setMovingId(null)}>
        <Text style={styles.sheetText}>
          {moving?.emoji} {moving?.title}
        </Text>
        <PrimaryButton
          title="Move to Someday 🌙"
          onPress={() => {
            if (moving) moveToSomeday(moving.id);
            setMovingId(null);
          }}
        />
        <SecondaryButton title="Keep it on Today" onPress={() => setMovingId(null)} />
      </Sheet>
      {start.sheet}
      {pomo.sheet}
    </Screen>
  );
}

/** True for a few seconds after each new win, so Mochi cheers. */
function useCheering() {
  const [cheering, setCheering] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = useStore.subscribe((s, prev) => {
      if (s.points.length > prev.points.length) {
        setCheering(true);
        clearTimeout(timer);
        timer = setTimeout(() => setCheering(false), 3500);
      }
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  return cheering;
}

const styles = StyleSheet.create({
  content: { gap: space.gap, paddingBottom: TAB_SCROLL_BOTTOM },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  // Negative margins: the 44 px tap area overlaps the gaps, so the greeting keeps its room.
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8, marginRight: -6 },
  bellDot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.catOrange },
  menuLine: { height: 2.5, borderRadius: 2, backgroundColor: colors.text, alignSelf: 'center' },
  hello: { flex: 1 },
  greeting: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  name: { fontFamily: font[800], fontSize: 20, color: colors.text },
  score: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  scoreText: { fontFamily: font[800], fontSize: 16, color: colors.yellow },
  todayCard: { gap: 12 },
  calendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginTop: -6,
  },
  calendarText: { fontFamily: font[800], fontSize: 15, color: colors.text },
  calendarHint: { flex: 1, fontFamily: font[600], fontSize: 13, color: colors.textMuted, textAlign: 'right' },
  startPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    height: 44,
    paddingLeft: 10,
    paddingRight: 18,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.line,
    marginTop: -6,
  },
  startText: { fontFamily: font[800], fontSize: 14, color: colors.text },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontFamily: font[800], fontSize: 18, color: colors.text },
  count: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  mochiRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mochiLine: { flex: 1, fontFamily: font[400], fontSize: 14, color: colors.textSoft },
  mochiName: { fontFamily: font[800], color: colors.catOrange },
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.yellow,
  },
  addText: { fontFamily: font[800], fontSize: 14, color: colors.bg },
  list: { gap: 10 },
  empty: { fontFamily: font[600], fontSize: 15, color: colors.textSoft, textAlign: 'center', paddingVertical: 12 },
  doneRow: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(123,211,137,0.4)',
    backgroundColor: 'rgba(11,33,24,0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  doneLabel: { fontFamily: font[800], fontSize: 14, color: colors.green },
  doneToggle: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  doneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(123,211,137,0.10)',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  doneEmoji: { fontSize: 18 },
  doneTitle: { flex: 1, fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  somedayLabel: { fontFamily: font[800], fontSize: 14, color: colors.textSoft },
  fullNote: { fontFamily: font[600], fontSize: 14, color: colors.textSoft, textAlign: 'center' },
  somedayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  toToday: { height: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.yellow },
  toTodayText: { fontFamily: font[800], fontSize: 13, color: colors.bg },
  undo: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  sheetText: { fontFamily: font[700], fontSize: 17, color: colors.text, textAlign: 'center', paddingVertical: 16 },
});
