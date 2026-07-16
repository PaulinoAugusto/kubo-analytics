import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  MarketplaceId,
} from '../shared/imports';

import type {
  ChangeProductStatusRequest,
  CreateProductRequest,
  ListProductLinkIssuesResponse,
  ListProductMappingsRequest,
  ListProductMappingsResponse,
  ListProductsRequest,
  ListProductsResponse,
  ProductDetailsResponse,
  ProductExternalMapping,
  ProductLinkIssue,
  ProductMappingMutationResponse,
  ProductMappingOrigin,
  ProductMappingStatus,
  ProductMasterItem,
  ProductMutationResponse,
  ProductStatus,
  UpdateProductRequest,
  UpsertProductMappingRequest,
} from '../shared/products';

import {
  getDatabase,
} from './database';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';
import {
  ensureProductsSchema,
} from './productsSchema';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

type SqlParameter =
  string | number | null;

interface CountRow {
  count:
    number | bigint | string;
}

interface ProductRow {
  id:
    number | bigint | string;
  project_id:
    number | bigint | string;
  internal_sku:
    string;
  name:
    string;
  short_description:
    string | null;
  brand:
    string;
  category:
    string;
  variant:
    string;
  status:
    string;
  barcode:
    string | null;
  unit_of_measure:
    string;
  weight_grams:
    number | bigint | string | null;
  length_cm:
    number | bigint | string | null;
  width_cm:
    number | bigint | string | null;
  height_cm:
    number | bigint | string | null;
  primary_supplier:
    string | null;
  replenishment_lead_time_days:
    number | bigint | string;
  minimum_stock:
    number | bigint | string;
  safety_stock:
    number | bigint | string;
  units_per_box:
    number | bigint | string;
  reference_standard_cost:
    number | bigint | string | null;
  created_at:
    string;
  updated_at:
    string;
}

interface MappingRow {
  id:
    number | bigint | string;
  project_id:
    number | bigint | string;
  marketplace:
    string;
  store:
    string;
  external_product_id:
    string | null;
  external_variant_id:
    string | null;
  external_sku:
    string;
  external_name:
    string;
  product_id:
    number | bigint | string | null;
  internal_sku:
    string | null;
  product_name:
    string | null;
  status:
    string;
  linked_at:
    string | null;
  origin:
    string;
  notes:
    string | null;
  created_at:
    string;
  updated_at:
    string;
}

const PRODUCT_STATUSES:
readonly ProductStatus[] = [
  'active',
  'inactive',
];

const MAPPING_STATUSES:
readonly ProductMappingStatus[] = [
  'linked',
  'suggested',
  'conflict',
  'unlinked',
  'inactive',
];

const MAPPING_ORIGINS:
readonly ProductMappingOrigin[] = [
  'manual',
  'import',
  'suggestion',
];

const OPERATION_LOG_MARKETPLACES:
readonly MarketplaceId[] = [
  'shopee',
  'tiktok_shop',
  'mercado_livre',
  'unknown',
];

function getErrorMessage(
  error:
    unknown,
): string {
  if (
    error instanceof Error
  ) {
    return error.message;
  }

  return String(error);
}

function convertToNumber(
  value:
    unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (
    typeof value === 'bigint'
  ) {
    return Number(value);
  }

  if (
    typeof value === 'string'
  ) {
    const parsedValue =
      Number(value);

    if (
      Number.isFinite(
        parsedValue,
      )
    ) {
      return parsedValue;
    }
  }

  return 0;
}

function convertToNullableNumber(
  value:
    unknown,
): number | null {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  return convertToNumber(
    value,
  );
}

function normalizePage(
  value:
    number | undefined,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return DEFAULT_PAGE;
  }

  return value;
}

function normalizePageSize(
  value:
    number | undefined,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return DEFAULT_PAGE_SIZE;
  }

  return Math.min(
    value,
    MAX_PAGE_SIZE,
  );
}

function isPositiveInteger(
  value:
    unknown,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  );
}

