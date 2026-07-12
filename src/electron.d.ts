import type {
  CostsElectronAPI,
} from './shared/costsApi';

import type {
  DatabaseElectronAPI,
} from './shared/databaseApi';

import type {
  KuboElectronAPI,
} from './shared/imports';

import type {
  TransactionBreakdownElectronAPI,
} from './shared/transactionBreakdownApi';

declare global {
  interface Window {
    kuboAPI:
      KuboElectronAPI &
      DatabaseElectronAPI &
      TransactionBreakdownElectronAPI &
      CostsElectronAPI;
  }
}

export {};