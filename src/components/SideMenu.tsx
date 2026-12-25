// Side menu (drawer): opens from ☰ on Today or by swiping right from the left edge.
// Slides in 40 px and fades 0.4 → 1 over 0.35 s (Reduce motion: no slide). The dim overlay closes it.
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Award, Bell, CalendarDays, Flag, Gift, Leaf, Lightbulb, ListChecks, Moon, Settings, Timer, type LucideIcon } from '@/components/icons';
import { useEffect, useId, useState } from 'react';
import { BackHandler, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeInsets } from '@/lib/safeArea';
import Svg, { Path } from 'react-native-svg';
import { create } from 'zustand';

import { useHasNewNudge } from '@/data/nudges';
import { jumpToSomeday } from '@/data/somedayUi';
import { levelFor, selectName, selectSomeday, useStore } from '@/data/store';
import { colors, font } from '@/theme';

import { MochiAvatar } from './MochiAvatar';
import { Sheet } from './ui';

export const useMenu = create<{ open: boolean }>(() => ({ open: false }));
export const openMenu = () => useMenu.setState({ open: true });
const closeMenu = () => useMenu.setState({ open: false });

const WIDTH = 296;
const DURATION = 350;

type Row = { label: string; icon: LucideIcon; to?: Href; someday?: boolean; badge?: 'NEW' | 'soon'; dot?: boolean; soonText?: string };
const ROWS: Row[] = [
  { label: 'Today', icon: ListChecks, to: '/' },
  { label: 'Calendar', icon: CalendarDays, to: '/calendar', badge: 'NEW' },
  { label: 'Someday', icon: Moon, to: '/', someday: true },
  { label: 'Brain dump', icon: Lightbulb, to: '/brain-dump' },
  { label: 'Focus', icon: Timer, to: '/focus' },
  { label: "Mochi's nudges", icon: Bell, to: '/nudges' },
  { label: 'Relax and yoga', icon: Leaf, to: '/relax' },
  { label: 'Quests', icon: Flag, badge: 'soon' },
  { label: 'Wishlist', icon: Gift, badge: 'soon' },
  { label: 'Achievements', icon: Award, to: '/me' },
  { label: 'Settings', icon: Settings, to: '/settings' },
];

const ME_ROW: Row = { label: 'Me', icon: Award, to: '/me' };

/** The menu itself, drawn over the tabs. Put it once in the tabs layout. */
export function SideMenu() {
  const open = useMenu((s) => s.open);
  const [mounted, setMounted] = useState(open);
  const [note, setNote] = useState<string | null>(null);
  const insets = useSafeInsets();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const hasNewNudge = useHasNewNudge();

  // Stay on screen while the closing animation plays.
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    progress.set(withTiming(open ? 1 : 0, { duration: reduceMotion ? 120 : DURATION, easing: Easing.out(Easing.cubic) }));
    if (open) return;
    const t = setTimeout(() => setMounted(false), DURATION);
    return () => clearTimeout(t);
  }, [open, progress, reduceMotion]);

  // Android back button closes the menu first.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeMenu();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const drawerStyle = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * progress.get(),
    transform: [{ translateX: reduceMotion ? 0 : -40 * (1 - progress.get()) }],
  }));

  const go = (row: Row) => {
    if (row.someday) {
      if (selectSomeday(useStore.getState()).length === 0) return setNote('Nothing in Someday right now 🌙');
      jumpToSomeday();
    }
    if (row.to) {
      closeMenu();
      router.navigate(row.to);
    } else {
      setNote(row.soonText ?? `${row.label} is coming soon 🌱`);
    }
  };

  if (!mounted) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityRole="button" accessibilityLabel="Close menu" />
      </Animated.View>

      <Animated.View
        style={[styles.drawer, drawerStyle]}
        accessibilityViewIsModal
        aria-modal
        role="dialog"
        accessibilityLabel="Menu"
      >
        <LinearGradient colors={['#0E2419', '#08160F']} style={StyleSheet.absoluteFill} />
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 34, paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <MenuTop onPress={() => go(ME_ROW)} />
          <View style={styles.rows}>
            {ROWS.map((row) => (
              <MenuRow key={row.label} row={row.to === '/nudges' ? { ...row, dot: hasNewNudge } : row} onPress={() => go(row)} />
            ))}
          </View>
          <Text style={styles.footer}>Made with 💚 for busy brains</Text>
        </ScrollView>
      </Animated.View>

      <Sheet visible={note != null} onClose={() => setNote(null)}>
        <Text style={styles.note}>{note}</Text>
      </Sheet>
    </View>
  );
}

/** Invisible strip on the left edge: swipe right on it to open the menu. */
export function MenuEdgeSwipe() {
  const [pan] = useState(() =>
    PanResponder.create({
      // Claim the touch right away: on web, later moves go to whatever is under the pointer,
      // which leaves this thin strip after a few pixels. (The strip only covers the empty margin.)
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: (_e, g) => {
        if (g.dx > 40) openMenu();
      },
    }),
  );
  return <View style={styles.edge} {...pan.panHandlers} />;
}

