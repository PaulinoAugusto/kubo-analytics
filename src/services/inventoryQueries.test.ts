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
  listInventoryBalancesInDatabase,
  listInventoryMovementsInDatabase,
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

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-inventory-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'inventory.db',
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
          'SKU-001',
        name:
          'Produto Estoque',
        brand:
          'Kubo',
        category:
          'Acessorios',
        variant:
          'Azul',
        unitOfMeasure:
          'un',
        replenishmentLeadTimeDays:
          10,
        minimumStock:
          2,
        safetyStock:
          1,
        unitsPerBox:
          6,
      },
    );

  return response.product?.id ?? 0;
}

function createLocation(
  database:
    DatabaseSync,
): number {
  const response =
    createInventoryLocationInDatabase(
      database,
      {
        projectId:
          1,
        name:
          'Principal',
      },
    );

  return response.location?.id ?? 0;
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

describe('inventoryQueries', () => {
  it('calcula saldo por movimentacoes de entrada, saida, reserva e liberacao', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const locationId =
        createLocation(database);

      createInventoryMovementInDatabase(
        database,
        {
          projectId:
            1,
          productId,
          locationId,
          movementType:
            'initial_stock',
          quantity:
            10,
          occurredAt:
            '2026-05-01T10:00:00.000Z',
          technicalOrigin:
            'test',
          auditOperation:
            'initial',
        },
      );
      createInventoryMovementInDatabase(
        database,
        {
          projectId:
            1,
          productId,
          locationId,
          movementType:
            'reserve',
          quantity:
            3,
          occurredAt:
            '2026-05-01T11:00:00.000Z',
          technicalOrigin:
            'test',
          auditOperation:
            'reserve',
        },
      );
      createInventoryMovementInDatabase(
        database,
        {
          projectId:
            1,
          productId,
          locationId,
          movementType:
            'release_reserve',
          quantity:
            1,
          occurredAt:
            '2026-05-01T12:00:00.000Z',
          technicalOrigin:
            'test',
          auditOperation:
            'release',
        },
      );
      createInventoryMovementInDatabase(
        database,
        {
          projectId:
            1,
          productId,
          locationId,
          movementType:
            'sale_out',
          quantity:
            4,
          occurredAt:
            '2026-05-01T13:00:00.000Z',
          technicalOrigin:
            'test',
          auditOperation:
            'sale',
        },
      );

      const balances =
        listInventoryBalancesInDatabase(
          database,
          {
            projectId:
              1,
          },
        );

      expect(balances.balances[0]).toMatchObject({
        physicalQuantity:
          6,
        reservedQuantity:
          2,
        availableQuantity:
          4,
      });
    } finally {
      database.close();
    }
  });

  it('deduplica movimentacoes de importacao por sourceKey', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const locationId =
        createLocation(database);

      const request = {
        projectId:
          1,
        productId,
        locationId,
        movementType:
          'sale_out' as const,
        quantity:
          1,
        occurredAt:
          '2026-05-01T10:00:00.000Z',
        technicalOrigin:
          'import',
        auditOperation:
          'order-import',
        sourceKey:
          'shopee:order-1:item-1',
        allowNegativeStock:
          true,
      };

      const first =
        createInventoryMovementInDatabase(
          database,
          request,
        );
      const second =
        createInventoryMovementInDatabase(
          database,
          request,
        );

      expect(first.duplicate).toBe(false);
      expect(second.duplicate).toBe(true);
      expect(countRows(database, 'inventory_movements')).toBe(1);
    } finally {
      database.close();
    }
  });

  it('bloqueia estoque negativo por padrao e permite com alerta explicito', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const locationId =
        createLocation(database);

      const blocked =
        createInventoryMovementInDatabase(
          database,
          {
            projectId:
              1,
            productId,
            locationId,
            movementType:
              'sale_out',
            quantity:
              1,
            occurredAt:
              '2026-05-01T10:00:00.000Z',
            technicalOrigin:
              'test',
            auditOperation:
              'sale',
          },
        );

      const allowed =
        createInventoryMovementInDatabase(
          database,
          {
            projectId:
              1,
            productId,
            locationId,
            movementType:
              'sale_out',
            quantity:
              1,
            occurredAt:
              '2026-05-01T10:00:00.000Z',
            technicalOrigin:
              'test',
            auditOperation:
              'sale',
            allowNegativeStock:
              true,
          },
        );

      expect(blocked.movement).toBeNull();
      expect(blocked.error).toContain('negativo');
      expect(allowed.movement?.physicalDelta).toBe(-1);
      expect(allowed.warning).toContain('negativo');
    } finally {
      database.close();
    }
  });

  it('lista movimentacoes com filtros e paginacao', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const locationId =
        createLocation(database);

      ['DOC-1', 'DOC-2', 'DOC-3'].forEach(
        (document) => {
          createInventoryMovementInDatabase(
            database,
            {
              projectId:
                1,
              productId,
              locationId,
              movementType:
                'purchase_in',
              quantity:
                2,
              occurredAt:
                '2026-05-01T10:00:00.000Z',
              sourceDocument:
                document,
              technicalOrigin:
                'test',
              auditOperation:
                'purchase',
            },
          );
        },
      );

      const page =
        listInventoryMovementsInDatabase(
          database,
          {
            projectId:
              1,
            search:
              'DOC',
            page:
              1,
            pageSize:
              2,
          },
        );

      expect(page.total).toBe(3);
      expect(page.movements).toHaveLength(2);
    } finally {
      database.close();
    }
  });

  it('faz rollback quando a persistencia da movimentacao falha', () => {
    const database =
      createTemporaryDatabase();

    try {
      const productId =
        createProduct(database);
      const locationId =
        createLocation(database);

      database.exec(`
        CREATE TRIGGER fail_inventory_movement
        BEFORE INSERT ON inventory_movements
        BEGIN
          SELECT RAISE(ABORT, 'falha simulada');
        END;
      `);

      const response =
        createInventoryMovementInDatabase(
          database,
          {
            projectId:
              1,
            productId,
            locationId,
            movementType:
              'initial_stock',
            quantity:
              10,
            occurredAt:
              '2026-05-01T10:00:00.000Z',
            technicalOrigin:
              'test',
            auditOperation:
              'initial',
          },
        );

      expect(response.movement).toBeNull();
      expect(countRows(database, 'inventory_movements')).toBe(0);
      expect(countRows(database, 'operation_logs')).toBeGreaterThan(0);
    } finally {
      database.close();
    }
  });
});
