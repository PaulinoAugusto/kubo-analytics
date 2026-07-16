import {
  mkdtempSync,
  rmSync,
} from 'node:fs';
import {
  tmpdir,
} from 'node:os';
import path from 'node:path';
import {
  DatabaseSync,
} from 'node:sqlite';

import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  createInventoryLocationInDatabase,
  listInventoryBalancesInDatabase,
} from './inventoryQueries';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  createProductInDatabase,
} from './productsQueries';
import {
  ensureProductsSchema,
} from './productsSchema';
import {
  createPurchaseOrderInDatabase,
  createSupplierInDatabase,
  listPurchaseOrdersInDatabase,
  receivePurchaseOrderInDatabase,
} from './purchasingQueries';
import {
  ensurePurchasingSchema,
} from './purchasingSchema';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-purchasing-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'purchasing.db',
      ),
    );

  database.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      marketplace TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    INSERT INTO projects (
      name,
      marketplace,
      created_at,
      updated_at
    )
    VALUES (
      'Projeto Teste',
      'shopee',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );
  `);

  ensureProductsSchema(database);
  ensureInventorySchema(database);
  ensurePurchasingSchema(database);

  return database;
}

function createProduct(database: DatabaseSync): number {
  return createProductInDatabase(
    database,
    {
      projectId:
        1,
      internalSku:
        'SKU-COMPRA',
      name:
        'Produto Compra',
      brand:
        'Kubo',
      category:
        'Compras',
      variant:
        'Unico',
      unitOfMeasure:
        'un',
      replenishmentLeadTimeDays:
        20,
      minimumStock:
        5,
      safetyStock:
        3,
      unitsPerBox:
        10,
    },
  ).product?.id ?? 0;
}

function createSupplier(database: DatabaseSync): number {
  return createSupplierInDatabase(
    database,
    {
      projectId:
        1,
      name:
        'Fornecedor A',
      country:
        'CN',
      currency:
        'USD',
      averageLeadTimeDays:
        30,
      minimumOrderQuantity:
        100,
    },
  ).supplier?.id ?? 0;
}

function createLocation(database: DatabaseSync): number {
  return createInventoryLocationInDatabase(
    database,
    {
      projectId:
        1,
      name:
        'Principal',
    },
  ).location?.id ?? 0;
}

function countRows(database: DatabaseSync, tableName: string): number {
  const row = database
    .prepare(`SELECT COUNT(*) AS count FROM ${tableName};`)
    .get() as
    | {
        count:
          number | bigint;
      }
    | undefined;

  return Number(row?.count ?? 0);
}

afterEach(() => {
  if (temporaryDirectory) {
    rmSync(
      temporaryDirectory,
      {
        recursive:
          true,
        force:
          true,
      },
    );
    temporaryDirectory = null;
  }
});

describe('purchasingQueries', () => {
  it('cria fornecedor e pedido com custo estimado por item', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const supplierId =
        createSupplier(database);

      const response =
        createPurchaseOrderInDatabase(
          database,
          {
            projectId:
              1,
            internalNumber:
              'PO-001',
            supplierId,
            currency:
              'USD',
            exchangeRate:
              5,
            orderDate:
              '2026-05-01',
            expectedDate:
              '2026-06-01',
            status:
              'approved',
            allocationMethod:
              'manual_por_item',
            items: [
              {
                productId,
                quantity:
                  10,
                unitCost:
                  4,
                freight:
                  5,
                taxes:
                  3,
                insurance:
                  2,
                expenses:
                  1,
                discounts:
                  0,
              },
            ],
          },
        );

      expect(response.purchaseOrder?.items[0].totalCost).toBe(51);
      expect(response.purchaseOrder?.items[0].estimatedUnitCost).toBe(5.1);
      expect(countRows(database, 'purchase_order_audit_logs')).toBe(1);
    } finally {
      database.close();
    }
  });

  it('recebe pedido parcialmente e gera movimentacao de estoque', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const supplierId =
        createSupplier(database);
      const locationId =
        createLocation(database);
      const order =
        createPurchaseOrderInDatabase(
          database,
          {
            projectId:
              1,
            internalNumber:
              'PO-002',
            supplierId,
            currency:
              'BRL',
            exchangeRate:
              1,
            orderDate:
              '2026-05-01',
            status:
              'sent',
            allocationMethod:
              'manual_por_item',
            items: [
              {
                productId,
                quantity:
                  10,
                unitCost:
                  10,
              },
            ],
          },
        ).purchaseOrder;

      const received =
        receivePurchaseOrderInDatabase(
          database,
          {
            projectId:
              1,
            purchaseOrderId:
              order?.id ?? 0,
            locationId,
            receivedAt:
              '2026-05-10T00:00:00.000Z',
            items: [
              {
                itemId:
                  order?.items[0].id ?? 0,
                quantity:
                  4,
              },
            ],
          },
        );

      expect(received.error).toBeUndefined();
      expect(received.movementsCreated).toBe(1);
      expect(received.purchaseOrder?.status).toBe('partially_received');

      const balance =
        listInventoryBalancesInDatabase(
          database,
          {
            projectId:
              1,
          },
        ).balances[0];

      expect(balance.physicalQuantity).toBe(4);
    } finally {
      database.close();
    }
  });

  it('impede recebimento acima do pedido sem confirmacao', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const supplierId =
        createSupplier(database);
      const locationId =
        createLocation(database);
      const order =
        createPurchaseOrderInDatabase(
          database,
          {
            projectId:
              1,
            internalNumber:
              'PO-003',
            supplierId,
            currency:
              'BRL',
            exchangeRate:
              1,
            orderDate:
              '2026-05-01',
            status:
              'sent',
            allocationMethod:
              'manual_por_item',
            items: [
              {
                productId,
                quantity:
                  2,
                unitCost:
                  10,
              },
            ],
          },
        ).purchaseOrder;

      const response =
        receivePurchaseOrderInDatabase(
          database,
          {
            projectId:
              1,
            purchaseOrderId:
              order?.id ?? 0,
            locationId,
            receivedAt:
              '2026-05-10T00:00:00.000Z',
            items: [
              {
                itemId:
                  order?.items[0].id ?? 0,
                quantity:
                  3,
              },
            ],
          },
        );

      expect(response.purchaseOrder).toBeNull();
      expect(response.error).toContain('acima do pedido');
      expect(countRows(database, 'inventory_movements')).toBe(0);
    } finally {
      database.close();
    }
  });

  it('lista pedidos de compra', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const supplierId =
        createSupplier(database);

      createPurchaseOrderInDatabase(
        database,
        {
          projectId:
            1,
          internalNumber:
            'PO-004',
          supplierId,
          currency:
            'BRL',
          exchangeRate:
            1,
          orderDate:
            '2026-05-01',
          status:
            'draft',
          allocationMethod:
            'manual_por_item',
          items: [
            {
              productId,
              quantity:
                1,
              unitCost:
                1,
            },
          ],
        },
      );

      const orders =
        listPurchaseOrdersInDatabase(
          database,
          1,
        );

      expect(orders.purchaseOrders).toHaveLength(1);
      expect(orders.purchaseOrders[0].internalNumber).toBe('PO-004');
    } finally {
      database.close();
    }
  });
});
