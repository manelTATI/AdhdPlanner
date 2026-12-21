// Pick a photo for Mochi to read. Returns a small JPEG as a data URL (data:image/jpeg;base64,…), or null.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

const MAX_SIDE = 1280;

/** Web: shrink big phone photos so they upload fast (and fit the server's limit). */
function shrinkOnWeb(src: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(src);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export async function pickImage(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', base64: Platform.OS !== 'web', quality: 0.6 });
  const asset = r.canceled ? null : r.assets[0];
  if (!asset) return null;
  if (Platform.OS === 'web') return shrinkOnWeb(asset.uri);
  return asset.base64 ? `data:${asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg'};base64,${asset.base64}` : null;
}
