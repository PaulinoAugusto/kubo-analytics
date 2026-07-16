import type {
  CostsElectronAPI,
} from './shared/costsApi';
import type {
  AboutElectronAPI,
} from './shared/aboutApi';
import type {
  BlingElectronAPI,
} from './shared/blingApi';
import type {
  AutoUpdateElectronAPI,
} from './shared/autoUpdateApi';

import type {
  DatabaseElectronAPI,
} from './shared/databaseApi';

import type {
  KuboElectronAPI,
} from './shared/imports';
import type {
  InventoryElectronAPI,
} from './shared/inventoryApi';

import type {
  ProfitabilityElectronAPI,
} from './shared/profitabilityApi';
import type {
  ProductsElectronAPI,
} from './shared/productsApi';
import type {
  ReplenishmentElectronAPI,
} from './shared/replenishmentApi';
import type {
  PurchasingElectronAPI,
} from './shared/purchasingApi';
import type {
  ReportsElectronAPI,
} from './shared/reportsApi';
import type {
  SettingsElectronAPI,
} from './shared/settingsApi';

import type {
  OperationLogsElectronAPI,
} from './shared/operationLogsApi';

import type {
  TransactionBreakdownElectronAPI,
} from './shared/transactionBreakdownApi';

declare global {
  interface Window {
    kuboAPI:
      KuboElectronAPI &
      DatabaseElectronAPI &
      TransactionBreakdownElectronAPI &
      ProfitabilityElectronAPI &
      OperationLogsElectronAPI &
      CostsElectronAPI &
      ProductsElectronAPI &
      InventoryElectronAPI &
      ReplenishmentElectronAPI &
      PurchasingElectronAPI &
      BlingElectronAPI &
      ReportsElectronAPI &
      SettingsElectronAPI &
      AutoUpdateElectronAPI &
      AboutElectronAPI;
  }
}

export {};
