import type {
  DatabaseHealthResponse,
} from './database';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from './databaseImports';

export const DATABASE_IPC_CHANNELS = {
  getHealth:
    'database:get-health',

  saveShopeeBalanceImport:
    'database:save-shopee-balance-import',

  getSavedShopeeBalanceImports:
    'database:get-saved-shopee-balance-imports',
} as const;

export interface DatabaseElectronAPI {
  getDatabaseHealth: (
  ) => Promise<DatabaseHealthResponse>;

  saveShopeeBalanceImport: (
    request:
      SaveShopeeBalanceImportRequest,
  ) => Promise<SaveShopeeBalanceImportResponse>;

  getSavedShopeeBalanceImports: (
  ) => Promise<GetSavedShopeeBalanceImportsResponse>;
}