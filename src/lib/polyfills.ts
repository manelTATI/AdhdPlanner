// Phone-only polyfills. Must be imported before anything else (see app/_layout.tsx).
// supabase-js needs a full URL implementation, which React Native lacks.
import 'react-native-url-polyfill/auto';
