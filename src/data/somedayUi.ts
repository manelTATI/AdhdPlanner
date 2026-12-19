// Is the Someday list on Today open? The ☰ menu opens it too, and then Today scrolls to it.
import { create } from 'zustand';

export const useSomedayUi = create<{ open: boolean; jump: boolean }>(() => ({ open: false, jump: false }));

export const toggleSomeday = () => useSomedayUi.setState((s) => ({ open: !s.open }));
export const jumpToSomeday = () => useSomedayUi.setState({ open: true, jump: true });
