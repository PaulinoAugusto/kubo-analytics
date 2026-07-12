import {
  ipcMain,
} from 'electron';

import {
  COSTS_IPC_CHANNELS,
} from '../shared/costsApi';

import {
  createOperatingExpense,
  createProductCost,
  deleteOperatingExpense,
  deleteProductCost,
  getCosts,
  updateOperatingExpense,
  updateProductCost,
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
      .updateProductCost,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .deleteProductCost,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .createOperatingExpense,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .updateOperatingExpense,
  );

  ipcMain.removeHandler(
    COSTS_IPC_CHANNELS
      .deleteOperatingExpense,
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
      .updateProductCost,

    (
      _event,
      request,
    ) =>
      updateProductCost(
        request,
      ),
  );

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .deleteProductCost,

    (
      _event,
      request,
    ) =>
      deleteProductCost(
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

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .updateOperatingExpense,

    (
      _event,
      request,
    ) =>
      updateOperatingExpense(
        request,
      ),
  );

  ipcMain.handle(
    COSTS_IPC_CHANNELS
      .deleteOperatingExpense,

    (
      _event,
      request,
    ) =>
      deleteOperatingExpense(
        request,
      ),
  );
}
