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

  effectiveTo?:
    string | null;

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

  effectiveTo?:
    string | null;
}

export interface CreateProductCostResponse {
  product:
    ProductCost | null;

  error?:
    string;
}

export interface UpdateProductCostRequest {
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

  effectiveFrom:
    string;

  effectiveTo?:
    string | null;

  status:
    ProductCostStatus;
}

export interface UpdateProductCostResponse {
  product:
    ProductCost | null;

  error?:
    string;
}

export interface DeleteProductCostRequest {
  id:
    number;

  projectId:
    number;
}

export interface DeleteProductCostResponse {
  deleted:
    boolean;

  deletedId:
    number | null;

  error?:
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

export interface CreateOperatingExpenseResponse {
  expense:
    OperatingExpense | null;

  error?:
    string;
}

export interface UpdateOperatingExpenseRequest {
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
}

export interface UpdateOperatingExpenseResponse {
  expense:
    OperatingExpense | null;

  error?:
    string;
}

export interface DeleteOperatingExpenseRequest {
  id:
    number;

  projectId:
    number;
}

export interface DeleteOperatingExpenseResponse {
  deleted:
    boolean;

  deletedId:
    number | null;

  error?:
    string;
}

export interface GetCostsRequest {
  projectId:
    number;

  periodStart?:
    string | null;

  periodEnd?:
    string | null;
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
