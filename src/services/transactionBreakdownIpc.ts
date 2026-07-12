import {
  ipcMain,
} from 'electron';

import {
  TRANSACTION_BREAKDOWN_CHANNELS,
} from '../shared/transactionBreakdownApi';

import {
  getShopeeTransactionBreakdown,
} from './transactionBreakdownQueries';

export function registerTransactionBreakdownIpcHandler():
void {
  ipcMain.removeHandler(
    TRANSACTION_BREAKDOWN_CHANNELS
      .getShopeeTransactionBreakdown,
  );

  ipcMain.handle(
    TRANSACTION_BREAKDOWN_CHANNELS
      .getShopeeTransactionBreakdown,

    () =>
      getShopeeTransactionBreakdown(),
  );
}