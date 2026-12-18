// Local-only task store (sync is paused, see src/lib/config.ts).
// Saved to AsyncStorage on phones and localStorage on web, so tasks survive reloads.
// Screens only talk to this file: to switch back to PowerSync, swap these
// actions for the SQL versions in src/db/queries/tasks.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const MAX_TITLE_LENGTH = 500;
export const MAX_TODAY = 5;

export type TaskStatus = 'inbox' | 'today' | 'done';
export type Step = { id: string; title: string; done: boolean };
export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  steps: Step[];
  createdAt: string;
  updatedAt: string;
};

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

type TasksState = {
  tasks: Task[];
  addTask: (rawTitle: string) => boolean;
  deleteTask: (id: string) => void;
  /** Returns false when Today already has MAX_TODAY tasks. */
  moveToToday: (id: string) => boolean;
  /** "Not today": back to Brain dump, nothing lost. */
  notToday: (id: string) => void;
  completeTask: (id: string) => void;
  addStep: (taskId: string, rawTitle: string) => void;
  toggleStep: (taskId: string, stepId: string) => void;
  deleteStep: (taskId: string, stepId: string) => void;
};

export const useTasks = create<TasksState>()(
  persist(
    (set, get) => {
      const update = (id: string, change: (t: Task) => Partial<Task>) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, ...change(t), updatedAt: new Date().toISOString() } : t,
          ),
        }));

      return {
        tasks: [],
        addTask: (rawTitle) => {
          const title = rawTitle.trim().slice(0, MAX_TITLE_LENGTH);
          if (!title) return false;
          const now = new Date().toISOString();
          set((s) => ({
            tasks: [{ id: newId(), title, status: 'inbox', steps: [], createdAt: now, updatedAt: now }, ...s.tasks],
          }));
          return true;
        },
        deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
        // Picked tasks go to the end of the list, so Today shows them in the order you chose them.
        moveToToday: (id) => {
          if (get().tasks.filter((t) => t.status === 'today').length >= MAX_TODAY) return false;
          update(id, () => ({ status: 'today' }));
          set((s) => ({ tasks: [...s.tasks.filter((t) => t.id !== id), ...s.tasks.filter((t) => t.id === id)] }));
          return true;
        },
        // Back to the top of Brain dump, where you'll see it.
        notToday: (id) => {
          update(id, () => ({ status: 'inbox' }));
          set((s) => ({ tasks: [...s.tasks.filter((t) => t.id === id), ...s.tasks.filter((t) => t.id !== id)] }));
        },
        completeTask: (id) => update(id, () => ({ status: 'done' })),
        addStep: (taskId, rawTitle) => {
          const title = rawTitle.trim().slice(0, MAX_TITLE_LENGTH);
          if (!title) return;
          update(taskId, (t) => ({ steps: [...t.steps, { id: newId(), title, done: false }] }));
        },
        toggleStep: (taskId, stepId) =>
          update(taskId, (t) => ({
            steps: t.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done } : st)),
          })),
        deleteStep: (taskId, stepId) =>
          update(taskId, (t) => ({ steps: t.steps.filter((st) => st.id !== stepId) })),
      };
    },
    {
      name: 'adhd-planner/tasks',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ tasks: s.tasks }),
    },
  ),
);

export const selectInbox = (s: TasksState) => s.tasks.filter((t) => t.status === 'inbox');
export const selectToday = (s: TasksState) => s.tasks.filter((t) => t.status === 'today');

/** True once saved tasks have been loaded from storage. */
export function useTasksHydrated() {
  return useSyncExternalStore(useTasks.persist.onFinishHydration, useTasks.persist.hasHydrated);
}
