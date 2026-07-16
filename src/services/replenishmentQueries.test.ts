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
  createInventoryMovementInDatabase,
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
  getReplenishmentPlanInDatabase,
} from './replenishmentQueries';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-replenishment-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'replenishment.db',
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

    CREATE TABLE import_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      original_file_path TEXT NOT NULL,
      file_extension TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      marketplace TEXT NOT NULL,
      report_type TEXT NOT NULL,
      status TEXT NOT NULL,
      imported_at TEXT NOT NULL,
      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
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

    INSERT INTO import_batches (
      project_id,
      file_name,
      original_file_path,
      file_extension,
      file_size,
      marketplace,
      report_type,
      status,
      imported_at
    )
    VALUES (
      1,
      'orders.xlsx',
      'synthetic/orders.xlsx',
      'xlsx',
      10,
      'shopee',
      'shopee_orders',
      'imported',
      '2026-05-01T00:00:00.000Z'
    );
  `);

  ensureProductsSchema(database);
  ensureInventorySchema(database);
  ensureShopeeOrdersSchema(database);

  return database;
}

function createProduct(
  database:
    DatabaseSync,
): number {
  const response =
    createProductInDatabase(
      database,
      {
        projectId:
          1,
        internalSku:
          'SKU-REP',
        name:
          'Produto Reposicao',
        brand:
          'Kubo',
        category:
          'Reposicao',
        variant:
          'Unico',
        unitOfMeasure:
          'un',
        replenishmentLeadTimeDays:
          10,
        minimumStock:
          5,
        safetyStock:
          3,
        unitsPerBox:
          6,
        referenceStandardCost:
          10,
      },
    );

  return response.product?.id ?? 0;
}

function createStock(
  database:
    DatabaseSync,
  productId:
    number,
): void {
  const location =
    createInventoryLocationInDatabase(
      database,
      {
        projectId:
          1,
        name:
          'Principal',
      },
    ).location;

  createInventoryMovementInDatabase(
    database,
    {
      projectId:
        1,
      productId,
      locationId:
        location?.id ?? 0,
      movementType:
        'initial_stock',
      quantity:
        8,
      occurredAt:
        '2026-05-01T00:00:00.000Z',
      technicalOrigin:
        'test',
      auditOperation:
        'initial',
    },
  );
}

function createSales(
  database:
    DatabaseSync,
): void {
  database.exec(`
    INSERT INTO shopee_orders (
      import_batch_id,
      project_id,
      order_id,
      stable_order_key,
      status,
      status_label,
      created_at,
      paid_at,
      completed_at,
      raw_json,
      created_at_database,
      updated_at_database
    )
    VALUES (
      1,
      1,
      'ORDER-1',
      'ORDER-1',
      'completed',
      'Completed',
      '2026-05-20T00:00:00.000Z',
      '2026-05-20T00:00:00.000Z',
      '2026-05-20T00:00:00.000Z',
      '{}',
      '2026-05-20T00:00:00.000Z',
      '2026-05-20T00:00:00.000Z'
    );

    INSERT INTO shopee_order_items (
      shopee_order_id,
      import_batch_id,
      source_row_number,
      stable_item_key,
      marketplace_order_id,
      sku,
      product_name,
      quantity,
      returned_quantity,
      raw_json,
      created_at_database,
      updated_at_database
    )
    VALUES (
      1,
      1,
      2,
      'ORDER-1:2',
      'ORDER-1',
      'SKU-REP',
      'Produto Reposicao',
      30,
      0,
      '{}',
      '2026-05-20T00:00:00.000Z',
      '2026-05-20T00:00:00.000Z'
    );
  `);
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

describe('getReplenishmentPlanInDatabase', () => {
  it('calcula plano com estoque, vendas e capital estimado', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      createStock(database, productId);
      createSales(database);

      const response =
        getReplenishmentPlanInDatabase(
          database,
          {
            projectId:
              1,
            periodDays:
              30,
            roundToBox:
              true,
          },
          new Date('2026-06-01T00:00:00.000Z'),
        );

      expect(response.error).toBeUndefined();
      expect(response.items).toHaveLength(1);
      expect(response.items[0].dailyAverageSales).toBe(1);
      expect(response.items[0].availableStock).toBe(8);
      expect(response.items[0].suggestedPurchaseQuantity).toBe(12);
      expect(response.totalRequiredCapital).toBe(120);
    } finally {
      database.close();
    }
  });

  it('retorna dados insuficientes para produto sem vendas', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      createStock(database, productId);

      const response =
        getReplenishmentPlanInDatabase(
          database,
          {
            projectId:
              1,
          },
          new Date('2026-06-01T00:00:00.000Z'),
        );

      expect(response.items[0].hasInsufficientData).toBe(true);
      expect(
        response.items[0].alerts.map(
          (alert) =>
            alert.code,
        ),
      ).toContain('INSUFFICIENT_DATA');
    } finally {
      database.close();
    }
  });
});
