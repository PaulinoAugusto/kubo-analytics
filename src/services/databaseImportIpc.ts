import {
  ipcMain,
} from 'electron';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from '../shared/databaseImports';

import {
  DATABASE_IPC_CHANNELS,
} from '../shared/databaseApi';

import {
  saveShopeeBalanceImport,
} from './databaseImports';

import {
  getSavedShopeeBalanceImports,
} from './databaseImportQueries';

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

  isHandlerRegistered =
    true;
}