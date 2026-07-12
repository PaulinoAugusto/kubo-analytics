import type {
  CostsResponse,
  CreateOperatingExpenseRequest,
  CreateOperatingExpenseResponse,
  CreateProductCostRequest,
  CreateProductCostResponse,
  DeleteOperatingExpenseRequest,
  DeleteOperatingExpenseResponse,
  DeleteProductCostRequest,
  DeleteProductCostResponse,
  GetCostsRequest,
  UpdateOperatingExpenseRequest,
  UpdateOperatingExpenseResponse,
  UpdateProductCostRequest,
  UpdateProductCostResponse,
} from './costs';

export const COSTS_IPC_CHANNELS = {
  getCosts:
    'costs:get-costs',

  createProductCost:
    'costs:create-product-cost',

  updateProductCost:
    'costs:update-product-cost',

  deleteProductCost:
    'costs:delete-product-cost',

  createOperatingExpense:
    'costs:create-operating-expense',

  updateOperatingExpense:
    'costs:update-operating-expense',

  deleteOperatingExpense:
    'costs:delete-operating-expense',
} as const;

export interface CostsElectronAPI {
  getCosts:
    (
      request:
        GetCostsRequest,
    ) => Promise<
      CostsResponse
    >;

  createProductCost:
    (
      request:
        CreateProductCostRequest,
    ) => Promise<
      CreateProductCostResponse
    >;

  updateProductCost:
    (
      request:
        UpdateProductCostRequest,
    ) => Promise<
      UpdateProductCostResponse
    >;

  deleteProductCost:
    (
      request:
        DeleteProductCostRequest,
    ) => Promise<
      DeleteProductCostResponse
    >;

  createOperatingExpense:
    (
      request:
        CreateOperatingExpenseRequest,
    ) => Promise<
      CreateOperatingExpenseResponse
    >;

  updateOperatingExpense:
    (
      request:
        UpdateOperatingExpenseRequest,
    ) => Promise<
      UpdateOperatingExpenseResponse
    >;

  deleteOperatingExpense:
    (
      request:
        DeleteOperatingExpenseRequest,
    ) => Promise<
      DeleteOperatingExpenseResponse
    >;
}
