// Spread onto a TextInput so pressing Enter saves and the cursor stays put for the next entry.
// Phones use `submitBehavior`; react-native-web only understands the older `blurOnSubmit`
// (no longer in React Native's types, hence the plain object).
import { Platform } from 'react-native';

export const keepFocusOnSubmit: { submitBehavior: 'submit' } = {
  submitBehavior: 'submit',
  ...(Platform.OS === 'web' ? { blurOnSubmit: false } : {}),
};
