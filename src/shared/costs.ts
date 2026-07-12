export type ProductCostStatus =
  | 'active'
  | 'inactive';

export type OperatingExpenseCategory =
  | 'advertising'
  | 'tax'
  | 'accounting'
  | 'software'
  | 'packaging'
  | 'freight'
  | 'payroll'
  | 'inventory'
  | 'other';

export type OperatingExpenseRecurrence =
  | 'one_time'
  | 'monthly'
  | 'weekly'
  | 'annual';

export interface ProductCost {
  id:
    number;

  projectId:
    number;

  sku:
    string;

  productName:
    string;

  unitCost:
    number;

  status:
    ProductCostStatus;

  effectiveFrom:
    string;

  createdAt:
    string;

  updatedAt:
    string;
}

export interface CreateProductCostRequest {
  projectId:
    number;

  sku:
    string;

  productName:
    string;

  unitCost:
    number;

  effectiveFrom:
    string;
}

export interface OperatingExpense {
  id:
    number;

  projectId:
    number;

  expenseDate:
    string;

  category:
    OperatingExpenseCategory;

  description:
    string;

  amount:
    number;

  recurrence:
    OperatingExpenseRecurrence;

  createdAt:
    string;

  updatedAt:
    string;
}

export interface CreateOperatingExpenseRequest {
  projectId:
    number;

  expenseDate:
    string;

  category:
    OperatingExpenseCategory;

  description:
    string;

  amount:
    number;

  recurrence:
    OperatingExpenseRecurrence;
}

export interface CostSummary {
  activeProductCount:
    number;

  totalOperatingExpenses:
    number;

  advertisingExpenses:
    number;

  taxExpenses:
    number;

  inventoryExpenses:
    number;

  otherExpenses:
    number;
}

export interface CostsResponse {
  products:
    ProductCost[];

  expenses:
    OperatingExpense[];

  summary:
    CostSummary;

  error?:
    string;
}