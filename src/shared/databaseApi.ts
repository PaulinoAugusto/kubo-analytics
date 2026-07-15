import type {
  DatabaseHealthResponse,
} from './database';
import type {
  CreateDatabaseBackupRequest,
  CreateDatabaseBackupResponse,
  ListDatabaseBackupsResponse,
  OpenDatabaseBackupsFolderResponse,
} from './databaseBackup';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
  SaveShopeeOrdersImportRequest,
  SaveShopeeOrdersImportResponse,
} from './databaseImports';

import type {
  OverviewDashboardResponse,
} from './dashboard';

export const DATABASE_IPC_CHANNELS = {
  getHealth:
    'database:get-health',

  createBackup:
    'database:create-backup',

  listBackups:
    'database:list-backups',

  openBackupsFolder:
    'database:open-backups-folder',

  saveShopeeBalanceImport:
    'database:save-shopee-balance-import',

  saveShopeeOrdersImport:
    'database:save-shopee-orders-import',

  getSavedShopeeBalanceImports:
    'database:get-saved-shopee-balance-imports',

  getOverviewDashboard:
    'database:get-overview-dashboard',
} as const;

export interface DatabaseElectronAPI {
  getDatabaseHealth: (
  ) => Promise<DatabaseHealthResponse>;

  createDatabaseBackup: (
    request?:
      CreateDatabaseBackupRequest,
  ) => Promise<CreateDatabaseBackupResponse>;

  listDatabaseBackups: (
  ) => Promise<ListDatabaseBackupsResponse>;

  openDatabaseBackupsFolder: (
  ) => Promise<OpenDatabaseBackupsFolderResponse>;

  saveShopeeBalanceImport: (
    request:
      SaveShopeeBalanceImportRequest,
  ) => Promise<SaveShopeeBalanceImportResponse>;

  saveShopeeOrdersImport: (
    request:
      SaveShopeeOrdersImportRequest,
  ) => Promise<SaveShopeeOrdersImportResponse>;

  getSavedShopeeBalanceImports: (
  ) => Promise<GetSavedShopeeBalanceImportsResponse>;

  getOverviewDashboard: (
  ) => Promise<OverviewDashboardResponse>;
}
