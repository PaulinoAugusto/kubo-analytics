import {
  ipcMain,
} from 'electron';

import {
  PURCHASING_IPC_CHANNELS,
} from '../shared/purchasingApi';

import {
  createPurchaseOrder,
  createSupplier,
  listPurchaseOrders,
  listSuppliers,
  receivePurchaseOrder,
} from './purchasingQueries';

export function registerPurchasingIpcHandlers():
void {
  Object
    .values(
      PURCHASING_IPC_CHANNELS,
    )
    .forEach(
      (channel) => {
        ipcMain.removeHandler(channel);
      },
    );

  ipcMain.handle(
    PURCHASING_IPC_CHANNELS.createSupplier,
    (_event, request) => createSupplier(request),
  );
  ipcMain.handle(
    PURCHASING_IPC_CHANNELS.listSuppliers,
    (_event, request) => listSuppliers(request),
  );
  ipcMain.handle(
    PURCHASING_IPC_CHANNELS.createPurchaseOrder,
    (_event, request) => createPurchaseOrder(request),
  );
  ipcMain.handle(
    PURCHASING_IPC_CHANNELS.listPurchaseOrders,
    (_event, request) => listPurchaseOrders(request),
  );
  ipcMain.handle(
    PURCHASING_IPC_CHANNELS.receivePurchaseOrder,
    (_event, request) => receivePurchaseOrder(request),
  );
}
