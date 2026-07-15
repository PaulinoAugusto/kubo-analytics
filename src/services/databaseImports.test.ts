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
  SaveShopeeBalanceImportRequest,
} from '../shared/databaseImports';

import {
  saveShopeeBalanceImportInDatabase,
} from './databaseImports';
import {
  createOperationLogInDatabase,
} from './operationLogs';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-balance-import-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'balance.db',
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
      source_content_hash TEXT,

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

    CREATE TABLE shopee_balance_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      source_row_number INTEGER NOT NULL,
      transaction_date TEXT,
      transaction_type TEXT NOT NULL,
      description TEXT NOT NULL,
      order_id TEXT,
      direction TEXT NOT NULL,
      amount REAL,
      status TEXT NOT NULL,
      status_label TEXT NOT NULL,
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
      '2026-03-01T00:00:00',
      '2026-03-01T00:00:00'
    );
  `);

  return database;
}

function createRequest():
SaveShopeeBalanceImportRequest {
  return {
    file: {
      name:
        'saldo.xlsx',
      path:
        'Planilhas/saldo.xlsx',
      extension:
        'xlsx',
      size:
        1000,
    },
    sheet: {
      name:
        'Transaction Report',
      rowCount:
        2,
      dataRowCount:
        1,
      columnCount:
        8,
      headers:
        [],
      identification: {
        marketplace:
          'shopee',
        reportType:
          'shopee_balance_transactions',
        label:
          'Shopee - Transacoes e Saldo',
        confidence:
          1,
        matchedHeaders:
          [],
      },
    },
    result: {
      transactions: [
        {
          sourceRowNumber:
            2,
          date:
            '2026-03-01T10:00:00',
          transactionType:
            'Renda do Pedido',
          description:
            'Venda confirmada',
          orderId:
            'ORD-1',
          direction:
            'inflow',
          amount:
            100,
          status:
            'completed',
          statusLabel:
            'Completed',
          balanceAfter:
            100,
          raw:
            {
              Data:
                '2026-03-01',
            },
        },
      ],
      summary: {
        totalRows:
          1,
        parsedRows:
          1,
        invalidRows:
          0,
        inflow:
          100,
        outflow:
          0,
        netMovement:
          100,
        endingBalance:
          100,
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

  return Number(
    row?.count ??
    0,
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

describe('saveShopeeBalanceImportInDatabase', () => {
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
              'shopee_balance_import',
            marketplace:
              'shopee',
            reportType:
              'shopee_balance_transactions',
            fileName:
              'saldo.xlsx',
          },
        );

      const response =
        saveShopeeBalanceImportInDatabase(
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

  it('deduplica reimportacao do mesmo conteudo com outro arquivo', () => {
    const database =
      createTemporaryDatabase();

    try {
      const request =
        createRequest();

      const firstResponse =
        saveShopeeBalanceImportInDatabase(
          database,
          request,
        );

      const secondResponse =
        saveShopeeBalanceImportInDatabase(
          database,
          {
            ...request,
            file: {
              ...request.file,
              name:
                'saldo-renomeado.xlsx',
              path:
                'Planilhas/copia.xlsx',
              size:
                2000,
            },
          },
        );

      expect(firstResponse.status).toBe('saved');
      expect(secondResponse.status).toBe('duplicate');
      expect(secondResponse.importBatchId).toBe(
        firstResponse.importBatchId,
      );
      expect(countRows(database, 'import_batches')).toBe(1);
      expect(countRows(database, 'import_sheets')).toBe(1);
      expect(countRows(database, 'shopee_balance_transactions')).toBe(1);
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

  it('mantem compatibilidade com lotes antigos sem hash de conteudo', () => {
    const database =
      createTemporaryDatabase();

    try {
      const request =
        createRequest();

      database
        .prepare(`
          INSERT INTO import_batches (
            project_id,
            file_name,
            original_file_path,
            file_extension,
            file_size,
            marketplace,
            report_type,
            status,
            imported_at,
            source_content_hash
          )
          VALUES (
            1,
            ?,
            ?,
            ?,
            ?,
            'shopee',
            'shopee_balance_transactions',
            'completed',
            '2026-03-01T00:00:00',
            NULL
          );
        `)
        .run(
          request.file.name,
          request.file.path,
          request.file.extension,
          request.file.size,
        );

      database
        .prepare(`
          INSERT INTO import_sheets (
            import_batch_id,
            sheet_name,
            row_count,
            column_count,
            identification_confidence
          )
          VALUES (
            1,
            ?,
            ?,
            ?,
            ?
          );
        `)
        .run(
          request.sheet.name,
          request.sheet.rowCount,
          request.sheet.columnCount,
          request.sheet.identification
            .confidence,
        );

      const response =
        saveShopeeBalanceImportInDatabase(
          database,
          request,
        );

      expect(response.status).toBe('duplicate');
      expect(response.importBatchId).toBe(1);
      expect(countRows(database, 'import_batches')).toBe(1);
    } finally {
      database.close();
    }
  });
});
