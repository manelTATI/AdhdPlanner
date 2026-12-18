// The "connector" links PowerSync to Supabase in two directions:
//  1. authenticator: hands PowerSync the user's Supabase login token, so the
//     PowerSync service knows WHO is asking and only sends that user's rows (download).
//  2. upload: sends changes made on this device to Supabase (upload).
//     Supabase's row-level security checks every write.
import type { Authenticator, MutationUploader } from '@powersync/common';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

/** Tables this app is allowed to upload to. Anything else is ignored. */
const UPLOADABLE_TABLES = new Set(['tasks']);

// Postgres error codes that will never succeed on retry, e.g. a broken
// constraint (23xxx), bad data (22xxx) or "not allowed" by RLS (42501).
// We drop those changes so the upload queue does not get stuck forever.
const FATAL_PG_CODES = [/^22...$/, /^23...$/, /^42501$/];

let mustRefresh = false;

export const authenticator: Authenticator = {
  async resolveCredentials() {
    if (mustRefresh) {
      mustRefresh = false;
      await supabase.auth.refreshSession();
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) throw new Error('Not signed in');
    return data.session.access_token;
  },
  invalidateCredentials() {
    mustRefresh = true;
  },
};

export const upload: MutationUploader = async ({ database }) => {
  const transaction = await database.getNextCrudTransaction();
  if (!transaction) return;

  try {
    for (const op of transaction.crud) {
      if (!UPLOADABLE_TABLES.has(op.table)) {
        console.warn(`[sync] skipping change to unknown table "${op.table}"`);
        continue;
      }
      const table = supabase.from(op.table);
      let result;
      switch (op.op) {
        case 'PUT':
          result = await table.upsert({ ...op.opData, id: op.id });
          break;
        case 'PATCH':
          result = await table.update(op.opData ?? {}).eq('id', op.id);
          break;
        case 'DELETE':
          result = await table.delete().eq('id', op.id);
          break;
      }
      if (result?.error) throw result.error;
    }
    await transaction.complete();
  } catch (err: unknown) {
    const code = typeof err === 'object' && err && 'code' in err ? String(err.code) : '';
    if (FATAL_PG_CODES.some((re) => re.test(code))) {
      // Permanent error: log and discard so later changes can still upload.
      console.error('[sync] change rejected by server, discarding:', err);
      await transaction.complete();
    } else {
      // Network / temporary error: rethrow and PowerSync retries automatically.
      throw err;
    }
  }
};

export const powerSyncEndpoint = env.powerSyncUrl;
