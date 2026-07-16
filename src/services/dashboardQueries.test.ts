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
  getOverviewDashboardInDatabase,
  markDashboardAlertReviewedInDatabase,
} from './dashboardQueries';
import {
  ensureDashboardSchema,
} from './dashboardSchema';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  ensureProductsSchema,
} from './productsSchema';
import {
  ensurePurchasingSchema,
} from './purchasingSchema';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';

let temporaryDirectory:
string | null = null;

let activeDatabase:
DatabaseSync | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-dashboard-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'dashboard.db',
      ),
    );

  activeDatabase =
    database;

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
      source_content_hash TEXT,
      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE TABLE shopee_balance_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      source_row_number INTEGER NOT NULL,
      transaction_date TEXT,
      description TEXT NOT NULL,
      direction TEXT NOT NULL,
      amount REAL NOT NULL,
      balance_after REAL,
      raw_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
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
  `);

  ensureCostsSchema(database);
  ensureShopeeOrdersSchema(database);
  ensureProductsSchema(database);
  ensureInventorySchema(database);
  ensurePurchasingSchema(database);
  ensureDashboardSchema(database);

  return database;
}

function seedDashboardData(
  database:
    DatabaseSync,
): void {
  database.exec(`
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
    VALUES
      (1, 'saldo.csv', '/tmp/saldo.csv', '.csv', 100, 'shopee', 'shopee_balance_transactions', 'completed', '2026-05-10T00:00:00'),
      (1, 'falha.csv', '/tmp/falha.csv', '.csv', 100, 'shopee', 'shopee_orders', 'failed', '2026-05-10T00:00:00');

    INSERT INTO shopee_balance_transactions (
      import_batch_id,
      source_row_number,
      transaction_date,
      description,
      direction,
      amount,
      balance_after,
      raw_json,
      created_at
    )
    VALUES
      (1, 1, '2026-05-10T10:00:00', 'Entrada', 'inflow', 200, 200, '{}', '2026-05-10T10:00:00'),
      (1, 2, '2026-05-11T10:00:00', 'Saida', 'outflow', -50, 150, '{}', '2026-05-11T10:00:00');

    INSERT INTO products (
      project_id,
      internal_sku,
      name,
      brand,
      category,
      variant,
      status,
      unit_of_measure,
      replenishment_lead_time_days,
      minimum_stock,
      safety_stock,
      units_per_box,
      reference_standard_cost,
      created_at,
      updated_at
    )
    VALUES (
      1,
      'SKU-1',
      'Produto teste',
      'Kubo',
      'Categoria',
      'Padrao',
      'active',
      'un',
      7,
      5,
      2,
      1,
      NULL,
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );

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
    VALUES (
      1,
      'SKU-1',
      'Produto teste',
      120,
      'active',
      '2026-01-01',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );

    INSERT INTO product_external_mappings (
      project_id,
      marketplace,
      store,
      external_sku,
      external_name,
      product_id,
      status,
      origin,
      created_at,
      updated_at
    )
    VALUES (
      1,
      'shopee',
      'Loja',
      'SKU-EXT',
      'Produto externo',
      NULL,
      'unlinked',
      'import',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );

    INSERT INTO inventory_locations (
      project_id,
      name,
      status,
      created_at,
      updated_at
    )
    VALUES (
      1,
      'Principal',
      'active',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );

    INSERT INTO inventory_movements (
      project_id,
      product_id,
      location_id,
      movement_type,
      quantity,
      physical_delta,
      reserved_delta,
      occurred_at,
      technical_origin,
      audit_operation,
      created_at
    )
    VALUES (
      1,
      1,
      1,
      'initial_stock',
      3,
      3,
      0,
      '2026-05-01T00:00:00',
      'test',
      'seed',
      '2026-05-01T00:00:00'
    );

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
      2,
      1,
      'O-1',
      'shopee:O-1',
      'completed',
      'Concluido',
      '2026-05-12T00:00:00',
      '2026-05-12T00:00:00',
      '2026-05-12T00:00:00',
      100,
      100,
      10,
      5,
      5,
      '{}',
      '2026-05-12T00:00:00',
      '2026-05-12T00:00:00'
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
      product_subtotal,
      raw_json,
      created_at_database,
      updated_at_database
    )
    VALUES (
      1,
      2,
      1,
      'shopee:O-1:1',
      'O-1',
      'SKU-1',
      'Produto teste',
      1,
      0,
      100,
      '{}',
      '2026-05-12T00:00:00',
      '2026-05-12T00:00:00'
    );
  `);
}

function countRows(
  database:
    DatabaseSync,
  tableName:
    string,
): number {
  const row =
    database
      .prepare(
        `SELECT COUNT(*) AS count FROM ${tableName};`,
      )
      .get() as {
      count:
        number;
    };

  return row.count;
}

afterEach(
  () => {
    if (activeDatabase) {
      activeDatabase.close();
      activeDatabase =
        null;
    }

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
  },
);

describe(
  'dashboardQueries',
  () => {
    it(
      'calcula dashboard consolidado e alertas com dados sinteticos',
      () => {
        const database =
          createTemporaryDatabase();

        seedDashboardData(database);

        const response =
          getOverviewDashboardInDatabase(
            database,
            {
              projectId:
                1,
              periodStart:
                '2026-05-01',
              periodEnd:
                '2026-05-31',
            },
          );

        expect(response.error).toBeUndefined();
        expect(response.report?.summary.netMovement).toBe(150);
        expect(response.report?.operational.grossRevenue).toBe(100);
        expect(response.report?.operational.orderCount).toBe(1);
        expect(response.report?.operational.productsWithoutCost).toBe(1);
        expect(response.report?.operational.unlinkedProducts).toBe(1);
        expect(response.report?.operational.failedImports).toBe(1);
        expect(response.report?.revenueRanking[0]?.sku).toBe('SKU-1');
        expect(
          response.report?.alerts.map(
            (alert) =>
              alert.code,
          ),
        ).toEqual(
          expect.arrayContaining([
            'MARGIN_NEGATIVE',
            'PRODUCT_WITHOUT_COST',
            'SKU_UNLINKED',
            'IMPORT_FAILED',
          ]),
        );
      },
    );

    it(
      'marca alerta como revisado e registra historico',
      () => {
        const database =
          createTemporaryDatabase();

        seedDashboardData(database);

        const response =
          markDashboardAlertReviewedInDatabase(
            database,
            {
              projectId:
                1,
              alertId:
                'products-without-cost:1',
              reviewed:
                true,
              note:
                'Validado',
            },
          );

        expect(response.success).toBe(true);
        expect(response.alert?.status).toBe('reviewed');
        expect(
          countRows(
            database,
            'dashboard_alert_review_history',
          ),
        ).toBe(1);

        const dashboard =
          getOverviewDashboardInDatabase(
            database,
            {
              projectId:
                1,
            },
          );

        const reviewedAlert =
          dashboard.report?.alerts.find(
            (alert) =>
              alert.id === 'products-without-cost:1',
          );

        expect(reviewedAlert?.status).toBe('reviewed');
        expect(reviewedAlert?.reviewNote).toBe('Validado');
      },
    );
  },
);
