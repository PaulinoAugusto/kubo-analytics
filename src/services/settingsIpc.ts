import {
  ipcMain,
} from 'electron';

import type {
  GetOperationalSettingsRequest,
  GetOperationalSettingsResponse,
  RestoreOperationalSettingsRequest,
  RestoreOperationalSettingsResponse,
  SaveOperationalSettingsRequest,
  SaveOperationalSettingsResponse,
} from '../shared/settings';
import {
  SETTINGS_IPC_CHANNELS,
} from '../shared/settingsApi';
import {
  getOperationalSettings,
  restoreOperationalSettings,
  saveOperationalSettings,
} from './settingsService';

let isHandlerRegistered =
  false;

export function registerSettingsIpcHandlers():
void {
  if (isHandlerRegistered) {
    return;
  }

  ipcMain.handle(
    SETTINGS_IPC_CHANNELS
      .getOperationalSettings,
    (
      _event,
      request:
        GetOperationalSettingsRequest,
    ): GetOperationalSettingsResponse =>
      getOperationalSettings(
        request,
      ),
  );

  ipcMain.handle(
    SETTINGS_IPC_CHANNELS
      .saveOperationalSettings,
    (
      _event,
      request:
        SaveOperationalSettingsRequest,
    ): SaveOperationalSettingsResponse =>
      saveOperationalSettings(
        request,
      ),
  );

  ipcMain.handle(
    SETTINGS_IPC_CHANNELS
      .restoreOperationalSettings,
    (
      _event,
      request:
        RestoreOperationalSettingsRequest,
    ): RestoreOperationalSettingsResponse =>
      restoreOperationalSettings(
        request,
      ),
  );

  isHandlerRegistered =
    true;
}
