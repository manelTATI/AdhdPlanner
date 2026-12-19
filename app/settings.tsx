// Settings: name, profile picture, welcome guide, Mochi's nudges, quiet hours, sound volume, and your account.
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LogOutPrompt, useLogOutFlow } from '@/components/LogOut';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { Card, Chip, PrimaryButton, Screen, SecondaryButton, Sheet } from '@/components/ui';
import { useAuth } from '@/data/auth';
import { usePlayer } from '@/data/player';
import { PLAYLIST_NAME } from '@/data/tracks';
import { useStore, type NudgeFrequency } from '@/data/store';
import { syncConfigured } from '@/lib/env';
import { colors, font } from '@/theme';

const FREQUENCIES: { value: NudgeFrequency; label: string }[] = [
  { value: 'rarely', label: 'Rarely' },
  { value: 'a_little', label: 'A little' },
  { value: 'off', label: 'Off' },
];
const FREQUENCY_HINT: Record<NudgeFrequency, string> = {
  rarely: 'One gentle nudge a day.',
  a_little: 'Up to 3 gentle nudges a day.',
  off: 'No nudges. You can turn them back on anytime.',
};

/** Move an 'HH:MM' time by some minutes, wrapping around midnight. */
function shiftTime(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export default function SettingsScreen() {
  const name = useStore((s) => s.name);
  const setName = useStore((s) => s.setName);
  const nudges = useStore((s) => s.nudges);
  const setNudges = useStore((s) => s.setNudges);
  const email = useAuth((s) => s.session?.user.email ?? null);
  const [draftName, setDraftName] = useState(name);
  const logOutFlow = useLogOutFlow();
  const volume = usePlayer((s) => s.volume);
  const setVolume = usePlayer((s) => s.setVolume);

  const saveName = () => {
    if (draftName.trim()) setName(draftName);
    else setDraftName(name); // an empty name goes back to the old one
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={4}>
          <ChevronLeft size={26} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Settings
        </Text>
      </View>

      {/* Profile */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>You</Text>
        <View style={styles.profileRow}>
          <ProfilePhoto size={64} border={2} />
          <View style={styles.flex}>
            <Text style={styles.label}>Your name</Text>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              onBlur={saveName}
              onSubmitEditing={saveName}
              returnKeyType="done"
              maxLength={60}
              autoCapitalize="words"
              accessibilityLabel="Your name"
              style={styles.input}
            />
          </View>
        </View>
        <Text style={styles.hint}>Tap the circle to pick a profile picture.</Text>
      </Card>

      {/* Welcome guide */}
      <Pressable
        onPress={() => router.push('/welcome-guide')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
      >
        <Text style={styles.linkText}>Show the welcome guide again</Text>
        <ChevronRight size={22} color={colors.textSoft} strokeWidth={2.2} />
      </Pressable>

      {/* Mochi's nudges */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Mochi&apos;s nudges 🐾</Text>
        <Text style={styles.question}>How often can Mochi nudge you?</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {FREQUENCIES.map((f) => (
            <Chip
              key={f.value}
              label={f.label}
              selected={nudges.frequency === f.value}
              onPress={() => setNudges({ frequency: f.value })}
              style={styles.chip}
            />
          ))}
        </View>
        <Text style={styles.hint}>{FREQUENCY_HINT[nudges.frequency]}</Text>
      </Card>

      {/* Quiet hours */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Quiet hours 🌙</Text>
        <Text style={styles.hint}>No nudges at all in this time.</Text>
        <TimeStepper label="From" value={nudges.quietStart} onChange={(quietStart) => setNudges({ quietStart })} />
        <TimeStepper label="To" value={nudges.quietEnd} onChange={(quietEnd) => setNudges({ quietEnd })} />
      </Card>

      {/* Sound */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>{PLAYLIST_NAME} 🎧</Text>
        <Stepper
          label="Volume"
          value={`${Math.round(volume * 100)}%`}
          onLess={() => setVolume(volume - 0.1)}
          onMore={() => setVolume(volume + 0.1)}
          lessLabel="Quieter"
          moreLabel="Louder"
        />
      </Card>

      {/* Account */}
      {syncConfigured && (
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Account</Text>
          {email ? (
            <>
              <Text style={styles.hint}>Logged in as {email}. Your tasks are on your phone and laptop.</Text>
              <SecondaryButton title="Log out" onPress={logOutFlow.ask} />
            </>
          ) : (
            <>
              <Text style={styles.hint}>Your tasks are only on this device. Log in to have them on your phone and laptop.</Text>
              <PrimaryButton title="Log in" onPress={() => router.push('/login')} />
            </>
          )}
        </Card>
      )}

      <Sheet visible={logOutFlow.step != null} onClose={logOutFlow.cancel}>
        <LogOutPrompt step={logOutFlow.step} onCancel={logOutFlow.cancel} onConfirm={logOutFlow.confirm} />
      </Sheet>
    </Screen>
  );
}

function TimeStepper({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Stepper
      label={label}
      value={value}
      onLess={() => onChange(shiftTime(value, -30))}
      onMore={() => onChange(shiftTime(value, 30))}
      lessLabel={`${label} 30 minutes earlier`}
      moreLabel={`${label} 30 minutes later`}
    />
  );
}

type StepperProps = { label: string; value: string; onLess: () => void; onMore: () => void; lessLabel: string; moreLabel: string };

function Stepper({ label, value, onLess, onMore, lessLabel, moreLabel }: StepperProps) {
  return (
    <View style={styles.timeRow}>
      <Text style={styles.timeLabel}>{label}</Text>
      <Pressable
        onPress={onLess}
        accessibilityRole="button"
        accessibilityLabel={lessLabel}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      >
        <Minus size={20} color={colors.text} strokeWidth={2.2} />
      </Pressable>
      <Text style={styles.time} accessibilityLiveRegion="polite" accessibilityLabel={`${label} ${value}`}>
        {value}
      </Text>
      <Pressable
        onPress={onMore}
        accessibilityRole="button"
        accessibilityLabel={moreLabel}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      >
        <Plus size={20} color={colors.text} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 60 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: -10 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font[800], fontSize: 26, color: colors.text },
  card: { gap: 10 },
  cardTitle: { fontFamily: font[800], fontSize: 17, color: colors.text },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1, gap: 4 },
  label: { fontFamily: font[700], fontSize: 13, color: colors.textMuted },
  input: {
    height: 48,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: font[700],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  hint: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  linkCard: {
    minHeight: 56,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkText: { fontFamily: font[700], fontSize: 16, color: colors.text },
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  question: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  timeLabel: { flex: 1, fontFamily: font[700], fontSize: 16, color: colors.text },
  step: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { width: 64, textAlign: 'center', fontFamily: font[800], fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
});
