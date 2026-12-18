// Round profile picture with a yellow border. Tap to pick a photo; it is saved on the device.
// The image itself is stored (as a small base64 JPEG), because a picked file's link
// does not reliably survive a reload on web.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useProfile, useStore } from '@/data/store';
import { colors, font } from '@/theme';

export function ProfilePhoto({ size, border = 2, onPress }: { size: number; border?: number; onPress?: () => void }) {
  const photo = useProfile((s) => s.photo);
  const savePhoto = useProfile((s) => s.setPhoto);
  // A newly picked photo is also uploaded to your account (when logged in).
  const setPhoto = (uri: string) => {
    savePhoto(uri);
    useStore.getState().photoPicked();
  };

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.base64) setPhoto(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`);
    else if (asset.uri.startsWith('data:')) setPhoto(asset.uri);
  }

  return (
    <Pressable
      onPress={onPress ?? pick}
      accessibilityRole="button"
      accessibilityLabel={photo ? 'Change profile photo' : 'Add a profile photo'}
      style={({ pressed }) => [
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, borderWidth: border },
        pressed && { opacity: 0.85 },
      ]}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
      ) : (
        <Text style={styles.placeholder}>Photo</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.line,
    borderColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  placeholder: { fontFamily: font[700], fontSize: 12, color: colors.textSoft },
});