function isNonNegativeNumber(
  value:
    unknown,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isNullableNonNegativeNumber(
  value:
    unknown,
): value is number | null | undefined {
  return (
    value === null ||
    value === undefined ||
    isNonNegativeNumber(value)
  );
}

function normalizeText(
  value:
    string | null | undefined,
): string | null {
  const normalized =
    value?.trim() ?? '';

  return normalized || null;
}

function requireText(
  value:
    string,
  message:
    string,
): string {
  const normalized =
    value.trim();

  if (!normalized) {
    throw new Error(message);
  }

  return normalized;
}

function ensureProjectExists(
  database:
    DatabaseSync,
  projectId:
    number,
): void {
  const project =
    database
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
        LIMIT 1;
      `)
      .get(
        projectId,
      );

  if (!project) {
    throw new Error(
      `O projeto ${projectId} nao foi encontrado.`,
    );
  }
}

function isProductStatus(
  value:
    string,
): value is ProductStatus {
  return PRODUCT_STATUSES.includes(
    value as ProductStatus,
  );
}

function isMappingStatus(
  value:
    string,
): value is ProductMappingStatus {
  return MAPPING_STATUSES.includes(
    value as ProductMappingStatus,
  );
}

function isMappingOrigin(
  value:
    string,
): value is ProductMappingOrigin {
  return MAPPING_ORIGINS.includes(
    value as ProductMappingOrigin,
  );
}

function toOperationLogMarketplace(
  value:
    string,
): MarketplaceId | null {
  return OPERATION_LOG_MARKETPLACES.includes(
    value as MarketplaceId,
  )
    ? value as MarketplaceId
    : null;
}

function validateProductInput(
  request:
    CreateProductRequest | UpdateProductRequest,
): {
  internalSku: string;
  name: string;
  shortDescription: string | null;
  brand: string;
  category: string;
  variant: string;
  barcode: string | null;
  unitOfMeasure: string;
  primarySupplier: string | null;
} {
  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado e invalido.',
    );
  }

  if (
    'id' in request &&
    !isPositiveInteger(
      request.id,
    )
  ) {
    throw new Error(
      'O produto informado e invalido.',
    );
  }

  if (
    'status' in request &&
    !isProductStatus(
      request.status,
    )
  ) {
    throw new Error(
      'O status do produto e invalido.',
    );
  }

  if (
    !Number.isInteger(
      request.replenishmentLeadTimeDays,
    ) ||
    request.replenishmentLeadTimeDays < 0
  ) {
    throw new Error(
      'O prazo de reposicao deve ser um inteiro maior ou igual a zero.',
    );
  }

  if (
    !Number.isInteger(
      request.unitsPerBox,
    ) ||
    request.unitsPerBox < 1
  ) {
    throw new Error(
      'A quantidade por caixa deve ser maior ou igual a um.',
    );
  }

  if (
    !isNonNegativeNumber(
      request.minimumStock,
    ) ||
    !isNonNegativeNumber(
      request.safetyStock,
    ) ||
    !isNullableNonNegativeNumber(
      request.weightGrams,
    ) ||
    !isNullableNonNegativeNumber(
      request.lengthCm,
    ) ||
    !isNullableNonNegativeNumber(
      request.widthCm,
    ) ||
    !isNullableNonNegativeNumber(
      request.heightCm,
    ) ||
    !isNullableNonNegativeNumber(
      request.referenceStandardCost,
    )
  ) {
    throw new Error(
      'Valores numericos do produto devem ser maiores ou iguais a zero.',
    );
  }

  return {
    internalSku:
      requireText(
        request.internalSku,
        'O SKU interno e obrigatorio.',
      ),
    name:
      requireText(
        request.name,
        'O nome do produto e obrigatorio.',
      ),
    shortDescription:
      normalizeText(
        request.shortDescription,
      ),
    brand:
      requireText(
        request.brand,
        'A marca e obrigatoria.',
      ),
    category:
      requireText(
        request.category,
        'A categoria e obrigatoria.',
      ),
    variant:
      requireText(
        request.variant,
        'A variante e obrigatoria.',
      ),
    barcode:
      normalizeText(
        request.barcode,
      ),
    unitOfMeasure:
      requireText(
        request.unitOfMeasure,
        'A unidade de medida e obrigatoria.',
      ),
    primarySupplier:
      normalizeText(
        request.primarySupplier,
      ),
  };
}

function validateMappingInput(
  request:
    UpsertProductMappingRequest,
): {
  marketplace: string;
  store: string;
  externalProductId: string | null;
  externalVariantId: string | null;
  externalSku: string;
  externalName: string;
  productId: number | null;
  notes: string | null;
} {
  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado e invalido.',
    );
  }

  if (
    request.productId !== null &&
    request.productId !== undefined &&
    !isPositiveInteger(
      request.productId,
    )
  ) {
    throw new Error(
      'O produto vinculado e invalido.',
    );
  }

  if (
    !isMappingStatus(
      request.status,
    )
  ) {
    throw new Error(
      'O status do vinculo e invalido.',
    );
  }

  if (
    !isMappingOrigin(
      request.origin,
    )
  ) {
    throw new Error(
      'A origem do vinculo e invalida.',
    );
  }

  const productId =
    request.productId ?? null;

  if (
    request.status === 'linked' &&
    productId === null
  ) {
    throw new Error(
      'Vinculos ativos precisam de produto interno.',
    );
  }

  if (
    request.status === 'suggested' &&
    request.origin !== 'suggestion'
  ) {
    throw new Error(
      'Sugestoes de vinculo devem usar origem suggestion.',
    );
  }

  return {
    marketplace:
      requireText(
        request.marketplace,
        'O marketplace e obrigatorio.',
      ).toLowerCase(),
    store:
      requireText(
        request.store,
        'A loja e obrigatoria.',
      ),
    externalProductId:
      normalizeText(
        request.externalProductId,
      ),
    externalVariantId:
      normalizeText(
        request.externalVariantId,
      ),
    externalSku:
      requireText(
        request.externalSku,
        'O SKU externo e obrigatorio.',
      ),
    externalName:
      requireText(
        request.externalName,
        'O nome externo e obrigatorio.',
      ),
    productId,
    notes:
      normalizeText(
        request.notes,
      ),
  };
}

function convertProductRow(
  row:
    ProductRow,
): ProductMasterItem {
  if (
    !isProductStatus(
      row.status,
    )
  ) {
    throw new Error(
      `Status de produto invalido: ${row.status}`,
    );
  }

  return {
    id:
      convertToNumber(row.id),
    projectId:
      convertToNumber(row.project_id),
    internalSku:
      row.internal_sku,
    name:
      row.name,
    shortDescription:
      row.short_description,
    brand:
      row.brand,
    category:
      row.category,
    variant:
      row.variant,
    status:
      row.status,
    barcode:
      row.barcode,
    unitOfMeasure:
      row.unit_of_measure,
    weightGrams:
      convertToNullableNumber(
        row.weight_grams,
      ),
    dimensions: {
      lengthCm:
        convertToNullableNumber(
          row.length_cm,
        ),
      widthCm:
        convertToNullableNumber(
          row.width_cm,
        ),
      heightCm:
        convertToNullableNumber(
          row.height_cm,
        ),
    },
    primarySupplier:
      row.primary_supplier,
    replenishmentLeadTimeDays:
      convertToNumber(
        row.replenishment_lead_time_days,
      ),
    minimumStock:
      convertToNumber(
        row.minimum_stock,
      ),
    safetyStock:
      convertToNumber(
        row.safety_stock,
      ),
    unitsPerBox:
      convertToNumber(
        row.units_per_box,
      ),
    referenceStandardCost:
      convertToNullableNumber(
        row.reference_standard_cost,
      ),
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function convertMappingRow(
  row:
    MappingRow,
): ProductExternalMapping {
  if (
    !isMappingStatus(
      row.status,
    )
  ) {
    throw new Error(
      `Status de vinculo invalido: ${row.status}`,
    );
  }

  if (
    !isMappingOrigin(
      row.origin,
    )
  ) {
    throw new Error(
      `Origem de vinculo invalida: ${row.origin}`,
    );
  }

  return {
    id:
      convertToNumber(row.id),
    projectId:
      convertToNumber(row.project_id),
    marketplace:
      row.marketplace,
    store:
      row.store,
    externalProductId:
      row.external_product_id,
    externalVariantId:
      row.external_variant_id,
    externalSku:
      row.external_sku,
    externalName:
      row.external_name,
    productId:
      convertToNullableNumber(
        row.product_id,
      ),
    internalSku:
      row.internal_sku,
    productName:
      row.product_name,
    status:
      row.status,
    linkedAt:
      row.linked_at,
    origin:
      row.origin,
    notes:
      row.notes,
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function getProductByIdInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
  id:
    number,
): ProductMasterItem | null {
  const row =
    database
      .prepare(`
        SELECT *
        FROM products
        WHERE project_id = ?
          AND id = ?
        LIMIT 1;
      `)
      .get(
        projectId,
        id,
      ) as
      | ProductRow
      | undefined;

  return row
    ? convertProductRow(
      row,
    )
    : null;
}

function getMappingByIdInDatabase(
  database:
    DatabaseSync,
  id:
    number,
): ProductExternalMapping | null {
  const row =
    database
      .prepare(`
        SELECT
          mapping.*,
          product.internal_sku,
          product.name AS product_name
        FROM product_external_mappings mapping
        LEFT JOIN products product
          ON product.id = mapping.product_id
        WHERE mapping.id = ?
        LIMIT 1;
      `)
      .get(
        id,
      ) as
      | MappingRow
      | undefined;

  return row
    ? convertMappingRow(
      row,
    )
    : null;
}

function audit(
  database:
    DatabaseSync,
  input:
    {
      projectId: number;
      productId?: number | null;
      mappingId?: number | null;
      action: string;
      details: Record<string, string | number | boolean | null>;
    },
): void {
  database
    .prepare(`
      INSERT INTO product_audit_logs (
        project_id,
        product_id,
        mapping_id,
        action,
        details_json,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?);
    `)
    .run(
      input.projectId,
      input.productId ?? null,
      input.mappingId ?? null,
      input.action,
      JSON.stringify(input.details),
      new Date().toISOString(),
    );
}

function createSearchClause(
  fields:
    string[],
  search:
    string | null | undefined,
  conditions:
    string[],
  parameters:
    SqlParameter[],
): void {
  const normalizedSearch =
    normalizeText(
      search,
    );

  if (!normalizedSearch) {
    return;
  }

  conditions.push(
    `(${fields.map(
      (field) =>
        `${field} LIKE ?`,
    ).join(' OR ')})`,
  );

  const searchParameter =
    `%${normalizedSearch}%`;

  fields.forEach(() => {
    parameters.push(
      searchParameter,
    );
  });
}

function buildProductsWhereClause(
  request:
    ListProductsRequest,
): {
  sql: string;
  parameters: SqlParameter[];
} {
  const conditions = [
    'project_id = ?',
  ];
  const parameters:
  SqlParameter[] = [
    request.projectId,
  ];

  if (request.status) {
    conditions.push(
      'status = ?',
    );
    parameters.push(
      request.status,
    );
  }

  const category =
    normalizeText(
      request.category,
    );

  if (category) {
    conditions.push(
      'category = ?',
    );
    parameters.push(
      category,
    );
  }

  const brand =
    normalizeText(
      request.brand,
    );

  if (brand) {
    conditions.push(
      'brand = ?',
    );
    parameters.push(
      brand,
    );
  }

  createSearchClause(
    [
      'internal_sku',
      'name',
      'brand',
      'category',
      'variant',
      'barcode',
    ],
    request.search,
    conditions,
    parameters,
  );

  return {
    sql:
      `WHERE ${conditions.join(' AND ')}`,
    parameters,
  };
}

function buildMappingsWhereClause(
  request:
    ListProductMappingsRequest,
): {
  sql: string;
  parameters: SqlParameter[];
} {
  const conditions = [
    'mapping.project_id = ?',
  ];
  const parameters:
  SqlParameter[] = [
    request.projectId,
  ];

  if (
    request.productId !== null &&
    request.productId !== undefined
  ) {
    conditions.push(
      'mapping.product_id = ?',
    );
    parameters.push(
      request.productId,
    );
  }

  if (request.status) {
    conditions.push(
      'mapping.status = ?',
    );
    parameters.push(
      request.status,
    );
  }

  const marketplace =
    normalizeText(
      request.marketplace,
    );

  if (marketplace) {
    conditions.push(
      'mapping.marketplace = ?',
    );
    parameters.push(
      marketplace.toLowerCase(),
    );
  }

  const store =
    normalizeText(
      request.store,
    );

  if (store) {
    conditions.push(
      'mapping.store = ?',
    );
    parameters.push(
      store,
    );
  }

  createSearchClause(
    [
      'mapping.external_sku',
      'mapping.external_name',
      'mapping.external_product_id',
      'mapping.external_variant_id',
      'product.internal_sku',
      'product.name',
    ],
    request.search,
    conditions,
    parameters,
  );

  return {
    sql:
      `WHERE ${conditions.join(' AND ')}`,
    parameters,
  };
}

export function listProductsInDatabase(
  database:
    DatabaseSync,
  request:
    ListProductsRequest,
): ListProductsResponse {
  try {
    ensureProductsSchema(
      database,
    );

    if (
      !isPositiveInteger(
        request.projectId,
      )
    ) {
      throw new Error(
        'O projeto informado e invalido.',
      );
    }

    if (
      request.status &&
      !isProductStatus(
        request.status,
      )
    ) {
      throw new Error(
        'O status informado e invalido.',
      );
    }

    const page =
      normalizePage(
        request.page,
      );
    const pageSize =
      normalizePageSize(
        request.pageSize,
      );
    const whereClause =
      buildProductsWhereClause(
        request,
      );

    const totalRow =
      database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM products
          ${whereClause.sql};
        `)
        .get(
          ...whereClause.parameters,
        ) as
        | CountRow
        | undefined;

    const rows =
      database
        .prepare(`
          SELECT *
          FROM products
          ${whereClause.sql}
          ORDER BY
            CASE WHEN status = 'active' THEN 0 ELSE 1 END,
            name ASC,
            internal_sku ASC,
            id ASC
          LIMIT ?
          OFFSET ?;
        `)
        .all(
          ...whereClause.parameters,
          pageSize,
          (
            page - 1
          ) * pageSize,
        ) as unknown as
        ProductRow[];

    return {
      products:
        rows.map(
          convertProductRow,
        ),
      total:
        convertToNumber(
          totalRow?.count,
        ),
      page,
      pageSize,
    };
  } catch (error) {
    return {
      products: [],
      total: 0,
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      error:
        `Nao foi possivel consultar produtos. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getProductDetailsInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
  id:
    number,
): ProductDetailsResponse {
  try {
    ensureProductsSchema(
      database,
    );

    if (
      !isPositiveInteger(projectId) ||
      !isPositiveInteger(id)
    ) {
      throw new Error(
        'O produto informado e invalido.',
      );
    }

    const product =
      getProductByIdInDatabase(
        database,
        projectId,
        id,
      );

    if (!product) {
      throw new Error(
        'Produto nao encontrado.',
      );
    }

    const mappings =
      listProductMappingsInDatabase(
        database,
        {
          projectId,
          productId:
            id,
          page:
            1,
          pageSize:
            100,
        },
      );

    return {
      product,
      mappings:
        mappings.mappings,
    };
  } catch (error) {
    return {
      product: null,
      mappings: [],
      error:
        `Nao foi possivel consultar o produto. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function createProductInDatabase(
  database:
    DatabaseSync,
  request:
    CreateProductRequest,
): ProductMutationResponse {
  ensureProductsSchema(
    database,
  );

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_master_create',
        friendlyMessage:
          'Cadastro de produto iniciado.',
      },
    );

  try {
    const normalized =
      validateProductInput(
        request,
      );

    ensureProjectExists(
      database,
      request.projectId,
    );

    const now =
      new Date().toISOString();

    database.exec(
      'BEGIN IMMEDIATE;',
    );

    try {
      const insertResult =
        database
          .prepare(`
            INSERT INTO products (
              project_id,
              internal_sku,
              name,
              short_description,
              brand,
              category,
              variant,
              status,
              barcode,
              unit_of_measure,
              weight_grams,
              length_cm,
              width_cm,
              height_cm,
              primary_supplier,
              replenishment_lead_time_days,
              minimum_stock,
              safety_stock,
              units_per_box,
              reference_standard_cost,
              created_at,
              updated_at
            )
            VALUES (
              ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            );
          `)
          .run(
            request.projectId,
            normalized.internalSku,
            normalized.name,
            normalized.shortDescription,
            normalized.brand,
            normalized.category,
            normalized.variant,
            normalized.barcode,
            normalized.unitOfMeasure,
            request.weightGrams ?? null,
            request.lengthCm ?? null,
            request.widthCm ?? null,
            request.heightCm ?? null,
            normalized.primarySupplier,
            request.replenishmentLeadTimeDays,
            request.minimumStock,
            request.safetyStock,
            request.unitsPerBox,
            request.referenceStandardCost ?? null,
            now,
            now,
          );

      const productId =
        convertToNumber(
          insertResult.lastInsertRowid,
        );

      audit(
        database,
        {
          projectId:
            request.projectId,
          productId,
          action:
            'product_created',
          details: {
            internalSku:
              normalized.internalSku,
          },
        },
      );

      database.exec(
        'COMMIT;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'success',
          rowsInserted:
            1,
          friendlyMessage:
            'Produto cadastrado.',
          summary: {
            productId,
            internalSku:
              normalized.internalSku,
          },
        },
      );

      return {
        product:
          getProductByIdInDatabase(
            database,
            request.projectId,
            productId,
          ),
      };
    } catch (error) {
      database.exec(
        'ROLLBACK;',
      );
      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_MASTER_CREATE_FAILED',
        friendlyMessage:
          'Falha ao cadastrar produto.',
        technicalMessage,
      },
    );

    return {
      product: null,
      error:
        `Nao foi possivel cadastrar o produto. Detalhe: ${technicalMessage}`,
    };
  }
}

