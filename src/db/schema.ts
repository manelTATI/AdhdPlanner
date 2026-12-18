// The LOCAL database shape (SQLite on each device).
// Must match backend/supabase/migrations/0001_tasks.sql.
// PowerSync adds the `id` column automatically (a text uuid).
// SQLite has no uuid/timestamp types, so those are stored as text.
import { column, Schema, Table } from './sdk';

const tasks = new Table(
  {
    user_id: column.text,
    title: column.text,
    status: column.text, // 'inbox' | 'today' | 'done' | 'someday'
    created_at: column.text,
    updated_at: column.text,
    deleted_at: column.text, // null = not deleted ("soft delete")
  },
  { indexes: { by_status: ['status', 'created_at'] } },
);

export const AppSchema = new Schema({ tasks });

export type Database = (typeof AppSchema)['types'];
export type TaskRecord = Database['tasks'];
export type TaskStatus = 'inbox' | 'today' | 'done' | 'someday';
