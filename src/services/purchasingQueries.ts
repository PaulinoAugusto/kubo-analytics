import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  CreatePurchaseOrderRequest,
  CreateSupplierRequest,
  ListPurchaseOrdersResponse,
  ListSuppliersResponse,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderMutationResponse,
  PurchaseOrderStatus,
  ReceivePurchaseOrderRequest,
  ReceivePurchaseOrderResponse,
  Supplier,
  SupplierMutationResponse,
} from '../shared/purchasing';

import {
  getDatabase,
} from './database';
import {
  createInventoryMovementInDatabase,
} from './inventoryQueries';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  ensureProductsSchema,
} from './productsSchema';
import {
  ensurePurchasingSchema,
} from './purchasingSchema';

interface SupplierRow {
  id: number | bigint | string;
  project_id: number | bigint | string;
  name: string;
  legal_name: string | null;
  country: string;
  currency: string;
  contact: string | null;
  average_lead_time_days: number | bigint | string;
  minimum_order_quantity: number | bigint | string;
  notes: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface OrderRow {
  id: number | bigint | string;
  project_id: number | bigint | string;
  internal_number: string;
  supplier_id: number | bigint | string;
  supplier_name: string;
  currency: string;
  exchange_rate: number | bigint | string;
  order_date: string;
  expected_date: string | null;
  status: string;
  allocation_method: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  id: number | bigint | string;
  purchase_order_id: number | bigint | string;
  product_id: number | bigint | string;
  internal_sku: string;
  product_name: string;
  quantity: number | bigint | string;
  unit_cost: number | bigint | string;
  freight: number | bigint | string;
  taxes: number | bigint | string;
  insurance: number | bigint | string;
  expenses: number | bigint | string;
  discounts: number | bigint | string;
  total_cost: number | bigint | string;
  estimated_unit_cost: number | bigint | string;
  received_quantity: number | bigint | string;
  divergence_quantity: number | bigint | string;
  notes: string | null;
}

const ORDER_STATUSES:
readonly PurchaseOrderStatus[] = [
  'draft',
  'approved',
  'sent',
  'in_production',
  'in_transit',
  'partially_received',
  'received',
  'cancelled',
];

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function convertToNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function normalizeText(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? '';
  return normalized || null;
}

function requireText(value: string, message: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(message);
  }
  return normalized;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0;
}

function ensureProjectExists(database: DatabaseSync, projectId: number): void {
  const row = database
    .prepare('SELECT id FROM projects WHERE id = ? LIMIT 1;')
    .get(projectId);

  if (!row) {
    throw new Error(`O projeto ${projectId} nao foi encontrado.`);
  }
}

function ensureSupplierExists(
  database: DatabaseSync,
  projectId: number,
  supplierId: number,
): void {
  const row = database
    .prepare(`
      SELECT id
      FROM suppliers
      WHERE id = ?
        AND project_id = ?
        AND status = 'active'
      LIMIT 1;
    `)
    .get(supplierId, projectId);

  if (!row) {
    throw new Error('Fornecedor nao encontrado ou inativo.');
  }
}

function ensureProductExists(
  database: DatabaseSync,
  projectId: number,
  productId: number,
): void {
  const row = database
    .prepare(`
      SELECT id
      FROM products
      WHERE id = ?
        AND project_id = ?
      LIMIT 1;
    `)
    .get(productId, projectId);

  if (!row) {
    throw new Error('Produto do pedido de compra nao encontrado.');
  }
}

function audit(
  database: DatabaseSync,
  projectId: number,
  purchaseOrderId: number | null,
  action: string,
  details: Record<string, string | number | boolean | null>,
): void {
  database
    .prepare(`
      INSERT INTO purchase_order_audit_logs (
        project_id,
        purchase_order_id,
        action,
        details_json,
        created_at
      )
      VALUES (?, ?, ?, ?, ?);
    `)
    .run(
      projectId,
      purchaseOrderId,
      action,
      JSON.stringify(details),
      new Date().toISOString(),
    );
}

