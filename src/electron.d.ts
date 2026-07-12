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
      TransactionBreakdownElectronAPI;
  }
}

export {};