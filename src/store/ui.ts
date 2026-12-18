import { create } from 'zustand';

// UI-only state (not saved, not synced). Grows as screens are added.
type UiState = {
  inboxDraft: string;
  setInboxDraft: (text: string) => void;
};

export const useUi = create<UiState>((set) => ({
  inboxDraft: '',
  setInboxDraft: (inboxDraft) => set({ inboxDraft }),
}));
