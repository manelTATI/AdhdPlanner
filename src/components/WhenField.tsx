// A date or time you can type. On web, WhenField.web.tsx uses the browser's own picker.
import { StyleSheet, TextInput } from 'react-native';

import { colors, font } from '@/theme';

export type WhenProps = { type: 'date' | 'time'; value: string | null; onChange: (value: string | null) => void; label: string };

export function WhenField({ type, value, onChange, label }: WhenProps) {
  return (
    <TextInput
      style={styles.input}
      value={value ?? ''}
      onChangeText={(t) => onChange(t.trim() || null)}
      placeholder={type === 'date' ? '2027-01-31' : '14:30'}
      placeholderTextColor={colors.textMuted}
      keyboardType="numbers-and-punctuation"
      maxLength={type === 'date' ? 10 : 5}
      autoCorrect={false}
      returnKeyType="done"
      accessibilityLabel={label}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    height: 44,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 10,
    fontFamily: font[700],
    fontSize: 15,
    color: colors.text,
  },
});
