import {
  ipcMain,
} from 'electron';

import {
  REPLENISHMENT_IPC_CHANNELS,
} from '../shared/replenishmentApi';

import {
  getReplenishmentPlan,
} from './replenishmentQueries';

export function registerReplenishmentIpcHandlers():
void {
  ipcMain.removeHandler(
    REPLENISHMENT_IPC_CHANNELS
      .getPlan,
  );

  ipcMain.handle(
    REPLENISHMENT_IPC_CHANNELS
      .getPlan,
    (
      _event,
      request,
    ) =>
      getReplenishmentPlan(
        request,
      ),
  );
}
