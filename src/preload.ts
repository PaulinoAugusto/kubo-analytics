import {
  contextBridge,
  ipcRenderer,
} from 'electron';

import type {
  DatabaseElectronAPI,
} from './shared/databaseApi';

import {
  DATABASE_IPC_CHANNELS,
} from './shared/databaseApi';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from './shared/databaseImports';

import type {
  OverviewDashboardResponse,
} from './shared/dashboard';

import type {
  AnalyzeImportFilesResult,
  KuboElectronAPI,
  ParseShopeeBalanceRequest,
  ParseShopeeBalanceResponse,
  SelectImportFilesResult,
} from './shared/imports';

import {
  IPC_CHANNELS,
} from './shared/imports';

import {
  TRANSACTION_BREAKDOWN_CHANNELS,
  type TransactionBreakdownElectronAPI,
} from './shared/transactionBreakdownApi';

const kuboElectronAPI:
KuboElectronAPI &
DatabaseElectronAPI &
TransactionBreakdownElectronAPI = {
  selectImportFiles:
    (): Promise<SelectImportFilesResult> =>
      ipcRenderer.invoke(
        IPC_CHANNELS.selectImportFiles,
      ),

  analyzeImportFiles: (
    filePaths: string[],
  ): Promise<AnalyzeImportFilesResult> =>
    ipcRenderer.invoke(
      IPC_CHANNELS.analyzeImportFiles,
      filePaths,
    ),

  parseShopeeBalanceReport: (
    request: ParseShopeeBalanceRequest,
  ): Promise<ParseShopeeBalanceResponse> =>
    ipcRenderer.invoke(
      IPC_CHANNELS.parseShopeeBalanceReport,
      request,
    ),

  getDatabaseHealth:
    () =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS.getHealth,
      ),

  saveShopeeBalanceImport: (
    request:
      SaveShopeeBalanceImportRequest,
  ): Promise<SaveShopeeBalanceImportResponse> =>
    ipcRenderer.invoke(
      DATABASE_IPC_CHANNELS
        .saveShopeeBalanceImport,
      request,
    ),

  getSavedShopeeBalanceImports:
    (): Promise<GetSavedShopeeBalanceImportsResponse> =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS
          .getSavedShopeeBalanceImports,
      ),

  getOverviewDashboard:
    (): Promise<OverviewDashboardResponse> =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS
          .getOverviewDashboard,
      ),

  getShopeeTransactionBreakdown:
    () =>
      ipcRenderer.invoke(
        TRANSACTION_BREAKDOWN_CHANNELS
          .getShopeeTransactionBreakdown,
      ),
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);