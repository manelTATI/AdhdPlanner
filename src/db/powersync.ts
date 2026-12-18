// Phone database. (Browser: powersync.web.ts.)
import { SQLJSOpenFactory } from '@powersync/adapter-sql-js';
import Constants, { ExecutionEnvironment } from 'expo-constants';

import { AppSchema } from './schema';
import { PowerSyncDatabase } from './sdk';

const DB_FILE = 'adhdplanner.db';

/** True inside the Expo Go app (which can't load the native SQLite module). */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const db = isExpoGo
  ? // Expo Go: pure-JavaScript SQLite, kept in memory (alpha, dev only).
    new PowerSyncDatabase({ schema: AppSchema, factory: new SQLJSOpenFactory({ dbFilename: DB_FILE }) })
  : // Development/production build: real on-device SQLite (OP-SQLite).
    new PowerSyncDatabase({ schema: AppSchema, database: { dbFilename: DB_FILE } });
