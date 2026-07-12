import type {
  CostsResponse,
  CreateOperatingExpenseRequest,
  CreateOperatingExpenseResponse,
  CreateProductCostRequest,
  CreateProductCostResponse,
  GetCostsRequest,
} from './costs';

export const COSTS_IPC_CHANNELS = {
  getCosts:
    'costs:get-costs',

  createProductCost:
    'costs:create-product-cost',

  createOperatingExpense:
    'costs:create-operating-expense',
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

  createOperatingExpense:
    (
      request:
        CreateOperatingExpenseRequest,
    ) => Promise<
      CreateOperatingExpenseResponse
    >;
}
