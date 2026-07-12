import type {
  DatabaseHealthResponse,
} from './database';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from './databaseImports';

import type {
  OverviewDashboardResponse,
} from './dashboard';

export const DATABASE_IPC_CHANNELS = {
  getHealth:
    'database:get-health',

  saveShopeeBalanceImport:
    'database:save-shopee-balance-import',

  getSavedShopeeBalanceImports:
    'database:get-saved-shopee-balance-imports',

  getOverviewDashboard:
    'database:get-overview-dashboard',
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

  getOverviewDashboard: (
  ) => Promise<OverviewDashboardResponse>;
}