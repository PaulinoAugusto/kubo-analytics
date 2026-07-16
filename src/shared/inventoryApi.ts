import type {
  CreateInventoryLocationRequest,
  CreateInventoryLocationResponse,
  CreateInventoryMovementRequest,
  CreateInventoryMovementResponse,
  ListInventoryBalancesRequest,
  ListInventoryBalancesResponse,
  ListInventoryMovementsRequest,
  ListInventoryMovementsResponse,
} from './inventory';

export const INVENTORY_IPC_CHANNELS = {
  createLocation:
    'inventory:create-location',
  createMovement:
    'inventory:create-movement',
  listMovements:
    'inventory:list-movements',
  listBalances:
    'inventory:list-balances',
} as const;

export interface InventoryElectronAPI {
  createInventoryLocation:
    (
      request:
        CreateInventoryLocationRequest,
    ) => Promise<CreateInventoryLocationResponse>;
  createInventoryMovement:
    (
      request:
        CreateInventoryMovementRequest,
    ) => Promise<CreateInventoryMovementResponse>;
  listInventoryMovements:
    (
      request:
        ListInventoryMovementsRequest,
    ) => Promise<ListInventoryMovementsResponse>;
  listInventoryBalances:
    (
      request:
        ListInventoryBalancesRequest,
    ) => Promise<ListInventoryBalancesResponse>;
}
