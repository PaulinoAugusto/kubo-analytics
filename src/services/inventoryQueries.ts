import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  CreateInventoryLocationRequest,
  CreateInventoryLocationResponse,
  CreateInventoryMovementRequest,
  CreateInventoryMovementResponse,
  InventoryBalance,
  InventoryLocation,
  InventoryMovement,
  InventoryMovementType,
  ListInventoryBalancesRequest,
  ListInventoryBalancesResponse,
  ListInventoryMovementsRequest,
  ListInventoryMovementsResponse,
} from '../shared/inventory';

import {
  getDatabase,
} from './database';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';
import {
  ensureInventorySchema,
} from './inventorySchema';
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

interface LocationRow {
  id:
    number | bigint | string;
  project_id:
    number | bigint | string;
  name:
    string;
  status:
    string;
  created_at:
    string;
  updated_at:
    string;
}

interface MovementRow {
  id:
    number | bigint | string;
  project_id:
    number | bigint | string;
  product_id:
    number | bigint | string;
  internal_sku:
    string;
  product_name:
    string;
  location_id:
    number | bigint | string;
  location_name:
    string;
  movement_type:
    string;
  quantity:
    number | bigint | string;
  physical_delta:
    number | bigint | string;
  reserved_delta:
    number | bigint | string;
  occurred_at:
    string;
  source_document:
    string | null;
  channel:
    string | null;
  related_order_id:
    string | null;
  related_batch_id:
    number | bigint | string | null;
  note:
    string | null;
  technical_origin:
    string;
  audit_operation:
    string;
  source_key:
    string | null;
  created_at:
    string;
}

interface BalanceRow {
  product_id:
    number | bigint | string;
  internal_sku:
    string;
  product_name:
    string;
  location_id:
    number | bigint | string;
  location_name:
    string;
  physical_quantity:
    number | bigint | string;
  reserved_quantity:
    number | bigint | string;
}

const MOVEMENT_TYPES:
readonly InventoryMovementType[] = [
  'initial_stock',
  'purchase_in',
  'return_in',
  'sale_out',
  'loss_out',
  'damage_out',
  'adjustment_in',
  'adjustment_out',
  'transfer_out',
  'transfer_in',
  'reserve',
  'release_reserve',
  'cancel',
];

function getErrorMessage(
  error:
    unknown,
): string {
  return error instanceof Error
    ? error.message
    : String(error);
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

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsed =
      Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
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

  return convertToNumber(value);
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

function isMovementType(
  value:
    string,
): value is InventoryMovementType {
  return MOVEMENT_TYPES.includes(
    value as InventoryMovementType,
  );
}

function normalizePage(
  value:
    number | undefined,
): number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  )
    ? value
    : DEFAULT_PAGE;
}

function normalizePageSize(
  value:
    number | undefined,
): number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  )
    ? Math.min(value, MAX_PAGE_SIZE)
    : DEFAULT_PAGE_SIZE;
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

function isIsoDateTime(
  value:
    string,
): boolean {
  const time =
    Date.parse(value);

  return Number.isFinite(time);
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
      .get(projectId);

  if (!project) {
    throw new Error(
      `O projeto ${projectId} nao foi encontrado.`,
    );
  }
}

function ensureProductExists(
  database:
    DatabaseSync,
  projectId:
    number,
  productId:
    number,
): void {
  const product =
    database
      .prepare(`
        SELECT id
        FROM products
        WHERE id = ?
          AND project_id = ?
        LIMIT 1;
      `)
      .get(productId, projectId);

  if (!product) {
    throw new Error(
      'Produto nao encontrado para movimentacao de estoque.',
    );
  }
}

function ensureLocationExists(
  database:
    DatabaseSync,
  projectId:
    number,
  locationId:
    number,
): void {
  const location =
    database
      .prepare(`
        SELECT id
        FROM inventory_locations
        WHERE id = ?
          AND project_id = ?
          AND status = 'active'
        LIMIT 1;
      `)
      .get(locationId, projectId);

  if (!location) {
    throw new Error(
      'Local de estoque nao encontrado ou inativo.',
    );
  }
}

