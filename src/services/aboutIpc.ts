import {
  ipcMain,
} from 'electron';

import type {
  GetAboutInfoResponse,
} from '../shared/about';
import {
  ABOUT_IPC_CHANNELS,
} from '../shared/aboutApi';
import {
  getAboutInfo,
} from './aboutService';

let isHandlerRegistered =
  false;

export function registerAboutIpcHandlers():
void {
  if (isHandlerRegistered) {
    return;
  }

  ipcMain.handle(
    ABOUT_IPC_CHANNELS
      .getAboutInfo,
    (): GetAboutInfoResponse =>
      getAboutInfo(),
  );

  isHandlerRegistered =
    true;
}
