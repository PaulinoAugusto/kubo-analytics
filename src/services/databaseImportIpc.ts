import {
  ipcMain,
} from 'electron';

import type {
  OverviewDashboardResponse,
} from '../shared/dashboard';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from '../shared/databaseImports';

import {
  DATABASE_IPC_CHANNELS,
} from '../shared/databaseApi';

import {
  getOverviewDashboard,
} from './dashboardQueries';

import {
  getSavedShopeeBalanceImports,
} from './databaseImportQueries';

import {
  saveShopeeBalanceImport,
} from './databaseImports';

let isHandlerRegistered =
  false;

export function registerDatabaseImportIpcHandler() {
  if (isHandlerRegistered) {
    return;
  }

  ipcMain.handle(
    DATABASE_IPC_CHANNELS
      .saveShopeeBalanceImport,

    (
      _event,
      request:
        SaveShopeeBalanceImportRequest,
    ): SaveShopeeBalanceImportResponse =>
      saveShopeeBalanceImport(
        request,
      ),
  );

  ipcMain.handle(
    DATABASE_IPC_CHANNELS
      .getSavedShopeeBalanceImports,

    (): GetSavedShopeeBalanceImportsResponse =>
      getSavedShopeeBalanceImports(),
  );

  ipcMain.handle(
    DATABASE_IPC_CHANNELS
      .getOverviewDashboard,

    (): OverviewDashboardResponse =>
      getOverviewDashboard(),
  );

  isHandlerRegistered =
    true;
}