function MenuTop({ onPress }: { onPress: () => void }) {
  const name = useStore(selectName);
  const score = useStore((s) => s.score);
  const { stage, level } = levelFor(score);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name || 'Friend'}, ${score} points, ${stage}, level ${level}. Open Me`}
      style={({ pressed }) => [styles.top, pressed && styles.pressed]}
    >
      <GlowRing>
        <MochiAvatar size={56} circle={74} />
      </GlowRing>
      <Text style={styles.name}>{name || 'Friend'}</Text>
      <Text style={styles.stats}>
        ⭐ {score} · {stage}, level {level} ›
      </Text>
    </Pressable>
  );
}

function MenuRow({ row, onPress }: { row: Row; onPress: () => void }) {
  const Icon = row.icon;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={row.badge === 'soon' ? `${row.label}, coming soon` : row.label}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View>
        <Icon size={24} color={colors.text} strokeWidth={2} />
        {row.dot && <View style={styles.dot} />}
      </View>
      <Text style={styles.label}>{row.label}</Text>
      {row.badge === 'NEW' && (
        <View style={styles.newBadge}>
          <Text style={styles.newText}>NEW</Text>
        </View>
      )}
      {row.badge === 'soon' && (
        <View style={styles.soonBadge}>
          <Text style={styles.soonText}>soon</Text>
        </View>
      )}
    </Pressable>
  );
}

// ---- 84 px ring with a conic gradient that glows softly between green and yellow -------------

const RING = 84;
const STOPS = ['#7BD389', '#F5C84C', '#F2A65A', '#7BD389'];

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

/** Colour at fraction f (0–1) around the ring. */
function conicColor(f: number) {
  const seg = f * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(seg));
  return mix(STOPS[i], STOPS[i + 1], seg - i);
}

// The conic gradient is drawn as 90 thin wedges, starting at 200° (clockwise from the top).
const WEDGES = Array.from({ length: 90 }, (_, i) => {
  const r = RING / 2;
  const from = ((200 + i * 4) * Math.PI) / 180;
  const to = ((200 + (i + 1) * 4 + 0.6) * Math.PI) / 180; // a hair of overlap hides seams
  const p = (a: number) => `${(r + r * Math.sin(a)).toFixed(2)} ${(r - r * Math.cos(a)).toFixed(2)}`;
  return { d: `M${r} ${r} L${p(from)} A${r} ${r} 0 0 1 ${p(to)} Z`, color: conicColor(i / 90) };
});

function GlowRing({ children }: { children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) t.set(0);
    else t.set(withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [reduceMotion, t]);
  const yellow = useAnimatedStyle(() => ({ opacity: t.get() }));
  const green = useAnimatedStyle(() => ({ opacity: 1 - t.get() }));
  const key = useId();

  return (
    <View style={styles.ring}>
      <Animated.View style={[styles.glow, styles.glowGreen, green]} />
      <Animated.View style={[styles.glow, styles.glowYellow, yellow]} />
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        {WEDGES.map((w, i) => (
          <Path key={`${key}${i}`} d={w.d} fill={w.color} />
        ))}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: 'rgba(5,15,10,0.55)' },
  drawer: {
    userSelect: 'none',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: WIDTH,
    maxWidth: '88%',
    borderRightWidth: 1,
    borderRightColor: '#1E4A37',
    overflow: 'hidden',
  },
  content: { flexGrow: 1 },
  top: { alignItems: 'center', gap: 10, marginBottom: 22, paddingVertical: 4, marginHorizontal: 12, borderRadius: 18 },
  name: { fontFamily: font[800], fontSize: 18, color: colors.text },
  stats: { fontFamily: font[700], fontSize: 13, color: colors.textSoft },
  rows: { flexGrow: 1 },
  row: { height: 52, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 16 },
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  label: { flex: 1, fontFamily: font[700], fontSize: 17, color: colors.text },
  dot: { position: 'absolute', top: -1, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.catOrange },
  newBadge: { backgroundColor: '#F5DE8A', borderRadius: 999, paddingVertical: 2, paddingHorizontal: 8 },
  newText: { fontFamily: font[800], fontSize: 11, color: '#3A2A00' },
  soonBadge: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingVertical: 1, paddingHorizontal: 8 },
  soonText: { fontFamily: font[800], fontSize: 11, color: colors.textSoft },
  footer: { fontFamily: font[700], fontSize: 13, color: '#9DB5A6', paddingHorizontal: 22, marginTop: 16 },
  ring: { width: RING, height: RING, borderRadius: RING / 2, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', top: 0, left: 0, width: RING, height: RING, borderRadius: RING / 2 },
  glowGreen: { boxShadow: '0px 0px 22px rgba(123,211,137,0.55)' },
  glowYellow: { boxShadow: '0px 0px 22px rgba(245,200,76,0.55)' },
  // No text selection: on web a mouse drag would select text instead of swiping.
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 20, userSelect: 'none' },
  note: { fontFamily: font[700], fontSize: 17, color: colors.text, textAlign: 'center', paddingVertical: 8 },
});
