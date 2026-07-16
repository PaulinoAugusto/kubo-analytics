import {
  mkdtempSync,
  rmSync,
} from 'node:fs';
import {
  tmpdir,
} from 'node:os';
import path from 'node:path';
import {
  performance,
} from 'node:perf_hooks';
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
  listInventoryBalancesInDatabase,
  listInventoryMovementsInDatabase,
} from './inventoryQueries';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  ensureProductsSchema,
} from './productsSchema';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-performance-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'performance.db',
      ),
    );

  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = MEMORY;
    PRAGMA synchronous = OFF;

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
      'Projeto Performance',
      'shopee',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );
  `);

  ensureProductsSchema(database);
  ensureInventorySchema(database);

  return database;
}

function seedInventoryVolume(
  database:
    DatabaseSync,
): void {
  const productStatement =
    database.prepare(`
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
      VALUES (?, ?, ?, 'Kubo', 'Categoria', 'Padrao', 'active', 'un', 7, 5, 2, 1, 12.5, ?, ?);
    `);
  const locationStatement =
    database.prepare(`
      INSERT INTO inventory_locations (
        project_id,
        name,
        status,
        created_at,
        updated_at
      )
      VALUES (1, 'Principal', 'active', ?, ?);
    `);
  const movementStatement =
    database.prepare(`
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
        related_order_id,
        technical_origin,
        audit_operation,
        source_key,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'performance-test', 'seed', ?, ?);
    `);
  const now =
    '2026-06-01T00:00:00.000Z';

  database.exec('BEGIN;');

  try {
    for (let index = 1; index <= 200; index += 1) {
      productStatement.run(
        1,
        `SKU-${String(index).padStart(4, '0')}`,
        `Produto ${index}`,
        now,
        now,
      );
    }

    locationStatement.run(
      now,
      now,
    );

    for (let index = 1; index <= 6000; index += 1) {
      const productId =
        (index % 200) + 1;
      const quantity =
        (index % 5) + 1;
      const isSale =
        index % 3 === 0;
      const date =
        new Date(
          Date.UTC(
            2026,
            5,
            1,
            0,
            index,
            0,
          ),
        ).toISOString();

      movementStatement.run(
        1,
        productId,
        1,
        isSale
          ? 'sale_out'
          : 'purchase_in',
        quantity,
        isSale
          ? -quantity
          : quantity,
        0,
        date,
        `DOC-${index}`,
        `ORDER-${index}`,
        `performance:${index}`,
        now,
      );
    }

    database.exec('COMMIT;');
  } catch (error) {
    database.exec('ROLLBACK;');
    throw error;
  }
}

function explainUsesIndex(
  database:
    DatabaseSync,
  sql:
    string,
  parameters:
    Array<number | string>,
  indexName:
    string,
): boolean {
  const rows =
    database
      .prepare(
        `EXPLAIN QUERY PLAN ${sql}`,
      )
      .all(...parameters) as Array<{
      detail:
        string;
    }>;

  return rows.some(
    (row) =>
      row.detail.includes(indexName),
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
    temporaryDirectory = null;
  }
});

describe('performanceScenarios', () => {
  it('mantem consultas de estoque paginadas com volume sintetico', () => {
    const database =
      createTemporaryDatabase();

    try {
      seedInventoryVolume(database);

      expect(
        explainUsesIndex(
          database,
          `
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
            WHERE movement.project_id = ?
            ORDER BY movement.occurred_at DESC, movement.id DESC
            LIMIT ?
            OFFSET ?;
          `,
          [
            1,
            100,
            0,
          ],
          'idx_inventory_movements_project_occurred',
        ),
      ).toBe(true);

      const movementsStart =
        performance.now();
      const movements =
        listInventoryMovementsInDatabase(
          database,
          {
            projectId:
              1,
            page:
              1,
            pageSize:
              100,
          },
        );
      const movementsDuration =
        performance.now() - movementsStart;

      const balancesStart =
        performance.now();
      const balances =
        listInventoryBalancesInDatabase(
          database,
          {
            projectId:
              1,
            page:
              1,
            pageSize:
              100,
          },
        );
      const balancesDuration =
        performance.now() - balancesStart;

      expect(movements.error).toBeUndefined();
      expect(movements.total).toBe(6000);
      expect(movements.movements).toHaveLength(100);
      expect(movements.movements[0]?.sourceDocument).toBe('DOC-6000');
      expect(movementsDuration).toBeLessThan(1000);

      expect(balances.error).toBeUndefined();
      expect(balances.total).toBe(200);
      expect(balances.balances).toHaveLength(100);
      expect(balancesDuration).toBeLessThan(1500);
    } finally {
      database.close();
    }
  });
});
