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

import type {
  SaveShopeeOrdersImportRequest,
} from '../shared/databaseImports';

import {
  saveShopeeOrdersImportInDatabase,
} from './shopeeOrdersImports';
import {
  createOperationLogInDatabase,
} from './operationLogs';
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
        'kubo-orders-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'orders.db',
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

      FOREIGN KEY (
        project_id
      )
      REFERENCES projects (
        id
      )
      ON DELETE CASCADE
    );

    CREATE TABLE import_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      sheet_name TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      column_count INTEGER NOT NULL,
      identification_confidence REAL NOT NULL,

      FOREIGN KEY (
        import_batch_id
      )
      REFERENCES import_batches (
        id
      )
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

  return database;
}

function createRequest():
SaveShopeeOrdersImportRequest {
  return {
    file: {
      name:
        'orders.xlsx',
      path:
        'Planilhas/orders.xlsx',
      extension:
        'xlsx',
      size:
        12345,
    },

    sheet: {
      name:
        'orders',
      rowCount:
        3,
      dataRowCount:
        2,
      columnCount:
        25,
      headers: [
        'ID do pedido',
        'Nome do Produto',
      ],
      identification: {
        marketplace:
          'shopee',
        reportType:
          'shopee_orders',
        label:
          'Shopee - Pedidos e Produtos',
        confidence:
          1,
        matchedHeaders:
          [],
      },
    },

    result: {
      orderLines: [
        {
          sourceRowNumber:
            2,
          orderId:
            'ORD-1',
          status:
            'completed',
          statusLabel:
            'Completed',
          returnRefundStatus:
            null,
          createdAt:
            '2026-05-01T10:00:00',
          paidAt:
            '2026-05-01T10:05:00',
          completedAt:
            '2026-05-02T10:00:00',
          parentSku:
            'PARENT-1',
          sku:
            'SKU-1-A',
          productName:
            'Produto A',
          variationName:
            'Azul',
          originalPrice:
            120,
          agreedPrice:
            100,
          quantity:
            1,
          returnedQuantity:
            0,
          productSubtotal:
            100,
          transactionFee:
            1.11,
          grossCommissionFee:
            3,
          netCommissionFee:
            2.22,
          grossServiceFee:
            4,
          netServiceFee:
            3.33,
          orderTotal:
            200,
          globalTotal:
            200,
          estimatedShippingFee:
            10,
          raw: {
            'ID do pedido':
              'ORD-1',
          },
        },
        {
          sourceRowNumber:
            3,
          orderId:
            'ORD-1',
          status:
            'completed',
          statusLabel:
            'Completed',
          returnRefundStatus:
            null,
          createdAt:
            '2026-05-01T10:00:00',
          paidAt:
            '2026-05-01T10:05:00',
          completedAt:
            '2026-05-02T10:00:00',
          parentSku:
            'PARENT-1',
          sku:
            'SKU-1-B',
          productName:
            'Produto B',
          variationName:
            'Verde',
          originalPrice:
            120,
          agreedPrice:
            100,
          quantity:
            1,
          returnedQuantity:
            0,
          productSubtotal:
            100,
          transactionFee:
            9.99,
          grossCommissionFee:
            9.99,
          netCommissionFee:
            9.99,
          grossServiceFee:
            9.99,
          netServiceFee:
            9.99,
          orderTotal:
            200,
          globalTotal:
            200,
          estimatedShippingFee:
            10,
          raw: {
            'ID do pedido':
              'ORD-1',
          },
        },
      ],
      summary: {
        totalRows:
          2,
        parsedRows:
          2,
        invalidRows:
          0,
        uniqueOrders:
          1,
        uniqueSkus:
          2,
        quantitySold:
          2,
        quantityReturned:
          0,
        productSubtotal:
          200,
        transactionFees:
          1.11,
        netCommissionFees:
          2.22,
        netServiceFees:
          3.33,
      },
      errors:
        [],
    },
  };
}

function countRows(
  database:
    DatabaseSync,

  tableName:
    string,
): number {
  const result =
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

  return Number(
    result?.count ??
    0,
  );
}

