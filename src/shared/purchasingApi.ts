import type {
  CreatePurchaseOrderRequest,
  CreateSupplierRequest,
  ListPurchaseOrdersRequest,
  ListPurchaseOrdersResponse,
  ListSuppliersRequest,
  ListSuppliersResponse,
  PurchaseOrderMutationResponse,
  ReceivePurchaseOrderRequest,
  ReceivePurchaseOrderResponse,
  SupplierMutationResponse,
} from './purchasing';

export const PURCHASING_IPC_CHANNELS = {
  createSupplier:
    'purchasing:create-supplier',
  listSuppliers:
    'purchasing:list-suppliers',
  createPurchaseOrder:
    'purchasing:create-purchase-order',
  listPurchaseOrders:
    'purchasing:list-purchase-orders',
  receivePurchaseOrder:
    'purchasing:receive-purchase-order',
} as const;

export interface PurchasingElectronAPI {
  createSupplier:
    (
      request:
        CreateSupplierRequest,
    ) => Promise<SupplierMutationResponse>;
  listSuppliers:
    (
      request:
        ListSuppliersRequest,
    ) => Promise<ListSuppliersResponse>;
  createPurchaseOrder:
    (
      request:
        CreatePurchaseOrderRequest,
    ) => Promise<PurchaseOrderMutationResponse>;
  listPurchaseOrders:
    (
      request:
        ListPurchaseOrdersRequest,
    ) => Promise<ListPurchaseOrdersResponse>;
  receivePurchaseOrder:
    (
      request:
        ReceivePurchaseOrderRequest,
    ) => Promise<ReceivePurchaseOrderResponse>;
}