export function updateProductInDatabase(
  database:
    DatabaseSync,
  request:
    UpdateProductRequest,
): ProductMutationResponse {
  ensureProductsSchema(
    database,
  );

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_master_update',
        friendlyMessage:
          'Edicao de produto iniciada.',
      },
    );

  try {
    const normalized =
      validateProductInput(
        request,
      );

    ensureProjectExists(
      database,
      request.projectId,
    );

    const current =
      getProductByIdInDatabase(
        database,
        request.projectId,
        request.id,
      );

    if (!current) {
      throw new Error(
        'Produto nao encontrado.',
      );
    }

    if (
      current.internalSku !==
      normalized.internalSku
    ) {
      throw new Error(
        'O SKU interno nao pode ser substituido silenciosamente. Inative este produto e cadastre outro SKU.',
      );
    }

    const now =
      new Date().toISOString();

    database.exec(
      'BEGIN IMMEDIATE;',
    );

    try {
      const updateResult =
        database
          .prepare(`
            UPDATE products
            SET
              name = ?,
              short_description = ?,
              brand = ?,
              category = ?,
              variant = ?,
              status = ?,
              barcode = ?,
              unit_of_measure = ?,
              weight_grams = ?,
              length_cm = ?,
              width_cm = ?,
              height_cm = ?,
              primary_supplier = ?,
              replenishment_lead_time_days = ?,
              minimum_stock = ?,
              safety_stock = ?,
              units_per_box = ?,
              reference_standard_cost = ?,
              updated_at = ?
            WHERE id = ?
              AND project_id = ?;
          `)
          .run(
            normalized.name,
            normalized.shortDescription,
            normalized.brand,
            normalized.category,
            normalized.variant,
            request.status,
            normalized.barcode,
            normalized.unitOfMeasure,
            request.weightGrams ?? null,
            request.lengthCm ?? null,
            request.widthCm ?? null,
            request.heightCm ?? null,
            normalized.primarySupplier,
            request.replenishmentLeadTimeDays,
            request.minimumStock,
            request.safetyStock,
            request.unitsPerBox,
            request.referenceStandardCost ?? null,
            now,
            request.id,
            request.projectId,
          );

      if (
        convertToNumber(
          updateResult.changes,
        ) !== 1
      ) {
        throw new Error(
          'Produto nao atualizado.',
        );
      }

      audit(
        database,
        {
          projectId:
            request.projectId,
          productId:
            request.id,
          action:
            'product_updated',
          details: {
            internalSku:
              normalized.internalSku,
            status:
              request.status,
          },
        },
      );

      database.exec(
        'COMMIT;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'success',
          rowsUpdated:
            1,
          friendlyMessage:
            'Produto atualizado.',
          summary: {
            productId:
              request.id,
          },
        },
      );

      return {
        product:
          getProductByIdInDatabase(
            database,
            request.projectId,
            request.id,
          ),
      };
    } catch (error) {
      database.exec(
        'ROLLBACK;',
      );
      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_MASTER_UPDATE_FAILED',
        friendlyMessage:
          'Falha ao atualizar produto.',
        technicalMessage,
      },
    );

    return {
      product: null,
      error:
        `Nao foi possivel atualizar o produto. Detalhe: ${technicalMessage}`,
    };
  }
}

