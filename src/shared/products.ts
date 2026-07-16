export type ProductStatus =
  | 'active'
  | 'inactive';

export type ProductMappingStatus =
  | 'linked'
  | 'suggested'
  | 'conflict'
  | 'unlinked'
  | 'inactive';

export type ProductMappingOrigin =
  | 'manual'
  | 'import'
  | 'suggestion';

export interface ProductDimensions {
  lengthCm:
    number | null;
  widthCm:
    number | null;
  heightCm:
    number | null;
}

export interface ProductMasterItem {
  id:
    number;
  projectId:
    number;
  internalSku:
    string;
  name:
    string;
  shortDescription:
    string | null;
  brand:
    string;
  category:
    string;
  variant:
    string;
  status:
    ProductStatus;
  barcode:
    string | null;
  unitOfMeasure:
    string;
  weightGrams:
    number | null;
  dimensions:
    ProductDimensions;
  primarySupplier:
    string | null;
  replenishmentLeadTimeDays:
    number;
  minimumStock:
    number;
  safetyStock:
    number;
  unitsPerBox:
    number;
  referenceStandardCost:
    number | null;
  createdAt:
    string;
  updatedAt:
    string;
}

export interface ProductExternalMapping {
  id:
    number;
  projectId:
    number;
  marketplace:
    string;
  store:
    string;
  externalProductId:
    string | null;
  externalVariantId:
    string | null;
  externalSku:
    string;
  externalName:
    string;
  productId:
    number | null;
  internalSku:
    string | null;
  productName:
    string | null;
  status:
    ProductMappingStatus;
  linkedAt:
    string | null;
  origin:
    ProductMappingOrigin;
  notes:
    string | null;
  createdAt:
    string;
  updatedAt:
    string;
}

export interface ProductMasterFilters {
  search?:
    string | null;
  status?:
    ProductStatus | null;
  category?:
    string | null;
  brand?:
    string | null;
}

export interface ProductMappingFilters {
  marketplace?:
    string | null;
  store?:
    string | null;
  status?:
    ProductMappingStatus | null;
  search?:
    string | null;
}

export interface ListProductsRequest
  extends ProductMasterFilters {
  projectId:
    number;
  page?:
    number;
  pageSize?:
    number;
}

export interface ListProductsResponse {
  products:
    ProductMasterItem[];
  total:
    number;
  page:
    number;
  pageSize:
    number;
  error?:
    string;
}

export interface ProductDetailsResponse {
  product:
    ProductMasterItem | null;
  mappings:
    ProductExternalMapping[];
  error?:
    string;
}

export interface ProductMasterInput {
  projectId:
    number;
  internalSku:
    string;
  name:
    string;
  shortDescription?:
    string | null;
  brand:
    string;
  category:
    string;
  variant:
    string;
  barcode?:
    string | null;
  unitOfMeasure:
    string;
  weightGrams?:
    number | null;
  lengthCm?:
    number | null;
  widthCm?:
    number | null;
  heightCm?:
    number | null;
  primarySupplier?:
    string | null;
  replenishmentLeadTimeDays:
    number;
  minimumStock:
    number;
  safetyStock:
    number;
  unitsPerBox:
    number;
  referenceStandardCost?:
    number | null;
}

export type CreateProductRequest =
  ProductMasterInput;

export interface UpdateProductRequest
  extends ProductMasterInput {
  id:
    number;
  status:
    ProductStatus;
}

export interface ProductMutationResponse {
  product:
    ProductMasterItem | null;
  error?:
    string;
}

export interface ChangeProductStatusRequest {
  id:
    number;
  projectId:
    number;
  status:
    ProductStatus;
}

export interface ProductMappingInput {
  projectId:
    number;
  marketplace:
    string;
  store:
    string;
  externalProductId?:
    string | null;
  externalVariantId?:
    string | null;
  externalSku:
    string;
  externalName:
    string;
  productId?:
    number | null;
  status:
    ProductMappingStatus;
  origin:
    ProductMappingOrigin;
  notes?:
    string | null;
}

export type UpsertProductMappingRequest =
  ProductMappingInput;

export interface ProductMappingMutationResponse {
  mapping:
    ProductExternalMapping | null;
  duplicate:
    boolean;
  conflict:
    boolean;
  error?:
    string;
}

export interface ListProductMappingsRequest
  extends ProductMappingFilters {
  projectId:
    number;
  productId?:
    number | null;
  page?:
    number;
  pageSize?:
    number;
}

export interface ListProductMappingsResponse {
  mappings:
    ProductExternalMapping[];
  total:
    number;
  page:
    number;
  pageSize:
    number;
  error?:
    string;
}

export interface ProductLinkIssue {
  code:
    | 'DUPLICATE_EXTERNAL_SKU'
    | 'EXTERNAL_SKU_WITHOUT_PRODUCT'
    | 'CONFLICTING_PRODUCT_LINK';
  severity:
    'warning'
    | 'error';
  message:
    string;
  marketplace:
    string;
  store:
    string;
  externalSku:
    string;
  mappingIds:
    number[];
}

export interface ListProductLinkIssuesRequest {
  projectId:
    number;
}

export interface ListProductLinkIssuesResponse {
  issues:
    ProductLinkIssue[];
  error?:
    string;
}
