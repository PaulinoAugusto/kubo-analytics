import type {
  ChangeProductStatusRequest,
  ListProductLinkIssuesRequest,
  ListProductLinkIssuesResponse,
  ListProductMappingsRequest,
  ListProductMappingsResponse,
  ListProductsRequest,
  ListProductsResponse,
  ProductDetailsResponse,
  ProductMappingMutationResponse,
  ProductMutationResponse,
  UpsertProductMappingRequest,
  CreateProductRequest,
  UpdateProductRequest,
} from './products';

export const PRODUCTS_IPC_CHANNELS = {
  listProducts:
    'products:list-products',
  getProductDetails:
    'products:get-product-details',
  createProduct:
    'products:create-product',
  updateProduct:
    'products:update-product',
  changeProductStatus:
    'products:change-product-status',
  upsertProductMapping:
    'products:upsert-product-mapping',
  listProductMappings:
    'products:list-product-mappings',
  listProductLinkIssues:
    'products:list-link-issues',
} as const;

export interface ProductsElectronAPI {
  listProducts:
    (
      request:
        ListProductsRequest,
    ) => Promise<ListProductsResponse>;
  getProductDetails:
    (
      request:
        { projectId: number; id: number },
    ) => Promise<ProductDetailsResponse>;
  createProduct:
    (
      request:
        CreateProductRequest,
    ) => Promise<ProductMutationResponse>;
  updateProduct:
    (
      request:
        UpdateProductRequest,
    ) => Promise<ProductMutationResponse>;
  changeProductStatus:
    (
      request:
        ChangeProductStatusRequest,
    ) => Promise<ProductMutationResponse>;
  upsertProductMapping:
    (
      request:
        UpsertProductMappingRequest,
    ) => Promise<ProductMappingMutationResponse>;
  listProductMappings:
    (
      request:
        ListProductMappingsRequest,
    ) => Promise<ListProductMappingsResponse>;
  listProductLinkIssues:
    (
      request:
        ListProductLinkIssuesRequest,
    ) => Promise<ListProductLinkIssuesResponse>;
}
