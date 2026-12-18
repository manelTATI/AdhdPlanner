// Reads public config from .env. Expo only inlines `process.env.EXPO_PUBLIC_*`
// when written out in full like below, so don't refactor into a loop.
// These values end up inside the app bundle: only put PUBLIC keys here (never the service key).
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

/** False until .env has the Supabase keys: the app then simply stays on this device. */
export const syncConfigured = env.supabaseUrl.startsWith('https://') && env.supabaseAnonKey.length > 20;