function convertSupplier(row: SupplierRow): Supplier {
  return {
    id: convertToNumber(row.id),
    projectId: convertToNumber(row.project_id),
    name: row.name,
    legalName: row.legal_name,
    country: row.country,
    currency: row.currency,
    contact: row.contact,
    averageLeadTimeDays: convertToNumber(row.average_lead_time_days),
    minimumOrderQuantity: convertToNumber(row.minimum_order_quantity),
    notes: row.notes,
    status: row.status === 'inactive' ? 'inactive' : 'active',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function convertOrderItem(row: OrderItemRow): PurchaseOrderItem {
  return {
    id: convertToNumber(row.id),
    purchaseOrderId: convertToNumber(row.purchase_order_id),
    productId: convertToNumber(row.product_id),
    internalSku: row.internal_sku,
    productName: row.product_name,
    quantity: convertToNumber(row.quantity),
    unitCost: convertToNumber(row.unit_cost),
    freight: convertToNumber(row.freight),
    taxes: convertToNumber(row.taxes),
    insurance: convertToNumber(row.insurance),
    expenses: convertToNumber(row.expenses),
    discounts: convertToNumber(row.discounts),
    totalCost: convertToNumber(row.total_cost),
    estimatedUnitCost: convertToNumber(row.estimated_unit_cost),
    receivedQuantity: convertToNumber(row.received_quantity),
    divergenceQuantity: convertToNumber(row.divergence_quantity),
    notes: row.notes,
  };
}

function getOrderItems(
  database: DatabaseSync,
  purchaseOrderId: number,
): PurchaseOrderItem[] {
  return (database
    .prepare(`
      SELECT
        item.*,
        product.internal_sku,
        product.name AS product_name
      FROM purchase_order_items item
      INNER JOIN products product
        ON product.id = item.product_id
      WHERE item.purchase_order_id = ?
      ORDER BY item.id ASC;
    `)
    .all(purchaseOrderId) as unknown as OrderItemRow[])
    .map(convertOrderItem);
}

function convertOrder(database: DatabaseSync, row: OrderRow): PurchaseOrder {
  const status = ORDER_STATUSES.includes(row.status as PurchaseOrderStatus)
    ? row.status as PurchaseOrderStatus
    : 'draft';

  const id = convertToNumber(row.id);

  return {
    id,
    projectId: convertToNumber(row.project_id),
    internalNumber: row.internal_number,
    supplierId: convertToNumber(row.supplier_id),
    supplierName: row.supplier_name,
    currency: row.currency,
    exchangeRate: convertToNumber(row.exchange_rate),
    orderDate: row.order_date,
    expectedDate: row.expected_date,
    status,
    allocationMethod: row.allocation_method,
    notes: row.notes,
    items: getOrderItems(database, id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getPurchaseOrderById(
  database: DatabaseSync,
  id: number,
): PurchaseOrder | null {
  const row = database
    .prepare(`
      SELECT
        purchase_order.*,
        supplier.name AS supplier_name
      FROM purchase_orders purchase_order
      INNER JOIN suppliers supplier
        ON supplier.id = purchase_order.supplier_id
      WHERE purchase_order.id = ?
      LIMIT 1;
    `)
    .get(id) as unknown as OrderRow | undefined;

  return row ? convertOrder(database, row) : null;
}

export function createSupplierInDatabase(
  database: DatabaseSync,
  request: CreateSupplierRequest,
): SupplierMutationResponse {
  try {
    ensurePurchasingSchema(database);

    if (!isPositiveInteger(request.projectId)) {
      throw new Error('O projeto informado e invalido.');
    }

    ensureProjectExists(database, request.projectId);

    const now = new Date().toISOString();
    const result = database
      .prepare(`
        INSERT INTO suppliers (
          project_id,
          name,
          legal_name,
          country,
          currency,
          contact,
          average_lead_time_days,
          minimum_order_quantity,
          notes,
          status,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?);
      `)
      .run(
        request.projectId,
        requireText(request.name, 'O nome do fornecedor e obrigatorio.'),
        normalizeText(request.legalName),
        requireText(request.country, 'O pais do fornecedor e obrigatorio.'),
        requireText(request.currency, 'A moeda do fornecedor e obrigatoria.'),
        normalizeText(request.contact),
        Math.max(0, request.averageLeadTimeDays),
        Math.max(0, request.minimumOrderQuantity),
        normalizeText(request.notes),
        now,
        now,
      );

    const row = database
      .prepare('SELECT * FROM suppliers WHERE id = ? LIMIT 1;')
      .get(Number(result.lastInsertRowid)) as unknown as SupplierRow;

    return {
      supplier: convertSupplier(row),
    };
  } catch (error) {
    return {
      supplier: null,
      error: `Nao foi possivel salvar o fornecedor. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function listSuppliersInDatabase(
  database: DatabaseSync,
  projectId: number,
): ListSuppliersResponse {
  try {
    ensurePurchasingSchema(database);

    const rows = database
      .prepare(`
        SELECT *
        FROM suppliers
        WHERE project_id = ?
        ORDER BY name ASC;
      `)
      .all(projectId) as unknown as SupplierRow[];

    return {
      suppliers: rows.map(convertSupplier),
    };
  } catch (error) {
    return {
      suppliers: [],
      error: `Nao foi possivel consultar fornecedores. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

function calculateItemCosts(
  quantity: number,
  unitCost: number,
  freight: number,
  taxes: number,
  insurance: number,
  expenses: number,
  discounts: number,
): {
  totalCost: number;
  estimatedUnitCost: number;
} {
  const totalCost = Math.max(
    0,
    quantity * unitCost +
      freight +
      taxes +
      insurance +
      expenses -
      discounts,
  );

  return {
    totalCost,
    estimatedUnitCost: quantity > 0 ? totalCost / quantity : 0,
  };
}

export function createPurchaseOrderInDatabase(
  database: DatabaseSync,
  request: CreatePurchaseOrderRequest,
): PurchaseOrderMutationResponse {
  try {
    ensureProductsSchema(database);
    ensurePurchasingSchema(database);

    if (!isPositiveInteger(request.projectId)) {
      throw new Error('O projeto informado e invalido.');
    }

    if (!isPositiveInteger(request.supplierId)) {
      throw new Error('O fornecedor informado e invalido.');
    }

    if (!ORDER_STATUSES.includes(request.status)) {
      throw new Error('Status de pedido de compra invalido.');
    }

    if (!Array.isArray(request.items) || request.items.length === 0) {
      throw new Error('O pedido deve possuir pelo menos um item.');
    }

    ensureProjectExists(database, request.projectId);
    ensureSupplierExists(database, request.projectId, request.supplierId);

    const now = new Date().toISOString();

    database.exec('BEGIN IMMEDIATE;');

    try {
      const orderResult = database
        .prepare(`
          INSERT INTO purchase_orders (
            project_id,
            internal_number,
            supplier_id,
            currency,
            exchange_rate,
            order_date,
            expected_date,
            status,
            allocation_method,
            notes,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        `)
        .run(
          request.projectId,
          requireText(request.internalNumber, 'O numero interno e obrigatorio.'),
          request.supplierId,
          requireText(request.currency, 'A moeda do pedido e obrigatoria.'),
          request.exchangeRate,
          requireText(request.orderDate, 'A data do pedido e obrigatoria.'),
          normalizeText(request.expectedDate),
          request.status,
          requireText(request.allocationMethod, 'O metodo de rateio e obrigatorio.'),
          normalizeText(request.notes),
          now,
          now,
        );

      const purchaseOrderId = Number(orderResult.lastInsertRowid);

      request.items.forEach((item) => {
        ensureProductExists(database, request.projectId, item.productId);

        if (item.quantity <= 0 || item.unitCost < 0) {
          throw new Error('Quantidade e custo unitario do item sao invalidos.');
        }

        const freight = item.freight ?? 0;
        const taxes = item.taxes ?? 0;
        const insurance = item.insurance ?? 0;
        const expenses = item.expenses ?? 0;
        const discounts = item.discounts ?? 0;
        const costs = calculateItemCosts(
          item.quantity,
          item.unitCost,
          freight,
          taxes,
          insurance,
          expenses,
          discounts,
        );

        database
          .prepare(`
            INSERT INTO purchase_order_items (
              purchase_order_id,
              product_id,
              quantity,
              unit_cost,
              freight,
              taxes,
              insurance,
              expenses,
              discounts,
              total_cost,
              estimated_unit_cost,
              notes,
              created_at,
              updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
          `)
          .run(
            purchaseOrderId,
            item.productId,
            item.quantity,
            item.unitCost,
            freight,
            taxes,
            insurance,
            expenses,
            discounts,
            costs.totalCost,
            costs.estimatedUnitCost,
            normalizeText(item.notes),
            now,
            now,
          );
      });

      audit(
        database,
        request.projectId,
        purchaseOrderId,
        'purchase_order_created',
        {
          internalNumber: request.internalNumber,
          items: request.items.length,
        },
      );

      database.exec('COMMIT;');

      return {
        purchaseOrder: getPurchaseOrderById(database, purchaseOrderId),
      };
    } catch (error) {
      database.exec('ROLLBACK;');
      throw error;
    }
  } catch (error) {
    return {
      purchaseOrder: null,
      error: `Nao foi possivel salvar o pedido de compra. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function listPurchaseOrdersInDatabase(
  database: DatabaseSync,
  projectId: number,
): ListPurchaseOrdersResponse {
  try {
    ensurePurchasingSchema(database);

    const rows = database
      .prepare(`
        SELECT
          purchase_order.*,
          supplier.name AS supplier_name
        FROM purchase_orders purchase_order
        INNER JOIN suppliers supplier
          ON supplier.id = purchase_order.supplier_id
        WHERE purchase_order.project_id = ?
        ORDER BY purchase_order.order_date DESC, purchase_order.id DESC;
      `)
      .all(projectId) as unknown as OrderRow[];

    return {
      purchaseOrders: rows.map((row) => convertOrder(database, row)),
    };
  } catch (error) {
    return {
      purchaseOrders: [],
      error: `Nao foi possivel consultar compras. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function receivePurchaseOrderInDatabase(
  database: DatabaseSync,
  request: ReceivePurchaseOrderRequest,
): ReceivePurchaseOrderResponse {
  try {
    ensureProductsSchema(database);
    ensureInventorySchema(database);
    ensurePurchasingSchema(database);

    const order = getPurchaseOrderById(database, request.purchaseOrderId);

    if (!order || order.projectId !== request.projectId) {
      throw new Error('Pedido de compra nao encontrado.');
    }

    if (order.status === 'cancelled') {
      throw new Error('Pedido cancelado nao pode ser recebido.');
    }

    let movementsCreated = 0;
    const now = new Date().toISOString();

    request.items.forEach((receivedItem) => {
      const item = order.items.find((candidate) => candidate.id === receivedItem.itemId);

      if (!item) {
        throw new Error('Item do pedido nao encontrado.');
      }

      if (receivedItem.quantity <= 0) {
        throw new Error('Quantidade recebida deve ser maior que zero.');
      }

      const nextReceived = item.receivedQuantity + receivedItem.quantity;

      if (nextReceived > item.quantity && !request.allowOverReceiving) {
        throw new Error('Recebimento acima do pedido exige confirmacao explicita.');
      }

      const movement = createInventoryMovementInDatabase(
        database,
        {
          projectId: request.projectId,
          productId: item.productId,
          locationId: request.locationId,
          movementType: 'purchase_in',
          quantity: receivedItem.quantity,
          occurredAt: request.receivedAt,
          sourceDocument: order.internalNumber,
          technicalOrigin: 'purchase_receipt',
          auditOperation: 'purchase_order_receipt',
          sourceKey: `purchase:${order.id}:${item.id}:${nextReceived}`,
        },
      );

      if (movement.error || !movement.movement) {
        throw new Error(movement.error ?? 'Movimentacao de estoque nao criada.');
      }

      movementsCreated += movement.duplicate ? 0 : 1;

      database
        .prepare(`
          UPDATE purchase_order_items
          SET
            received_quantity = ?,
            divergence_quantity = ?,
            updated_at = ?
          WHERE id = ?;
        `)
        .run(
          nextReceived,
          nextReceived - item.quantity,
          now,
          item.id,
        );
    });

    const refreshedItems = getOrderItems(database, order.id);
    const isFullyReceived = refreshedItems.every(
      (item) => item.receivedQuantity >= item.quantity,
    );
    const hasAnyReceipt = refreshedItems.some(
      (item) => item.receivedQuantity > 0,
    );
    const nextStatus: PurchaseOrderStatus = isFullyReceived
      ? 'received'
      : hasAnyReceipt
        ? 'partially_received'
        : order.status;

    database
      .prepare(`
        UPDATE purchase_orders
        SET status = ?, updated_at = ?
        WHERE id = ?;
      `)
      .run(nextStatus, now, order.id);

    audit(
      database,
      request.projectId,
      order.id,
      'purchase_order_received',
      {
        movementsCreated,
        status: nextStatus,
      },
    );

    return {
      purchaseOrder: getPurchaseOrderById(database, order.id),
      movementsCreated,
    };
  } catch (error) {
    return {
      purchaseOrder: null,
      movementsCreated: 0,
      error: `Nao foi possivel receber o pedido. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function createSupplier(
  request: CreateSupplierRequest,
): SupplierMutationResponse {
  return createSupplierInDatabase(getDatabase(), request);
}

export function listSuppliers(
  request: { projectId: number },
): ListSuppliersResponse {
  return listSuppliersInDatabase(getDatabase(), request.projectId);
}

export function createPurchaseOrder(
  request: CreatePurchaseOrderRequest,
): PurchaseOrderMutationResponse {
  return createPurchaseOrderInDatabase(getDatabase(), request);
}

export function listPurchaseOrders(
  request: { projectId: number },
): ListPurchaseOrdersResponse {
  return listPurchaseOrdersInDatabase(getDatabase(), request.projectId);
}

export function receivePurchaseOrder(
  request: ReceivePurchaseOrderRequest,
): ReceivePurchaseOrderResponse {
  return receivePurchaseOrderInDatabase(getDatabase(), request);
}