export function changeProductStatusInDatabase(
  database:
    DatabaseSync,
  request:
    ChangeProductStatusRequest,
): ProductMutationResponse {
  const product =
    getProductDetailsInDatabase(
      database,
      request.projectId,
      request.id,
    ).product;

  if (!product) {
    return {
      product: null,
      error:
        'Produto nao encontrado.',
    };
  }

  return updateProductInDatabase(
    database,
    {
      id:
        product.id,
      projectId:
        product.projectId,
      internalSku:
        product.internalSku,
      name:
        product.name,
      shortDescription:
        product.shortDescription,
      brand:
        product.brand,
      category:
        product.category,
      variant:
        product.variant,
      status:
        request.status,
      barcode:
        product.barcode,
      unitOfMeasure:
        product.unitOfMeasure,
      weightGrams:
        product.weightGrams,
      lengthCm:
        product.dimensions.lengthCm,
      widthCm:
        product.dimensions.widthCm,
      heightCm:
        product.dimensions.heightCm,
      primarySupplier:
        product.primarySupplier,
      replenishmentLeadTimeDays:
        product.replenishmentLeadTimeDays,
      minimumStock:
        product.minimumStock,
      safetyStock:
        product.safetyStock,
      unitsPerBox:
        product.unitsPerBox,
      referenceStandardCost:
        product.referenceStandardCost,
    },
  );
}

