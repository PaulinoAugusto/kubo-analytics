import {
  ipcMain,
} from 'electron';

import {
  INVENTORY_IPC_CHANNELS,
} from '../shared/inventoryApi';

import {
  createInventoryLocation,
  createInventoryMovement,
  listInventoryBalances,
  listInventoryMovements,
} from './inventoryQueries';

export function registerInventoryIpcHandlers():
void {
  Object
    .values(
      INVENTORY_IPC_CHANNELS,
    )
    .forEach(
      (channel) => {
        ipcMain.removeHandler(channel);
      },
    );

  ipcMain.handle(
    INVENTORY_IPC_CHANNELS
      .createLocation,
    (
      _event,
      request,
    ) =>
      createInventoryLocation(request),
  );

  ipcMain.handle(
    INVENTORY_IPC_CHANNELS
      .createMovement,
    (
      _event,
      request,
    ) =>
      createInventoryMovement(request),
  );

  ipcMain.handle(
    INVENTORY_IPC_CHANNELS
      .listMovements,
    (
      _event,
      request,
    ) =>
      listInventoryMovements(request),
  );

  ipcMain.handle(
    INVENTORY_IPC_CHANNELS
      .listBalances,
    (
      _event,
      request,
    ) =>
      listInventoryBalances(request),
  );
}
