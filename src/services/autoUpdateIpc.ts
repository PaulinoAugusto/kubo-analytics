import {
  ipcMain,
} from 'electron';

import type {
  CheckForUpdateRequest,
  CheckForUpdateResponse,
  GetAutoUpdateStatusRequest,
  GetAutoUpdateStatusResponse,
} from '../shared/autoUpdate';
import {
  AUTO_UPDATE_IPC_CHANNELS,
} from '../shared/autoUpdateApi';
import {
  checkForUpdate,
  getAutoUpdateStatus,
} from './autoUpdateService';

let isHandlerRegistered =
  false;

export function registerAutoUpdateIpcHandlers():
void {
  if (isHandlerRegistered) {
    return;
  }

  ipcMain.handle(
    AUTO_UPDATE_IPC_CHANNELS
      .getStatus,
    (
      _event,
      request:
        GetAutoUpdateStatusRequest,
    ): GetAutoUpdateStatusResponse =>
      getAutoUpdateStatus(
        request,
      ),
  );

  ipcMain.handle(
    AUTO_UPDATE_IPC_CHANNELS
      .checkForUpdate,
    (
      _event,
      request:
        CheckForUpdateRequest,
    ): CheckForUpdateResponse =>
      checkForUpdate(
        request,
      ),
  );

  isHandlerRegistered =
    true;
}
