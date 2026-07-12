import type {
  DatabaseHealthResponse,
} from './database';

export const DATABASE_IPC_CHANNELS = {
  getHealth:
    'database:get-health',
} as const;

export interface DatabaseElectronAPI {
  getDatabaseHealth: (
  ) => Promise<DatabaseHealthResponse>;
}