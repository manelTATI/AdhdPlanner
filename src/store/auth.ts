import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

type AuthState = {
  /** null = signed out. */
  session: Session | null;
  /** false until we know if a saved login exists (avoids flashing the sign-in screen). */
  ready: boolean;
  setSession: (session: Session | null) => void;
};

export const useAuth = create<AuthState>((set) => ({
  session: null,
  ready: false,
  setSession: (session) => set({ session, ready: true }),
}));