afterEach(() => {
  if (
    temporaryDirectory
  ) {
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

describe('saveShopeeOrdersImportInDatabase', () => {
  it('reaproveita operationId existente sem criar log duplicado', () => {
    const database =
      createTemporaryDatabase();

    try {
      const operationId =
        createOperationLogInDatabase(
          database,
          {
            projectId:
              1,
            operationType:
              'shopee_orders_import',
            marketplace:
              'shopee',
            reportType:
              'shopee_orders',
            fileName:
              'orders.xlsx',
          },
        );

      const response =
        saveShopeeOrdersImportInDatabase(
          database,
          {
            ...createRequest(),
            operationId,
          },
        );

      expect(response.status).toBe('saved');
      expect(countRows(database, 'operation_logs')).toBe(1);

      const log =
        database
          .prepare(`
            SELECT
              operation_id,
              status,
              content_hash
            FROM operation_logs
            LIMIT 1;
          `)
          .get() as
          | {
              operation_id:
                string;
              status:
                string;
              content_hash:
                string | null;
            }
          | undefined;

      expect(log).toMatchObject({
        operation_id:
          operationId,
        status:
          'success',
      });
      expect(log?.content_hash).toMatch(
        /^[a-f0-9]{64}$/,
      );
    } finally {
      database.close();
    }
  });

  it('salva pedidos e itens em banco temporario com rastreabilidade do lote', () => {
    const database =
      createTemporaryDatabase();

    try {
      const response =
        saveShopeeOrdersImportInDatabase(
          database,
          createRequest(),
        );

      expect(response.status).toBe('saved');
      expect(response.insertedOrders).toBe(1);
      expect(response.insertedItems).toBe(2);
      expect(countRows(database, 'import_batches')).toBe(1);
      expect(countRows(database, 'import_sheets')).toBe(1);
      expect(countRows(database, 'shopee_orders')).toBe(1);
      expect(countRows(database, 'shopee_order_items')).toBe(2);
      expect(countRows(database, 'operation_logs')).toBe(1);

      const order =
        database
          .prepare(`
            SELECT
              transaction_fee,
              net_commission_fee,
              net_service_fee
            FROM shopee_orders
            WHERE order_id = 'ORD-1';
          `)
          .get() as
          | {
              transaction_fee:
                number;
              net_commission_fee:
                number;
              net_service_fee:
                number;
            }
          | undefined;

      expect(order).toMatchObject({
        transaction_fee: 1.11,
        net_commission_fee: 2.22,
        net_service_fee: 3.33,
      });
    } finally {
      database.close();
    }
  });

  it('reimportacao do mesmo conteudo retorna duplicate e nao duplica registros', () => {
    const database =
      createTemporaryDatabase();

    try {
      const request =
        createRequest();

      const firstResponse =
        saveShopeeOrdersImportInDatabase(
          database,
          request,
        );

      const secondResponse =
        saveShopeeOrdersImportInDatabase(
          database,
          {
            ...request,
            file: {
              ...request.file,
              name:
                'renamed-orders.xlsx',
              path:
                'Planilhas/copia.xlsx',
            },
          },
        );

      expect(firstResponse.status).toBe('saved');
      expect(secondResponse.status).toBe('duplicate');
      expect(secondResponse.importBatchId).toBe(
        firstResponse.importBatchId,
      );
      expect(countRows(database, 'import_batches')).toBe(1);
      expect(countRows(database, 'shopee_orders')).toBe(1);
      expect(countRows(database, 'shopee_order_items')).toBe(2);
      expect(countRows(database, 'operation_logs')).toBe(2);

      const statuses =
        database
          .prepare(`
            SELECT status
            FROM operation_logs
            ORDER BY id ASC;
          `)
          .all() as unknown as
          Array<{
            status:
              string;
          }>;

      expect(
        statuses.map(
          (row) =>
            row.status,
        ),
      ).toEqual([
        'success',
        'duplicate',
      ]);
    } finally {
      database.close();
    }
  });

  it('faz rollback completo quando a persistencia falha', () => {
    const database =
      createTemporaryDatabase();

    try {
      ensureShopeeOrdersSchema(
        database,
      );

      database.exec(`
        CREATE TRIGGER fail_order_item_insert
        BEFORE INSERT ON shopee_order_items
        BEGIN
          SELECT RAISE(ABORT, 'falha simulada');
        END;
      `);

      const response =
        saveShopeeOrdersImportInDatabase(
          database,
          createRequest(),
        );

      expect(response.status).toBe('error');
      expect(countRows(database, 'import_batches')).toBe(0);
      expect(countRows(database, 'import_sheets')).toBe(0);
      expect(countRows(database, 'shopee_orders')).toBe(0);
      expect(countRows(database, 'shopee_order_items')).toBe(0);
      expect(countRows(database, 'operation_logs')).toBe(1);

      const log =
        database
          .prepare(`
            SELECT
              status,
              error_code
            FROM operation_logs
            LIMIT 1;
          `)
          .get() as
          | {
              status:
                string;
              error_code:
                string;
            }
          | undefined;

      expect(log).toMatchObject({
        status:
          'failed',
        error_code:
          'IMPORT_ROLLBACK',
      });
    } finally {
      database.close();
    }
  });
});
