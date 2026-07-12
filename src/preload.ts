import {
  contextBridge,
  ipcRenderer,
} from 'electron';

import {
  COSTS_IPC_CHANNELS,
  type CostsElectronAPI,
} from './shared/costsApi';

import type {
  CreateOperatingExpenseRequest,
  CreateOperatingExpenseResponse,
  CreateProductCostRequest,
  CreateProductCostResponse,
  CostsResponse,
  GetCostsRequest,
} from './shared/costs';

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
TransactionBreakdownElectronAPI &
CostsElectronAPI = {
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

  getCosts:
    (
      request:
        GetCostsRequest,
    ): Promise<CostsResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .getCosts,
        request,
      ),

  createProductCost:
    (
      request:
        CreateProductCostRequest,
    ): Promise<CreateProductCostResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .createProductCost,
        request,
      ),

  createOperatingExpense:
    (
      request:
        CreateOperatingExpenseRequest,
    ): Promise<CreateOperatingExpenseResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .createOperatingExpense,
        request,
      ),
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);
