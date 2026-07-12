import type {
  DatabaseElectronAPI,
} from './shared/databaseApi';

import type {
  KuboElectronAPI,
} from './shared/imports';

declare global {
  interface Window {
    kuboAPI:
      KuboElectronAPI &
      DatabaseElectronAPI;
  }
}

export {};