import {
  ipcMain,
} from 'electron';

import {
  BLING_IPC_CHANNELS,
} from '../shared/blingApi';

import {
  enqueueBlingSync,
  getBlingConfig,
  getBlingDiagnostic,
  runBlingQueue,
  saveBlingConfig,
} from './blingIntegration';

export function registerBlingIpcHandlers():
void {
  Object
    .values(
      BLING_IPC_CHANNELS,
    )
    .forEach(
      (channel) => {
        ipcMain.removeHandler(channel);
      },
    );

  ipcMain.handle(
    BLING_IPC_CHANNELS.getConfig,
    (_event, request) => getBlingConfig(request),
  );
  ipcMain.handle(
    BLING_IPC_CHANNELS.saveConfig,
    (_event, request) => saveBlingConfig(request),
  );
  ipcMain.handle(
    BLING_IPC_CHANNELS.enqueueSync,
    (_event, request) => enqueueBlingSync(request),
  );
  ipcMain.handle(
    BLING_IPC_CHANNELS.runQueue,
    (_event, request) => runBlingQueue(request),
  );
  ipcMain.handle(
    BLING_IPC_CHANNELS.getDiagnostic,
    (_event, request) => getBlingDiagnostic(request),
  );
}
