export type InventoryLocationStatus =
  | 'active'
  | 'inactive';

export type InventoryMovementType =
  | 'initial_stock'
  | 'purchase_in'
  | 'return_in'
  | 'sale_out'
  | 'loss_out'
  | 'damage_out'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'transfer_out'
  | 'transfer_in'
  | 'reserve'
  | 'release_reserve'
  | 'cancel';

export interface InventoryLocation {
  id:
    number;
  projectId:
    number;
  name:
    string;
  status:
    InventoryLocationStatus;
  createdAt:
    string;
  updatedAt:
    string;
}

export interface InventoryMovement {
  id:
    number;
  projectId:
    number;
  productId:
    number;
  internalSku:
    string;
  productName:
    string;
  locationId:
    number;
  locationName:
    string;
  movementType:
    InventoryMovementType;
  quantity:
    number;
  physicalDelta:
    number;
  reservedDelta:
    number;
  occurredAt:
    string;
  sourceDocument:
    string | null;
  channel:
    string | null;
  relatedOrderId:
    string | null;
  relatedBatchId:
    number | null;
  note:
    string | null;
  technicalOrigin:
    string;
  auditOperation:
    string;
  sourceKey:
    string | null;
  createdAt:
    string;
}

export interface InventoryBalance {
  productId:
    number;
  internalSku:
    string;
  productName:
    string;
  locationId:
    number;
  locationName:
    string;
  physicalQuantity:
    number;
  reservedQuantity:
    number;
  availableQuantity:
    number;
}

export interface CreateInventoryLocationRequest {
  projectId:
    number;
  name:
    string;
}

export interface CreateInventoryLocationResponse {
  location:
    InventoryLocation | null;
  error?:
    string;
}

export interface CreateInventoryMovementRequest {
  projectId:
    number;
  productId:
    number;
  locationId:
    number;
  movementType:
    InventoryMovementType;
  quantity:
    number;
  occurredAt:
    string;
  sourceDocument?:
    string | null;
  channel?:
    string | null;
  relatedOrderId?:
    string | null;
  relatedBatchId?:
    number | null;
  note?:
    string | null;
  technicalOrigin:
    string;
  auditOperation:
    string;
  sourceKey?:
    string | null;
  allowNegativeStock?:
    boolean;
}

export interface CreateInventoryMovementResponse {
  movement:
    InventoryMovement | null;
  duplicate:
    boolean;
  warning?:
    string;
  error?:
    string;
}

export interface ListInventoryMovementsRequest {
  projectId:
    number;
  productId?:
    number | null;
  locationId?:
    number | null;
  movementType?:
    InventoryMovementType | null;
  search?:
    string | null;
  page?:
    number;
  pageSize?:
    number;
}

export interface ListInventoryMovementsResponse {
  movements:
    InventoryMovement[];
  total:
    number;
  page:
    number;
  pageSize:
    number;
  error?:
    string;
}

export interface ListInventoryBalancesRequest {
  projectId:
    number;
  productId?:
    number | null;
  locationId?:
    number | null;
  search?:
    string | null;
  page?:
    number;
  pageSize?:
    number;
}

export interface ListInventoryBalancesResponse {
  balances:
    InventoryBalance[];
  total:
    number;
  page:
    number;
  pageSize:
    number;
  error?:
    string;
}
