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
  createOperationDiagnosticInDatabase,
  createOperationLogInDatabase,
  compareOperationLogsInDatabase,
  ensureOperationLogsSchema,
  finishOperationLogInDatabase,
  getOperationLogDetailsInDatabase,
  getRunningOperationTimeoutMs,
  listOperationLogsInDatabase,
  markInterruptedOperationLogsInDatabase,
} from './operationLogs';

let temporaryDirectory:
  string | null = null;

function createDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-operation-logs-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'audit.db',
      ),
    );

  ensureOperationLogsSchema(
    database,
  );

  return database;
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

describe('operationLogs', () => {
  it('cria log running e conclui com success incluindo contadores e duracao', () => {
    const database =
      createDatabase();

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
              'pedidos.xlsx',
            contentHash:
              'abc123456789',
          },
        );

      const runningLog =
        getOperationLogDetailsInDatabase(
          database,
          operationId,
        );

      expect(runningLog).toMatchObject({
        operationId,
        status:
          'running',
        fileName:
          'pedidos.xlsx',
        contentHashShort:
          'abc123456789',
      });

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'success',
          rowsRead:
            10,
          rowsValid:
            8,
          rowsInserted:
            8,
          ordersProcessed:
            4,
          itemsProcessed:
            8,
          friendlyMessage:
            'Importacao concluida.',
          summary: {
            importBatchId:
              12,
          },
        },
      );

      const finishedLog =
        getOperationLogDetailsInDatabase(
          database,
          operationId,
        );

      expect(finishedLog).toMatchObject({
        status:
          'success',
        rowsRead:
          10,
        rowsValid:
          8,
        rowsInserted:
          8,
        ordersProcessed:
          4,
        itemsProcessed:
          8,
        summary: {
          importBatchId:
            12,
        },
      });
      expect(finishedLog?.finishedAt).not.toBeNull();
      expect(finishedLog?.durationMs).not.toBeNull();
    } finally {
      database.close();
    }
  });

  it('registra success_with_warnings, duplicate e failed preservando falha apos rollback externo', () => {
    const database =
      createDatabase();

    try {
      const warningId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'shopee_balance_import',
          },
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId:
            warningId,
          status:
            'success_with_warnings',
          warningsCount:
            2,
          rowsRead:
            20,
          rowsValid:
            18,
        },
      );

      const duplicateId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'duplicate_import',
            contentHash:
              'duplicado',
          },
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId:
            duplicateId,
          status:
            'duplicate',
          duplicateRecords:
            1,
          rowsIgnored:
            20,
        },
      );

      const failedId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'product_cost_create',
          },
        );

      database.exec(
        'BEGIN IMMEDIATE;',
      );
      database.exec(
        'ROLLBACK;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId:
            failedId,
          status:
            'failed',
          failedRows:
            1,
          errorCode:
            'ROLLBACK',
          friendlyMessage:
            'Falha ao salvar.',
          technicalMessage:
            'C:\\Users\\Paulino\\segredo\\arquivo.xlsx token=abc stack line',
        },
      );

      expect(
        getOperationLogDetailsInDatabase(
          database,
          warningId,
        )?.status,
      ).toBe('success_with_warnings');
      expect(
        getOperationLogDetailsInDatabase(
          database,
          duplicateId,
        )?.status,
      ).toBe('duplicate');
      expect(
        getOperationLogDetailsInDatabase(
          database,
          failedId,
        ),
      ).toMatchObject({
        status:
          'failed',
        errorCode:
          'ROLLBACK',
      });
    } finally {
      database.close();
    }
  });

  it('lista com filtros, paginação, ordenação e isolamento por projeto', () => {
    const database =
      createDatabase();

    try {
      const firstId =
        createOperationLogInDatabase(
          database,
          {
            projectId:
              1,
            operationType:
              'shopee_balance_import',
            marketplace:
              'shopee',
          },
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId:
            firstId,
          status:
            'success',
          rowsRead:
            5,
        },
      );

      const secondId =
        createOperationLogInDatabase(
          database,
          {
            projectId:
              2,
            operationType:
              'product_cost_update',
          },
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId:
            secondId,
          status:
            'failed',
        },
      );

      const response =
        listOperationLogsInDatabase(
          database,
          {
            projectId:
              1,
            status:
              'success',
            marketplace:
              'shopee',
            page:
              1,
            pageSize:
              1,
            sortField:
              'startedAt',
            sortDirection:
              'desc',
          },
        );

      expect(response.error).toBeUndefined();
      expect(response.total).toBe(1);
      expect(response.logs).toHaveLength(1);
      expect(response.logs[0]).toMatchObject({
        operationId:
          firstId,
        projectId:
          1,
      });
    } finally {
      database.close();
    }
  });

  it('filtra por periodo de inicio da execucao', () => {
    const database =
      createDatabase();

    try {
      const oldId =
        createOperationLogInDatabase(
          database,
          {
            projectId:
              1,
            operationType:
              'shopee_balance_import',
          },
        );
      const currentId =
        createOperationLogInDatabase(
          database,
          {
            projectId:
              1,
            operationType:
              'shopee_balance_import',
          },
        );

      database
        .prepare(`
          UPDATE operation_logs
          SET started_at = ?
          WHERE operation_id = ?;
        `)
        .run(
          '2026-01-01T10:00:00.000Z',
          oldId,
        );
      database
        .prepare(`
          UPDATE operation_logs
          SET started_at = ?
          WHERE operation_id = ?;
        `)
        .run(
          '2026-02-01T10:00:00.000Z',
          currentId,
        );

      const response =
        listOperationLogsInDatabase(
          database,
          {
            projectId:
              1,
            periodStart:
              '2026-02-01',
            periodEnd:
              '2026-02-01',
          },
        );

      expect(response.total).toBe(1);
      expect(response.logs[0].operationId).toBe(currentId);
    } finally {
      database.close();
    }
  });

  it('gera diagnostico sanitizado sem caminho absoluto nem token', () => {
    const database =
      createDatabase();

    try {
      const operationId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'shopee_orders_import',
          },
        );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'failed',
          errorCode:
            'SQLITE_ERROR',
          technicalMessage:
            'Falha em C:\\Users\\Paulino\\Planilhas\\pedido.xlsx token=secreto',
        },
      );

      const response =
        createOperationDiagnosticInDatabase(
          database,
          operationId,
        );

      expect(response.error).toBeUndefined();
      expect(response.diagnostic).toContain(
        'Kubo Analytics 1.0.0',
      );
      expect(response.diagnostic).not.toContain(
        'C:\\Users',
      );
      expect(response.diagnostic).not.toContain(
        'secreto',
      );
    } finally {
      database.close();
    }
  });

  it('compara execucoes compativeis e bloqueia tipos incompativeis', () => {
    const database =
      createDatabase();

    try {
      const leftId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'shopee_orders_import',
          },
        );
      finishOperationLogInDatabase(
        database,
        {
          operationId:
            leftId,
          status:
            'success',
          rowsRead:
            10,
          rowsInserted:
            8,
        },
      );

      const rightId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'shopee_orders_import',
          },
        );
      finishOperationLogInDatabase(
        database,
        {
          operationId:
            rightId,
          status:
            'success',
          rowsRead:
            12,
          rowsInserted:
            9,
        },
      );

      const incompatibleId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'product_cost_delete',
          },
        );

      const comparison =
        compareOperationLogsInDatabase(
          database,
          leftId,
          rightId,
        );

      expect(comparison.comparison?.compatible).toBe(true);
      expect(
        comparison.comparison?.metrics,
      ).toContainEqual(
        expect.objectContaining({
          key:
            'rowsRead',
          difference:
            2,
        }),
      );

      const incompatibleComparison =
        compareOperationLogsInDatabase(
          database,
          leftId,
          incompatibleId,
        );

      expect(
        incompatibleComparison.comparison?.compatible,
      ).toBe(false);
    } finally {
      database.close();
    }
  });

  it('marca operacoes running antigas como interrupted usando regra central', () => {
    const database =
      createDatabase();

    try {
      const operationId =
        createOperationLogInDatabase(
          database,
          {
            operationType:
              'profitability_refresh',
          },
        );

      const now =
        new Date(
          '2026-07-12T12:00:00.000Z',
        );
      const staleStartedAt =
        new Date(
          now.getTime() -
            getRunningOperationTimeoutMs() -
            1000,
        ).toISOString();

      database
        .prepare(`
          UPDATE operation_logs
          SET started_at = ?
          WHERE operation_id = ?;
        `)
        .run(
          staleStartedAt,
          operationId,
        );

      const updated =
        markInterruptedOperationLogsInDatabase(
          database,
          now,
        );

      expect(updated).toBe(1);
      expect(
        getOperationLogDetailsInDatabase(
          database,
          operationId,
        )?.status,
      ).toBe('interrupted');
    } finally {
      database.close();
    }
  });
});
