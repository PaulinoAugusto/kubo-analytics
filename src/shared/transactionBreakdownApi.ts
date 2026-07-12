import type {
  ShopeeTransactionBreakdownResponse,
} from './transactionBreakdown';

export const TRANSACTION_BREAKDOWN_CHANNELS = {
  getShopeeTransactionBreakdown:
    'database:get-shopee-transaction-breakdown',
} as const;

export interface TransactionBreakdownElectronAPI {
  getShopeeTransactionBreakdown:
    () => Promise<
      ShopeeTransactionBreakdownResponse
    >;
}