function ensureProductBelongsToProject(
  database:
    DatabaseSync,
  projectId:
    number,
  productId:
    number,
): void {
  const product =
    getProductByIdInDatabase(
      database,
      projectId,
      productId,
    );

  if (!product) {
    throw new Error(
      'O produto interno vinculado nao foi encontrado.',
    );
  }
}

function hasConflictingProductLink(
  database:
    DatabaseSync,
  input:
    {
      projectId: number;
      marketplace: string;
      store: string;
      externalSku: string;
      productId: number | null;
    },
): boolean {
  if (input.productId === null) {
    return false;
  }

  const existing =
    database
      .prepare(`
        SELECT product_id
        FROM product_external_mappings
        WHERE project_id = ?
          AND marketplace = ?
          AND store = ?
          AND LOWER(TRIM(external_sku)) = LOWER(TRIM(?))
          AND product_id IS NOT NULL
          AND product_id <> ?
          AND status <> 'inactive'
        LIMIT 1;
      `)
      .get(
        input.projectId,
        input.marketplace,
        input.store,
        input.externalSku,
        input.productId,
      );

  return Boolean(existing);
}

export function upsertProductMappingInDatabase(
  database:
    DatabaseSync,
  request:
    UpsertProductMappingRequest,
): ProductMappingMutationResponse {
  ensureProductsSchema(
    database,
  );

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_mapping_upsert',
        marketplace:
          toOperationLogMarketplace(
            request.marketplace.toLowerCase(),
          ),
        friendlyMessage:
          'Vinculo de SKU externo iniciado.',
      },
    );

  try {
    const normalized =
      validateMappingInput(
        request,
      );

    ensureProjectExists(
      database,
      request.projectId,
    );

    if (
      normalized.productId !== null
    ) {
      ensureProductBelongsToProject(
        database,
        request.projectId,
        normalized.productId,
      );
    }

    const conflict =
      hasConflictingProductLink(
        database,
        {
          projectId:
            request.projectId,
          marketplace:
            normalized.marketplace,
          store:
            normalized.store,
          externalSku:
            normalized.externalSku,
          productId:
            normalized.productId,
        },
      );

    const now =
      new Date().toISOString();
    const linkedAt =
      normalized.productId === null ||
      request.status !== 'linked'
        ? null
        : now;

    database.exec(
      'BEGIN IMMEDIATE;',
    );

    try {
      const existing =
        database
          .prepare(`
            SELECT id
            FROM product_external_mappings
            WHERE project_id = ?
              AND marketplace = ?
              AND store = ?
              AND external_sku = ?
            LIMIT 1;
          `)
          .get(
            request.projectId,
            normalized.marketplace,
            normalized.store,
            normalized.externalSku,
          ) as
          | {
              id:
                number | bigint | string;
            }
          | undefined;

      let mappingId:
      number;
      let duplicate =
        false;

      if (existing) {
        mappingId =
          convertToNumber(
            existing.id,
          );
        duplicate = true;

        database
          .prepare(`
            UPDATE product_external_mappings
            SET
              external_product_id = ?,
              external_variant_id = ?,
              external_name = ?,
              product_id = ?,
              status = ?,
              linked_at = ?,
              origin = ?,
              notes = ?,
              updated_at = ?
            WHERE id = ?;
          `)
          .run(
            normalized.externalProductId,
            normalized.externalVariantId,
            normalized.externalName,
            normalized.productId,
            conflict
              ? 'conflict'
              : request.status,
            linkedAt,
            request.origin,
            normalized.notes,
            now,
            mappingId,
          );
      } else {
        const insertResult =
          database
            .prepare(`
              INSERT INTO product_external_mappings (
                project_id,
                marketplace,
                store,
                external_product_id,
                external_variant_id,
                external_sku,
                external_name,
                product_id,
                status,
                linked_at,
                origin,
                notes,
                created_at,
                updated_at
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            `)
            .run(
              request.projectId,
              normalized.marketplace,
              normalized.store,
              normalized.externalProductId,
              normalized.externalVariantId,
              normalized.externalSku,
              normalized.externalName,
              normalized.productId,
              conflict
                ? 'conflict'
                : request.status,
              linkedAt,
              request.origin,
              normalized.notes,
              now,
              now,
            );

        mappingId =
          convertToNumber(
            insertResult.lastInsertRowid,
          );
      }

      audit(
        database,
        {
          projectId:
            request.projectId,
          productId:
            normalized.productId,
          mappingId,
          action:
            duplicate
              ? 'mapping_updated'
              : 'mapping_created',
          details: {
            marketplace:
              normalized.marketplace,
            store:
              normalized.store,
            externalSku:
              normalized.externalSku,
            conflict,
          },
        },
      );

      database.exec(
        'COMMIT;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            conflict
              ? 'success_with_warnings'
              : 'success',
          rowsInserted:
            duplicate
              ? 0
              : 1,
          rowsUpdated:
            duplicate
              ? 1
              : 0,
          warningsCount:
            conflict
              ? 1
              : 0,
          friendlyMessage:
            conflict
              ? 'Vinculo salvo com conflito para revisao.'
              : 'Vinculo de SKU salvo.',
          summary: {
            mappingId,
            externalSku:
              normalized.externalSku,
          },
        },
      );

      return {
        mapping:
          getMappingByIdInDatabase(
            database,
            mappingId,
          ),
        duplicate,
        conflict,
      };
    } catch (error) {
      database.exec(
        'ROLLBACK;',
      );
      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_MAPPING_UPSERT_FAILED',
        friendlyMessage:
          'Falha ao salvar vinculo de SKU.',
        technicalMessage,
      },
    );

    return {
      mapping: null,
      duplicate: false,
      conflict: false,
      error:
        `Nao foi possivel salvar o vinculo. Detalhe: ${technicalMessage}`,
    };
  }
}

