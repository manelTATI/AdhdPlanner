// All reads/writes go to the LOCAL database. They work offline and are instant.
// PowerSync uploads the changes to Supabase in the background when online.
import { useQuery } from '@powersync/react';

import { db } from '../powersync';
import type { TaskRecord } from '../schema';

export const MAX_TITLE_LENGTH = 500;

export type Task = TaskRecord & { id: string };

/** Live list of inbox tasks, newest first. Re-renders when the data changes (local or synced). */
export function useInboxTasks() {
  return useQuery<Task>(
    `SELECT * FROM tasks
     WHERE status = 'inbox' AND deleted_at IS NULL
     ORDER BY created_at DESC`,
  );
}

/** Adds a task to the inbox. Returns false if the title is empty. */
export async function addTask(userId: string, rawTitle: string): Promise<boolean> {
  const title = rawTitle.trim().slice(0, MAX_TITLE_LENGTH);
  if (!title) return false;
  const now = new Date().toISOString();
  await db.execute(
    `INSERT INTO tasks (id, user_id, title, status, created_at, updated_at)
     VALUES (uuid(), ?, ?, 'inbox', ?, ?)`,
    [userId, title, now, now],
  );
  return true;
}
