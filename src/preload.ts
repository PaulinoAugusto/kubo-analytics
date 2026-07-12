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
  AnalyzeImportFilesResult,
  KuboElectronAPI,
  ParseShopeeBalanceRequest,
  ParseShopeeBalanceResponse,
  SelectImportFilesResult,
} from './shared/imports';

import {
  IPC_CHANNELS,
} from './shared/imports';

const kuboElectronAPI:
KuboElectronAPI &
DatabaseElectronAPI = {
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
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);