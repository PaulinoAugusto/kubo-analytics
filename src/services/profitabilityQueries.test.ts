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
  ensureCostsSchema,
} from './costsSchema';
import {
  getShopeeProfitabilityInDatabase,
} from './profitabilityQueries';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';

let temporaryDirectory:
string | null = null;

function createDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-profitability-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'profitability.db',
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

    CREATE TABLE import_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      sheet_name TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      column_count INTEGER NOT NULL,
      identification_confidence REAL NOT NULL,

      FOREIGN KEY (import_batch_id)
      REFERENCES import_batches (id)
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
      'Planilhas/orders.xlsx',
      'xlsx',
      100,
      'shopee',
      'shopee_orders',
      'completed',
      '2026-05-31T00:00:00'
    );
  `);

  ensureCostsSchema(
    database,
  );
  ensureShopeeOrdersSchema(
    database,
  );

  database.exec(`
    INSERT INTO product_costs (
      project_id,
      sku,
      product_name,
      unit_cost,
      status,
      effective_from,
      created_at,
      updated_at
    )
    VALUES
      (
        1,
        'SKU-A',
        'Produto A',
        40,
        'active',
        '2026-01-01',
        '2026-01-01T00:00:00',
        '2026-01-01T00:00:00'
      ),
      (
        1,
        'SKU-C',
        'Produto C',
        10,
        'active',
        '2026-06-01',
        '2026-01-01T00:00:00',
        '2026-01-01T00:00:00'
      );
  `);

  return database;
}

function insertOrder(
  database:
    DatabaseSync,

  values: {
    orderId: string;
    status: string;
    returnRefundStatus?: string | null;
    completedAt: string;
    transactionFee: number;
    netCommissionFee: number;
    netServiceFee: number;
  },
): number {
  const result =
    database
      .prepare(`
        INSERT INTO shopee_orders (
          import_batch_id,
          project_id,
          order_id,
          stable_order_key,
          status,
          status_label,
          return_refund_status,
          created_at,
          paid_at,
          completed_at,
          order_total,
          global_total,
          transaction_fee,
          net_commission_fee,
          net_service_fee,
          raw_json,
          created_at_database,
          updated_at_database
        )
        VALUES (
          1,
          1,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          0,
          0,
          ?,
          ?,
          ?,
          '{}',
          '2026-05-31T00:00:00',
          '2026-05-31T00:00:00'
        );
      `)
      .run(
        values.orderId,
        `stable-${values.orderId}`,
        values.status,
        values.status,
        values.returnRefundStatus ??
          null,
        values.completedAt,
        values.completedAt,
        values.completedAt,
        values.transactionFee,
        values.netCommissionFee,
        values.netServiceFee,
      );

  return Number(
    result.lastInsertRowid,
  );
}

function insertItem(
  database:
    DatabaseSync,

  values: {
    orderDatabaseId: number;
    orderId: string;
    sourceRowNumber: number;
    sku: string | null;
    parentSku: string | null;
    productName: string;
    quantity: number;
    returnedQuantity: number;
    subtotal: number;
  },
): void {
  database
    .prepare(`
      INSERT INTO shopee_order_items (
        shopee_order_id,
        import_batch_id,
        source_row_number,
        stable_item_key,
        marketplace_order_id,
        parent_sku,
        sku,
        product_name,
        variation_name,
        original_price,
        agreed_price,
        quantity,
        returned_quantity,
        product_subtotal,
        estimated_shipping_fee,
        raw_json,
        created_at_database,
        updated_at_database
      )
      VALUES (
        ?,
        1,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        NULL,
        NULL,
        NULL,
        ?,
        ?,
        ?,
        0,
        '{}',
        '2026-05-31T00:00:00',
        '2026-05-31T00:00:00'
      );
    `)
    .run(
      values.orderDatabaseId,
      values.sourceRowNumber,
      `${values.orderId}-${values.sourceRowNumber}`,
      values.orderId,
      values.parentSku,
      values.sku,
      values.productName,
      values.quantity,
      values.returnedQuantity,
      values.subtotal,
    );
}

function seedOrders(
  database:
    DatabaseSync,
): void {
  const orderOneId =
    insertOrder(
      database,
      {
        orderId:
          'ORD-1',
        status:
          'completed',
        completedAt:
          '2026-05-10T10:00:00',
        transactionFee:
          10,
        netCommissionFee:
          10,
        netServiceFee:
          10,
      },
    );

  insertItem(
    database,
    {
      orderDatabaseId:
        orderOneId,
      orderId:
        'ORD-1',
      sourceRowNumber:
        2,
      sku:
        'SKU-A',
      parentSku:
        'PARENT-A',
      productName:
        'Produto A',
      quantity:
        1,
      returnedQuantity:
        0,
      subtotal:
        100,
    },
  );

  insertItem(
    database,
    {
      orderDatabaseId:
        orderOneId,
      orderId:
        'ORD-1',
      sourceRowNumber:
        3,
      sku:
        'SKU-B',
      parentSku:
        'PARENT-B',
      productName:
        'Produto B',
      quantity:
        1,
      returnedQuantity:
        0,
      subtotal:
        100,
    },
  );

  const orderTwoId =
    insertOrder(
      database,
      {
        orderId:
          'ORD-2',
        status:
          'return_refund',
        returnRefundStatus:
          'Reembolso solicitado',
        completedAt:
          '2026-05-12T10:00:00',
        transactionFee:
          1,
        netCommissionFee:
          2,
        netServiceFee:
          2,
      },
    );

  insertItem(
    database,
    {
      orderDatabaseId:
        orderTwoId,
      orderId:
        'ORD-2',
      sourceRowNumber:
        4,
      sku:
        'SKU-C',
      parentSku:
        'PARENT-C',
      productName:
        'Produto C',
      quantity:
        2,
      returnedQuantity:
        1,
      subtotal:
        50,
    },
  );

  const cancelledOrderId =
    insertOrder(
      database,
      {
        orderId:
          'ORD-3',
        status:
          'cancelled',
        completedAt:
          '2026-05-13T10:00:00',
        transactionFee:
          50,
        netCommissionFee:
          50,
        netServiceFee:
          50,
      },
    );

  insertItem(
    database,
    {
      orderDatabaseId:
        cancelledOrderId,
      orderId:
        'ORD-3',
      sourceRowNumber:
        5,
      sku:
        'SKU-A',
      parentSku:
        'PARENT-A',
      productName:
        'Produto Cancelado',
      quantity:
        10,
      returnedQuantity:
        0,
      subtotal:
        999,
    },
  );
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

    temporaryDirectory =
      null;
  }
});

describe('getShopeeProfitabilityInDatabase', () => {
  it('calcula resumo, rankings e problemas de custo em banco temporario', () => {
    const database =
      createDatabase();

    try {
      seedOrders(
        database,
      );

      const response =
        getShopeeProfitabilityInDatabase(
          database,
          {
            projectId:
              1,
          },
        );

      expect(response.error).toBeUndefined();
      expect(response.report?.summary).toMatchObject({
        grossRevenue: 250,
        netRevenue: 215,
        totalFees: 35,
        knownProductCost: 40,
        totalProductCost: null,
        contributionProfit: null,
        contributionMargin: null,
        averageTicket: 125,
        costCoverage: 0.4,
      });
      expect(response.report?.operational).toMatchObject({
        orderCount: 3,
        itemCount: 4,
        soldQuantity: 4,
        returnedQuantity: 1,
        cancelledOrders: 1,
        returnRefundOrders: 1,
      });
      expect(
        response.report?.topSellingProducts,
      ).toContainEqual(
        expect.objectContaining({
          productName:
            'Produto C',
          soldQuantity:
            1,
          costStatus:
            'no_effective_cost',
        }),
      );
      expect(response.report?.topRevenueProducts[0]).toMatchObject({
        productName: 'Produto A',
        grossRevenue: 100,
      });
      expect(response.report?.topProfitProducts[0]).toMatchObject({
        productName: 'Produto A',
        contributionProfit: 45,
      });
      expect(response.report?.missingCostItems).toHaveLength(1);
      expect(response.report?.missingCostItems[0]).toMatchObject({
        sku: 'SKU-B',
        reason: 'sku_not_found',
      });
      expect(response.report?.noEffectiveCostItems).toHaveLength(1);
      expect(response.report?.noEffectiveCostItems[0]).toMatchObject({
        sku: 'SKU-C',
        reason: 'no_effective_cost',
      });
    } finally {
      database.close();
    }
  });

  it('filtra por periodo de venda', () => {
    const database =
      createDatabase();

    try {
      seedOrders(
        database,
      );

      const response =
        getShopeeProfitabilityInDatabase(
          database,
          {
            projectId:
              1,
            periodStart:
              '2026-05-12',
            periodEnd:
              '2026-05-12',
          },
        );

      expect(response.report?.summary.grossRevenue).toBe(50);
      expect(response.report?.summary.totalFees).toBe(5);
      expect(response.report?.operational.orderCount).toBe(1);
      expect(response.report?.operational.returnRefundOrders).toBe(1);
      expect(response.report?.missingCostItems).toHaveLength(0);
      expect(response.report?.noEffectiveCostItems).toHaveLength(1);
    } finally {
      database.close();
    }
  });

  it('respeita data final de vigencia do custo cadastrada no banco', () => {
    const database =
      createDatabase();

    try {
      seedOrders(
        database,
      );

      database
        .prepare(`
          UPDATE product_costs
          SET effective_to = ?
          WHERE sku = ?;
        `)
        .run(
          '2026-05-09',
          'SKU-A',
        );

      const response =
        getShopeeProfitabilityInDatabase(
          database,
          {
            projectId:
              1,
            periodStart:
              '2026-05-10',
            periodEnd:
              '2026-05-10',
          },
        );

      expect(response.error).toBeUndefined();
      expect(response.report?.summary).toMatchObject({
        knownProductCost: 0,
        totalProductCost: null,
        contributionProfit: null,
        contributionMargin: null,
        costCoverage: 0,
      });
      expect(response.report?.noEffectiveCostItems).toContainEqual(
        expect.objectContaining({
          sku:
            'SKU-A',
          reason:
            'no_effective_cost',
        }),
      );
    } finally {
      database.close();
    }
  });

  it('retorna erro previsivel para projeto inexistente', () => {
    const database =
      createDatabase();

    try {
      const response =
        getShopeeProfitabilityInDatabase(
          database,
          {
            projectId:
              999,
          },
        );

      expect(response.report).toBeNull();
      expect(response.error).toContain(
        'projeto 999',
      );
    } finally {
      database.close();
    }
  });
});
