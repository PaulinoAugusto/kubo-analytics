export type ShopeeTransactionCategoryId =
  | 'order_income'
  | 'withdrawal'
  | 'ads_payment'
  | 'adjustment'
  | 'other';

export interface ShopeeTransactionCategorySummary {
  id:
    ShopeeTransactionCategoryId;

  label:
    string;

  transactionCount:
    number;

  inflow:
    number;

  outflow:
    number;

  netMovement:
    number;
}

export interface ShopeeTransactionBreakdownSummary {
  transactionCount:
    number;

  orderIncome:
    number;

  orderReversals:
    number;

  netOrderIncome:
    number;

  withdrawals:
    number;

  adsPayments:
    number;

  adjustmentsInflow:
    number;

  adjustmentsOutflow:
    number;

  netAdjustments:
    number;

  otherInflow:
    number;

  otherOutflow:
    number;

  operationalMovementBeforeWithdrawals:
    number;

  walletNetMovement:
    number;
}

export interface ShopeeTransactionBreakdownReport {
  summary:
    ShopeeTransactionBreakdownSummary;

  categories:
    ShopeeTransactionCategorySummary[];
}

export interface ShopeeTransactionBreakdownResponse {
  report:
    ShopeeTransactionBreakdownReport | null;

  error?:
    string;
}