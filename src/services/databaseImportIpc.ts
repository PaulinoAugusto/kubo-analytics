import {
  ipcMain,
} from 'electron';

import type {
  MarkDashboardAlertReviewedRequest,
  MarkDashboardAlertReviewedResponse,
  OverviewDashboardRequest,
  OverviewDashboardResponse,
} from '../shared/dashboard';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
  SaveShopeeOrdersImportRequest,
  SaveShopeeOrdersImportResponse,
} from '../shared/databaseImports';

import {
  DATABASE_IPC_CHANNELS,
} from '../shared/databaseApi';

import {
  getOverviewDashboard,
  markDashboardAlertReviewed,
} from './dashboardQueries';

import {
  getSavedShopeeBalanceImports,
} from './databaseImportQueries';

import {
  saveShopeeBalanceImport,
} from './databaseImports';
import {
  saveShopeeOrdersImport,
} from './shopeeOrdersImports';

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
      .saveShopeeOrdersImport,

    (
      _event,
      request:
        SaveShopeeOrdersImportRequest,
    ): SaveShopeeOrdersImportResponse =>
      saveShopeeOrdersImport(
        request,
      ),
  );

  ipcMain.handle(
    DATABASE_IPC_CHANNELS
      .getOverviewDashboard,

    (
      _event,
      request?:
        OverviewDashboardRequest,
    ): OverviewDashboardResponse =>
      getOverviewDashboard(
        request,
      ),
  );

  ipcMain.handle(
    DATABASE_IPC_CHANNELS
      .markDashboardAlertReviewed,

    (
      _event,
      request:
        MarkDashboardAlertReviewedRequest,
    ): MarkDashboardAlertReviewedResponse =>
      markDashboardAlertReviewed(
        request,
      ),
  );

  isHandlerRegistered =
    true;
}