export function listProductMappingsInDatabase(
  database:
    DatabaseSync,
  request:
    ListProductMappingsRequest,
): ListProductMappingsResponse {
  try {
    ensureProductsSchema(
      database,
    );

    if (
      !isPositiveInteger(
        request.projectId,
      )
    ) {
      throw new Error(
        'O projeto informado e invalido.',
      );
    }

    const page =
      normalizePage(
        request.page,
      );
    const pageSize =
      normalizePageSize(
        request.pageSize,
      );
    const whereClause =
      buildMappingsWhereClause(
        request,
      );

    const totalRow =
      database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM product_external_mappings mapping
          LEFT JOIN products product
            ON product.id = mapping.product_id
          ${whereClause.sql};
        `)
        .get(
          ...whereClause.parameters,
        ) as
        | CountRow
        | undefined;

    const rows =
      database
        .prepare(`
          SELECT
            mapping.*,
            product.internal_sku,
            product.name AS product_name
          FROM product_external_mappings mapping
          LEFT JOIN products product
            ON product.id = mapping.product_id
          ${whereClause.sql}
          ORDER BY
            mapping.updated_at DESC,
            mapping.id DESC
          LIMIT ?
          OFFSET ?;
        `)
        .all(
          ...whereClause.parameters,
          pageSize,
          (
            page - 1
          ) * pageSize,
        ) as unknown as
        MappingRow[];

    return {
      mappings:
        rows.map(
          convertMappingRow,
        ),
      total:
        convertToNumber(
          totalRow?.count,
        ),
      page,
      pageSize,
    };
  } catch (error) {
    return {
      mappings: [],
      total: 0,
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      error:
        `Nao foi possivel consultar vinculos. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function listProductLinkIssuesInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
): ListProductLinkIssuesResponse {
  try {
    ensureProductsSchema(
      database,
    );

    if (
      !isPositiveInteger(
        projectId,
      )
    ) {
      throw new Error(
        'O projeto informado e invalido.',
      );
    }

    const issues:
    ProductLinkIssue[] = [];

    const duplicateRows =
      database
        .prepare(`
          SELECT
            marketplace,
            store,
            external_sku,
            GROUP_CONCAT(id) AS ids,
            COUNT(DISTINCT product_id) AS product_count,
            COUNT(*) AS row_count
          FROM product_external_mappings
          WHERE project_id = ?
            AND status <> 'inactive'
          GROUP BY marketplace, store, LOWER(TRIM(external_sku))
          HAVING row_count > 1
             OR product_count > 1;
        `)
        .all(
          projectId,
        ) as unknown as
        Array<{
          marketplace: string;
          store: string;
          external_sku: string;
          ids: string;
          product_count: number | bigint | string;
        }>;

    duplicateRows.forEach(
      (row) => {
        issues.push({
          code:
            convertToNumber(
              row.product_count,
            ) > 1
              ? 'CONFLICTING_PRODUCT_LINK'
              : 'DUPLICATE_EXTERNAL_SKU',
          severity:
            'error',
          message:
            'SKU externo possui duplicidade ou vinculos conflitantes.',
          marketplace:
            row.marketplace,
          store:
            row.store,
          externalSku:
            row.external_sku,
          mappingIds:
            row.ids
              .split(',')
              .map(Number)
              .filter(Number.isFinite),
        });
      },
    );

    const unlinkedRows =
      database
        .prepare(`
          SELECT id, marketplace, store, external_sku
          FROM product_external_mappings
          WHERE project_id = ?
            AND product_id IS NULL
            AND status IN ('unlinked', 'suggested', 'conflict');
        `)
        .all(
          projectId,
        ) as unknown as
        Array<{
          id: number | bigint | string;
          marketplace: string;
          store: string;
          external_sku: string;
        }>;

    unlinkedRows.forEach(
      (row) => {
        issues.push({
          code:
            'EXTERNAL_SKU_WITHOUT_PRODUCT',
          severity:
            'warning',
          message:
            'SKU externo ainda nao possui produto interno vinculado.',
          marketplace:
            row.marketplace,
          store:
            row.store,
          externalSku:
            row.external_sku,
          mappingIds: [
            convertToNumber(
              row.id,
            ),
          ],
        });
      },
    );

    return {
      issues,
    };
  } catch (error) {
    return {
      issues: [],
      error:
        `Nao foi possivel consultar problemas de vinculo. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function listProducts(
  request:
    ListProductsRequest,
): ListProductsResponse {
  return listProductsInDatabase(
    getDatabase(),
    request,
  );
}

export function getProductDetails(
  request:
    { projectId: number; id: number },
): ProductDetailsResponse {
  return getProductDetailsInDatabase(
    getDatabase(),
    request.projectId,
    request.id,
  );
}

export function createProduct(
  request:
    CreateProductRequest,
): ProductMutationResponse {
  return createProductInDatabase(
    getDatabase(),
    request,
  );
}

export function updateProduct(
  request:
    UpdateProductRequest,
): ProductMutationResponse {
  return updateProductInDatabase(
    getDatabase(),
    request,
  );
}

export function changeProductStatus(
  request:
    ChangeProductStatusRequest,
): ProductMutationResponse {
  return changeProductStatusInDatabase(
    getDatabase(),
    request,
  );
}

export function upsertProductMapping(
  request:
    UpsertProductMappingRequest,
): ProductMappingMutationResponse {
  return upsertProductMappingInDatabase(
    getDatabase(),
    request,
  );
}

export function listProductMappings(
  request:
    ListProductMappingsRequest,
): ListProductMappingsResponse {
  return listProductMappingsInDatabase(
    getDatabase(),
    request,
  );
}

export function listProductLinkIssues(
  request:
    { projectId: number },
): ListProductLinkIssuesResponse {
  return listProductLinkIssuesInDatabase(
    getDatabase(),
    request.projectId,
  );
}
