export type SupplierStatus =
  | 'active'
  | 'inactive';

export type PurchaseOrderStatus =
  | 'draft'
  | 'approved'
  | 'sent'
  | 'in_production'
  | 'in_transit'
  | 'partially_received'
  | 'received'
  | 'cancelled';

export interface Supplier {
  id:
    number;
  projectId:
    number;
  name:
    string;
  legalName:
    string | null;
  country:
    string;
  currency:
    string;
  contact:
    string | null;
  averageLeadTimeDays:
    number;
  minimumOrderQuantity:
    number;
  notes:
    string | null;
  status:
    SupplierStatus;
  createdAt:
    string;
  updatedAt:
    string;
}

export interface PurchaseOrderItem {
  id:
    number;
  purchaseOrderId:
    number;
  productId:
    number;
  internalSku:
    string;
  productName:
    string;
  quantity:
    number;
  unitCost:
    number;
  freight:
    number;
  taxes:
    number;
  insurance:
    number;
  expenses:
    number;
  discounts:
    number;
  totalCost:
    number;
  estimatedUnitCost:
    number;
  receivedQuantity:
    number;
  divergenceQuantity:
    number;
  notes:
    string | null;
}

export interface PurchaseOrder {
  id:
    number;
  projectId:
    number;
  internalNumber:
    string;
  supplierId:
    number;
  supplierName:
    string;
  currency:
    string;
  exchangeRate:
    number;
  orderDate:
    string;
  expectedDate:
    string | null;
  status:
    PurchaseOrderStatus;
  allocationMethod:
    string;
  notes:
    string | null;
  items:
    PurchaseOrderItem[];
  createdAt:
    string;
  updatedAt:
    string;
}

export interface CreateSupplierRequest {
  projectId:
    number;
  name:
    string;
  legalName?:
    string | null;
  country:
    string;
  currency:
    string;
  contact?:
    string | null;
  averageLeadTimeDays:
    number;
  minimumOrderQuantity:
    number;
  notes?:
    string | null;
}

export interface SupplierMutationResponse {
  supplier:
    Supplier | null;
  error?:
    string;
}

export interface CreatePurchaseOrderItemRequest {
  productId:
    number;
  quantity:
    number;
  unitCost:
    number;
  freight?:
    number;
  taxes?:
    number;
  insurance?:
    number;
  expenses?:
    number;
  discounts?:
    number;
  notes?:
    string | null;
}

export interface CreatePurchaseOrderRequest {
  projectId:
    number;
  internalNumber:
    string;
  supplierId:
    number;
  currency:
    string;
  exchangeRate:
    number;
  orderDate:
    string;
  expectedDate?:
    string | null;
  status:
    PurchaseOrderStatus;
  allocationMethod:
    string;
  notes?:
    string | null;
  items:
    CreatePurchaseOrderItemRequest[];
}

export interface PurchaseOrderMutationResponse {
  purchaseOrder:
    PurchaseOrder | null;
  error?:
    string;
}

export interface ReceivePurchaseOrderItemRequest {
  itemId:
    number;
  quantity:
    number;
}

export interface ReceivePurchaseOrderRequest {
  projectId:
    number;
  purchaseOrderId:
    number;
  locationId:
    number;
  receivedAt:
    string;
  allowOverReceiving?:
    boolean;
  items:
    ReceivePurchaseOrderItemRequest[];
}

export interface ReceivePurchaseOrderResponse {
  purchaseOrder:
    PurchaseOrder | null;
  movementsCreated:
    number;
  error?:
    string;
}

export interface ListSuppliersRequest {
  projectId:
    number;
}

export interface ListSuppliersResponse {
  suppliers:
    Supplier[];
  error?:
    string;
}

export interface ListPurchaseOrdersRequest {
  projectId:
    number;
}

export interface ListPurchaseOrdersResponse {
  purchaseOrders:
    PurchaseOrder[];
  error?:
    string;
}
