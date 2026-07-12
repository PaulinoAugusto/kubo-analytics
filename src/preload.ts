import {
  contextBridge,
  ipcRenderer,
} from 'electron';

import {
  AnalyzeImportFilesResult,
  IPC_CHANNELS,
  KuboElectronAPI,
  SelectImportFilesResult,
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
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);