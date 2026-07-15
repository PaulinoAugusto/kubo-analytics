import {
  ipcMain,
} from 'electron';

import type {
  ProfitabilityPeriodRequest,
  ProfitabilityResponse,
} from '../shared/profitability';

import {
  PROFITABILITY_IPC_CHANNELS,
} from '../shared/profitabilityApi';

import {
  getShopeeProfitability,
} from './profitabilityQueries';

let isHandlerRegistered =
  false;

export function registerProfitabilityIpcHandler():
void {
  if (
    isHandlerRegistered
  ) {
    return;
  }

  ipcMain.handle(
    PROFITABILITY_IPC_CHANNELS
      .getShopeeProfitability,

    (
      _event,
      request:
        ProfitabilityPeriodRequest,
    ): ProfitabilityResponse =>
      getShopeeProfitability(
        request,
      ),
  );

  isHandlerRegistered =
    true;
}
