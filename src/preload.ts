import {
  contextBridge,
  ipcRenderer,
} from 'electron';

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

const kuboElectronAPI: KuboElectronAPI = {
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
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);