function convertLocationRow(
  row:
    LocationRow,
): InventoryLocation {
  return {
    id:
      convertToNumber(row.id),
    projectId:
      convertToNumber(row.project_id),
    name:
      row.name,
    status:
      row.status === 'inactive'
        ? 'inactive'
        : 'active',
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function convertMovementRow(
  row:
    MovementRow,
): InventoryMovement {
  if (
    !isMovementType(
      row.movement_type,
    )
  ) {
    throw new Error(
      `Tipo de movimentacao invalido: ${row.movement_type}`,
    );
  }

  return {
    id:
      convertToNumber(row.id),
    projectId:
      convertToNumber(row.project_id),
    productId:
      convertToNumber(row.product_id),
    internalSku:
      row.internal_sku,
    productName:
      row.product_name,
    locationId:
      convertToNumber(row.location_id),
    locationName:
      row.location_name,
    movementType:
      row.movement_type,
    quantity:
      convertToNumber(row.quantity),
    physicalDelta:
      convertToNumber(row.physical_delta),
    reservedDelta:
      convertToNumber(row.reserved_delta),
    occurredAt:
      row.occurred_at,
    sourceDocument:
      row.source_document,
    channel:
      row.channel,
    relatedOrderId:
      row.related_order_id,
    relatedBatchId:
      convertToNullableNumber(row.related_batch_id),
    note:
      row.note,
    technicalOrigin:
      row.technical_origin,
    auditOperation:
      row.audit_operation,
    sourceKey:
      row.source_key,
    createdAt:
      row.created_at,
  };
}

function convertBalanceRow(
  row:
    BalanceRow,
): InventoryBalance {
  const physicalQuantity =
    convertToNumber(
      row.physical_quantity,
    );
  const reservedQuantity =
    convertToNumber(
      row.reserved_quantity,
    );

  return {
    productId:
      convertToNumber(row.product_id),
    internalSku:
      row.internal_sku,
    productName:
      row.product_name,
    locationId:
      convertToNumber(row.location_id),
    locationName:
      row.location_name,
    physicalQuantity,
    reservedQuantity,
    availableQuantity:
      physicalQuantity -
      reservedQuantity,
  };
}

function getMovementDeltas(
  movementType:
    InventoryMovementType,
  quantity:
    number,
): {
  physicalDelta: number;
  reservedDelta: number;
} {
  switch (movementType) {
    case 'initial_stock':
    case 'purchase_in':
    case 'return_in':
    case 'adjustment_in':
    case 'transfer_in':
      return {
        physicalDelta:
          quantity,
        reservedDelta:
          0,
      };
    case 'sale_out':
    case 'loss_out':
    case 'damage_out':
    case 'adjustment_out':
    case 'transfer_out':
      return {
        physicalDelta:
          -quantity,
        reservedDelta:
          0,
      };
    case 'reserve':
      return {
        physicalDelta:
          0,
        reservedDelta:
          quantity,
      };
    case 'release_reserve':
    case 'cancel':
      return {
        physicalDelta:
          0,
        reservedDelta:
          -quantity,
      };
  }
}

function getBalance(
  database:
    DatabaseSync,
  projectId:
    number,
  productId:
    number,
  locationId:
    number,
): {
  physicalQuantity: number;
  reservedQuantity: number;
} {
  const row =
    database
      .prepare(`
        SELECT
          COALESCE(SUM(physical_delta), 0) AS physical_quantity,
          COALESCE(SUM(reserved_delta), 0) AS reserved_quantity
        FROM inventory_movements
        WHERE project_id = ?
          AND product_id = ?
          AND location_id = ?;
      `)
      .get(
        projectId,
        productId,
        locationId,
      ) as
      | {
          physical_quantity:
            number | bigint | string;
          reserved_quantity:
            number | bigint | string;
        }
      | undefined;

  return {
    physicalQuantity:
      convertToNumber(row?.physical_quantity),
    reservedQuantity:
      convertToNumber(row?.reserved_quantity),
  };
}

function getMovementById(
  database:
    DatabaseSync,
  id:
    number,
): InventoryMovement | null {
  const row =
    database
      .prepare(`
        SELECT
          movement.*,
          product.internal_sku,
          product.name AS product_name,
          location.name AS location_name
        FROM inventory_movements movement
        INNER JOIN products product
          ON product.id = movement.product_id
        INNER JOIN inventory_locations location
          ON location.id = movement.location_id
        WHERE movement.id = ?
        LIMIT 1;
      `)
      .get(id) as
      | MovementRow
      | undefined;

  return row
    ? convertMovementRow(row)
    : null;
}

export function createInventoryLocationInDatabase(
  database:
    DatabaseSync,
  request:
    CreateInventoryLocationRequest,
): CreateInventoryLocationResponse {
  try {
    ensureInventorySchema(database);

    if (!isPositiveInteger(request.projectId)) {
      throw new Error('O projeto informado e invalido.');
    }

    const name =
      requireText(
        request.name,
        'O nome do local e obrigatorio.',
      );

    ensureProjectExists(
      database,
      request.projectId,
    );

    const now =
      new Date().toISOString();
    const result =
      database
        .prepare(`
          INSERT INTO inventory_locations (
            project_id,
            name,
            status,
            created_at,
            updated_at
          )
          VALUES (?, ?, 'active', ?, ?);
        `)
        .run(
          request.projectId,
          name,
          now,
          now,
        );

    const row =
      database
        .prepare(`
          SELECT *
          FROM inventory_locations
          WHERE id = ?
          LIMIT 1;
        `)
        .get(
          Number(result.lastInsertRowid),
        ) as unknown as LocationRow;

    return {
      location:
        convertLocationRow(row),
    };
  } catch (error) {
    return {
      location: null,
      error:
        `Nao foi possivel cadastrar o local. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

function validateMovementRequest(
  request:
    CreateInventoryMovementRequest,
): void {
  if (
    !isPositiveInteger(request.projectId) ||
    !isPositiveInteger(request.productId) ||
    !isPositiveInteger(request.locationId)
  ) {
    throw new Error(
      'Projeto, produto e local devem ser validos.',
    );
  }

  if (
    !isMovementType(
      request.movementType,
    )
  ) {
    throw new Error(
      'Tipo de movimentacao invalido.',
    );
  }

  if (
    typeof request.quantity !== 'number' ||
    !Number.isFinite(request.quantity) ||
    request.quantity <= 0
  ) {
    throw new Error(
      'A quantidade deve ser maior que zero.',
    );
  }

  if (
    !isIsoDateTime(
      request.occurredAt,
    )
  ) {
    throw new Error(
      'A data da movimentacao e invalida.',
    );
  }

  requireText(
    request.technicalOrigin,
    'A origem tecnica e obrigatoria.',
  );
  requireText(
    request.auditOperation,
    'A operacao de auditoria e obrigatoria.',
  );
}

export function createInventoryMovementInDatabase(
  database:
    DatabaseSync,
  request:
    CreateInventoryMovementRequest,
): CreateInventoryMovementResponse {
  ensureProductsSchema(database);
  ensureInventorySchema(database);

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'inventory_movement_create',
        friendlyMessage:
          'Movimentacao de estoque iniciada.',
      },
    );

  try {
    validateMovementRequest(request);
    ensureProjectExists(database, request.projectId);
    ensureProductExists(database, request.projectId, request.productId);
    ensureLocationExists(database, request.projectId, request.locationId);

    const sourceKey =
      normalizeText(request.sourceKey);

    if (sourceKey) {
      const existing =
        database
          .prepare(`
            SELECT id
            FROM inventory_movements
            WHERE project_id = ?
              AND source_key = ?
            LIMIT 1;
          `)
          .get(
            request.projectId,
            sourceKey,
          ) as
          | {
              id:
                number | bigint | string;
            }
          | undefined;

      if (existing) {
        finishOperationLogInDatabase(
          database,
          {
            operationId,
            status:
              'duplicate',
            duplicateRecords:
              1,
            friendlyMessage:
              'Movimentacao ja importada anteriormente.',
          },
        );

        return {
          movement:
            getMovementById(
              database,
              convertToNumber(existing.id),
            ),
          duplicate:
            true,
        };
      }
    }

    const deltas =
      getMovementDeltas(
        request.movementType,
        request.quantity,
      );
    const currentBalance =
      getBalance(
        database,
        request.projectId,
        request.productId,
        request.locationId,
      );
    const nextPhysical =
      currentBalance.physicalQuantity +
      deltas.physicalDelta;
    const nextReserved =
      currentBalance.reservedQuantity +
      deltas.reservedDelta;

    if (
      !request.allowNegativeStock &&
      (nextPhysical < 0 || nextReserved < 0)
    ) {
      throw new Error(
        'A movimentacao deixaria estoque fisico ou reservado negativo.',
      );
    }

    const warning =
      nextPhysical < 0 || nextReserved < 0
        ? 'Movimentacao permitida com estoque negativo por configuracao explicita.'
        : undefined;

    const now =
      new Date().toISOString();

    database.exec('BEGIN IMMEDIATE;');

    try {
      const result =
        database
          .prepare(`
            INSERT INTO inventory_movements (
              project_id,
              product_id,
              location_id,
              movement_type,
              quantity,
              physical_delta,
              reserved_delta,
              occurred_at,
              source_document,
              channel,
              related_order_id,
              related_batch_id,
              note,
              technical_origin,
              audit_operation,
              source_key,
              created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
          `)
          .run(
            request.projectId,
            request.productId,
            request.locationId,
            request.movementType,
            request.quantity,
            deltas.physicalDelta,
            deltas.reservedDelta,
            request.occurredAt,
            normalizeText(request.sourceDocument),
            normalizeText(request.channel),
            normalizeText(request.relatedOrderId),
            request.relatedBatchId ?? null,
            normalizeText(request.note),
            requireText(request.technicalOrigin, 'Origem tecnica obrigatoria.'),
            requireText(request.auditOperation, 'Auditoria obrigatoria.'),
            sourceKey,
            now,
          );

      database.exec('COMMIT;');

      const movementId =
        convertToNumber(
          result.lastInsertRowid,
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            warning
              ? 'success_with_warnings'
              : 'success',
          rowsInserted:
            1,
          warningsCount:
            warning
              ? 1
              : 0,
          friendlyMessage:
            warning ??
            'Movimentacao de estoque registrada.',
          summary: {
            movementId,
            movementType:
              request.movementType,
            quantity:
              request.quantity,
          },
        },
      );

      return {
        movement:
          getMovementById(
            database,
            movementId,
          ),
        duplicate:
          false,
        warning,
      };
    } catch (error) {
      database.exec('ROLLBACK;');
      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(error);

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'INVENTORY_MOVEMENT_CREATE_FAILED',
        friendlyMessage:
          'Falha ao registrar movimentacao de estoque.',
        technicalMessage,
      },
    );

    return {
      movement: null,
      duplicate: false,
      error:
        `Nao foi possivel registrar a movimentacao. Detalhe: ${technicalMessage}`,
    };
  }
}

function buildMovementsWhereClause(
  request:
    ListInventoryMovementsRequest,
): {
  sql: string;
  parameters: SqlParameter[];
} {
  const conditions = [
    'movement.project_id = ?',
  ];
  const parameters:
  SqlParameter[] = [
    request.projectId,
  ];

  if (request.productId) {
    conditions.push('movement.product_id = ?');
    parameters.push(request.productId);
  }

  if (request.locationId) {
    conditions.push('movement.location_id = ?');
    parameters.push(request.locationId);
  }

  if (request.movementType) {
    conditions.push('movement.movement_type = ?');
    parameters.push(request.movementType);
  }

  const search =
    normalizeText(request.search);

  if (search) {
    conditions.push(`
      (
        product.internal_sku LIKE ?
        OR product.name LIKE ?
        OR movement.related_order_id LIKE ?
        OR movement.source_document LIKE ?
      )
    `);
    parameters.push(
      `%${search}%`,
      `%${search}%`,
      `%${search}%`,
      `%${search}%`,
    );
  }

  return {
    sql:
      `WHERE ${conditions.join(' AND ')}`,
    parameters,
  };
}

export function listInventoryMovementsInDatabase(
  database:
    DatabaseSync,
  request:
    ListInventoryMovementsRequest,
): ListInventoryMovementsResponse {
  try {
    ensureInventorySchema(database);

    const page =
      normalizePage(request.page);
    const pageSize =
      normalizePageSize(request.pageSize);
    const whereClause =
      buildMovementsWhereClause(request);

    const totalRow =
      database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM inventory_movements movement
          INNER JOIN products product
            ON product.id = movement.product_id
          INNER JOIN inventory_locations location
            ON location.id = movement.location_id
          ${whereClause.sql};
        `)
        .get(...whereClause.parameters) as
        | CountRow
        | undefined;

    const rows =
      database
        .prepare(`
          SELECT
            movement.*,
            product.internal_sku,
            product.name AS product_name,
            location.name AS location_name
          FROM inventory_movements movement
          INNER JOIN products product
            ON product.id = movement.product_id
          INNER JOIN inventory_locations location
            ON location.id = movement.location_id
          ${whereClause.sql}
          ORDER BY movement.occurred_at DESC, movement.id DESC
          LIMIT ?
          OFFSET ?;
        `)
        .all(
          ...whereClause.parameters,
          pageSize,
          (page - 1) * pageSize,
        ) as unknown as
        MovementRow[];

    return {
      movements:
        rows.map(convertMovementRow),
      total:
        convertToNumber(totalRow?.count),
      page,
      pageSize,
    };
  } catch (error) {
    return {
      movements: [],
      total: 0,
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      error:
        `Nao foi possivel consultar movimentacoes. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function listInventoryBalancesInDatabase(
  database:
    DatabaseSync,
  request:
    ListInventoryBalancesRequest,
): ListInventoryBalancesResponse {
  try {
    ensureInventorySchema(database);

    const conditions = [
      'movement.project_id = ?',
    ];
    const parameters:
    SqlParameter[] = [
      request.projectId,
    ];

    if (request.productId) {
      conditions.push('movement.product_id = ?');
      parameters.push(request.productId);
    }

    if (request.locationId) {
      conditions.push('movement.location_id = ?');
      parameters.push(request.locationId);
    }

    const search =
      normalizeText(request.search);

    if (search) {
      conditions.push('(product.internal_sku LIKE ? OR product.name LIKE ?)');
      parameters.push(`%${search}%`, `%${search}%`);
    }

    const whereSql =
      `WHERE ${conditions.join(' AND ')}`;
    const page =
      normalizePage(request.page);
    const pageSize =
      normalizePageSize(request.pageSize);

    const totalRow =
      database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM (
            SELECT movement.product_id, movement.location_id
            FROM inventory_movements movement
            INNER JOIN products product
              ON product.id = movement.product_id
            ${whereSql}
            GROUP BY movement.product_id, movement.location_id
          ) grouped;
        `)
        .get(...parameters) as
        | CountRow
        | undefined;

    const rows =
      database
        .prepare(`
          SELECT
            movement.product_id,
            product.internal_sku,
            product.name AS product_name,
            movement.location_id,
            location.name AS location_name,
            COALESCE(SUM(movement.physical_delta), 0) AS physical_quantity,
            COALESCE(SUM(movement.reserved_delta), 0) AS reserved_quantity
          FROM inventory_movements movement
          INNER JOIN products product
            ON product.id = movement.product_id
          INNER JOIN inventory_locations location
            ON location.id = movement.location_id
          ${whereSql}
          GROUP BY
            movement.product_id,
            product.internal_sku,
            product.name,
            movement.location_id,
            location.name
          ORDER BY product.name ASC, location.name ASC
          LIMIT ?
          OFFSET ?;
        `)
        .all(
          ...parameters,
          pageSize,
          (page - 1) * pageSize,
        ) as unknown as
        BalanceRow[];

    return {
      balances:
        rows.map(convertBalanceRow),
      total:
        convertToNumber(totalRow?.count),
      page,
      pageSize,
    };
  } catch (error) {
    return {
      balances: [],
      total: 0,
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      error:
        `Nao foi possivel consultar saldos. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function createInventoryLocation(
  request:
    CreateInventoryLocationRequest,
): CreateInventoryLocationResponse {
  return createInventoryLocationInDatabase(
    getDatabase(),
    request,
  );
}

export function createInventoryMovement(
  request:
    CreateInventoryMovementRequest,
): CreateInventoryMovementResponse {
  return createInventoryMovementInDatabase(
    getDatabase(),
    request,
  );
}

export function listInventoryMovements(
  request:
    ListInventoryMovementsRequest,
): ListInventoryMovementsResponse {
  return listInventoryMovementsInDatabase(
    getDatabase(),
    request,
  );
}

export function listInventoryBalances(
  request:
    ListInventoryBalancesRequest,
): ListInventoryBalancesResponse {
  return listInventoryBalancesInDatabase(
    getDatabase(),
    request,
  );
}
