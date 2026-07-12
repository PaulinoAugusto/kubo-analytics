import {
  contextBridge,
  ipcRenderer,
} from 'electron';

import {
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
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);