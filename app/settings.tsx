// Settings: name, profile picture, welcome guide, Mochi's nudges, quiet hours, sound volume, and your account.
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { LogOutPrompt, useLogOutFlow } from '@/components/LogOut';
import { FrequencyPicker, QuietHours, Stepper } from '@/components/NudgeControls';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { Card, PrimaryButton, Screen, SecondaryButton, Sheet } from '@/components/ui';
import { useAuth } from '@/data/auth';
import { usePlayer } from '@/data/player';
import { PLAYLIST_NAME } from '@/data/tracks';
import { useStore } from '@/data/store';
import { syncConfigured } from '@/lib/env';
import { colors, font } from '@/theme';

export default function SettingsScreen() {
  const name = useStore((s) => s.name);
  const setName = useStore((s) => s.setName);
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
        <FrequencyPicker />
      </Card>

      {/* Quiet hours */}
      <Card style={styles.card}>
        <Text style={styles.cardTitle}>Quiet hours 🌙</Text>
        <QuietHours />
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
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  linkText: { fontFamily: font[700], fontSize: 16, color: colors.text },
});
