// Browser database (PowerSync web, beta). Data is saved in the browser (IndexedDB/OPFS).
// The worker file lives in public/@powersync/, copied there by `npm install` (postinstall).
import { AppSchema } from './schema';
import { PowerSyncDatabase } from '@powersync/web';

const WORKER = '/@powersync/worker.js';

export const isExpoGo = false;

export const db = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'adhdplanner.db', worker: WORKER },
  sync: { worker: WORKER },
});
