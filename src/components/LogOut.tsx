// The gentle "Log out?" question, shared by Settings and the sync cloud on Me.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { hasUnsyncedChanges, logOut } from '@/data/auth';
import { colors, font } from '@/theme';

import { PrimaryButton, SecondaryButton } from './ui';

export type LogOutStep = null | 'confirm' | 'unsynced';

export function useLogOutFlow(onClose?: () => void) {
  const [step, setStep] = useState<LogOutStep>(null);
  return {
    step,
    /** Checks first whether some changes have not reached the account yet. */
    ask: async () => setStep((await hasUnsyncedChanges()) ? 'unsynced' : 'confirm'),
    cancel: () => {
      setStep(null);
      onClose?.();
    },
    confirm: async () => {
      setStep(null);
      onClose?.();
      await logOut();
      router.replace('/login');
    },
  };
}

export function LogOutPrompt({ step, onCancel, onConfirm }: { step: LogOutStep; onCancel: () => void; onConfirm: () => void }) {
  if (step === 'confirm') {
    return (
      <View style={styles.body}>
        <Text style={styles.title}>Log out?</Text>
        <Text style={styles.text}>Your tasks stay safe in your account.</Text>
        <PrimaryButton title="Log out" onPress={onConfirm} />
        <SecondaryButton title="Stay logged in" onPress={onCancel} />
      </View>
    );
  }
  if (step === 'unsynced') {
    return (
      <View style={styles.body}>
        <Text style={styles.title}>Almost saved 🌱</Text>
        <Text style={styles.text}>
          A few changes are still only on this device. Connect to the internet for a moment so they reach your account.
        </Text>
        <PrimaryButton title="Stay logged in" onPress={onCancel} />
        <SecondaryButton title="Log out anyway" onPress={onConfirm} />
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  title: { fontFamily: font[800], fontSize: 20, color: colors.text },
  text: { fontFamily: font[400], fontSize: 16, lineHeight: 22, color: colors.textSoft },
});
