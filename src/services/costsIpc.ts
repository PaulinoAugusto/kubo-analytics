import {
  ipcMain,
} from 'electron';

import {
  COSTS_IPC_CHANNELS,
} from '../shared/costsApi';

import {
  createOperatingExpense,
  createProductCost,
  getCosts,
} from './costsQueries';

export function registerCostsIpcHandlers():
void {
  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .getCosts,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .createProductCost,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .createOperatingExpense,
  );

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .getCosts,

    (
      _event,
      request,
    ) =>
      getCosts(
        request,
      ),
  );

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .createProductCost,

    (
      _event,
      request,
    ) =>
      createProductCost(
        request,
      ),
  );

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .createOperatingExpense,

    (
      _event,
      request,
    ) =>
      createOperatingExpense(
        request,
      ),
  );
}
