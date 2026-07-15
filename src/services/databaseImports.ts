import type {
  DatabaseSync,
} from 'node:sqlite';
import {
  createHash,
} from 'node:crypto';

import type {
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from '../shared/databaseImports';

import {
  getDatabase,
} from './database';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';

interface IdQueryResult {
  id: number | bigint;
}

function getErrorMessage(
  error: unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function convertDatabaseId(
  value: number | bigint,
): number {
  return typeof value === 'bigint'
    ? Number(value)
    : value;
}

function normalizeStableValue(
  value:
    unknown,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value)
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .toLowerCase()
    .replace(
      /\s+/g,
      ' ',
    )
    .trim();
}

function createHashFromParts(
  parts:
    unknown[],
): string {
  return createHash(
    'sha256',
  )
    .update(
      parts.map(
        normalizeStableValue,
      ).join('|'),
    )
    .digest('hex');
}

function createBalanceContentHash(
  request:
    SaveShopeeBalanceImportRequest,
): string {
  const stableTransactions =
    request.result.transactions
      .map(
        (transaction) => [
          transaction.sourceRowNumber,
          transaction.date,
          transaction.transactionType,
          transaction.description,
          transaction.orderId,
          transaction.direction,
          transaction.amount,
          transaction.status,
          transaction.balanceAfter,
        ].map(
          normalizeStableValue,
        ).join('|'),
      )
      .sort();

  return createHashFromParts(
    stableTransactions,
  );
}

function resolveProjectId(
  database: DatabaseSync,
  requestedProjectId?: number,
): number | null {
  if (
    typeof requestedProjectId ===
      'number' &&
    Number.isInteger(
      requestedProjectId,
    ) &&
    requestedProjectId > 0
  ) {
    const requestedProject =
      database
        .prepare(`
          SELECT
            id
          FROM projects
          WHERE id = ?
          LIMIT 1;
        `)
        .get(
          requestedProjectId,
        ) as
        | IdQueryResult
        | undefined;

    if (!requestedProject) {
      return null;
    }

    return convertDatabaseId(
      requestedProject.id,
    );
  }

  const defaultProject =
    database
      .prepare(`
        SELECT
          id
        FROM projects
        ORDER BY id
        LIMIT 1;
      `)
      .get() as
      | IdQueryResult
      | undefined;

  if (!defaultProject) {
    return null;
  }

  return convertDatabaseId(
    defaultProject.id,
  );
}

function findDuplicateImport(
  database: DatabaseSync,
  projectId: number,
  request:
    SaveShopeeBalanceImportRequest,
  contentHash:
    string,
): number | null {
  const duplicateImport =
    database
      .prepare(`
        SELECT
          import_batches.id
        FROM import_batches
        INNER JOIN import_sheets
          ON import_sheets.import_batch_id =
            import_batches.id
        WHERE
          import_batches.project_id = ?
          AND import_batches.report_type = ?
          AND import_sheets.sheet_name = ?
          AND (
            import_batches.source_content_hash = ?
            OR (
              import_batches.source_content_hash IS NULL
              AND import_batches.file_name = ?
              AND import_batches.original_file_path = ?
              AND import_batches.file_size = ?
              AND import_sheets.row_count = ?
            )
          )
        LIMIT 1;
      `)
      .get(
        projectId,
        request.sheet.identification
          .reportType,
        request.sheet.name,
        contentHash,
        request.file.name,
        request.file.path,
        request.file.size,
        request.sheet.rowCount,
      ) as
      | IdQueryResult
      | undefined;

  if (!duplicateImport) {
    return null;
  }

  return convertDatabaseId(
    duplicateImport.id,
  );
}

function validateSaveRequest(
  request:
    SaveShopeeBalanceImportRequest,
): string | null {
  if (
    !request ||
    typeof request !== 'object'
  ) {
    return 'A solicitação de gravação é inválida.';
  }

  if (
    !request.file ||
    !request.file.name ||
    !request.file.path
  ) {
    return 'As informações do arquivo são inválidas.';
  }

  if (
    !request.sheet ||
    !request.sheet.name
  ) {
    return 'As informações da aba são inválidas.';
  }

  if (
    request.sheet.identification
      .marketplace !== 'shopee' ||
    request.sheet.identification
      .reportType !==
      'shopee_balance_transactions'
  ) {
    return 'O relatório informado não é um relatório de transações da Shopee.';
  }

  if (
    !request.result ||
    !Array.isArray(
      request.result.transactions,
    )
  ) {
    return 'O resultado processado é inválido.';
  }

  if (
    request.result.transactions
      .length === 0
  ) {
    return 'Nenhuma transação válida foi encontrada para gravação.';
  }

  return null;
}

export function saveShopeeBalanceImportInDatabase(
  database:
    DatabaseSync,

  request:
    SaveShopeeBalanceImportRequest,
): SaveShopeeBalanceImportResponse {
  let operationId:
    string | null = null;

  const validationError =
    validateSaveRequest(
      request,
    );

  if (validationError) {
    operationId =
      request?.operationId ??
      createOperationLogInDatabase(
        database,
        {
          projectId:
            request?.projectId ?? null,
          operationType:
            'shopee_balance_import',
          marketplace:
            'shopee',
          reportType:
            'shopee_balance_transactions',
          fileName:
            request?.file?.name ?? null,
        },
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'VALIDATION_ERROR',
        friendlyMessage:
          validationError,
        technicalMessage:
          validationError,
      },
    );

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedTransactions:
        0,

      message:
        validationError,
    };
  }

  const projectId =
    resolveProjectId(
      database,
      request.projectId,
    );

  if (projectId === null) {
    operationId =
      request.operationId ??
      createOperationLogInDatabase(
        database,
        {
          projectId:
            request.projectId ?? null,
          operationType:
            'shopee_balance_import',
          marketplace:
            'shopee',
          reportType:
            'shopee_balance_transactions',
          fileName:
            request.file.name,
        },
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'PROJECT_NOT_FOUND',
        friendlyMessage:
          'O projeto informado nao foi encontrado.',
      },
    );

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedTransactions:
        0,

      message:
        'O projeto informado não foi encontrado.',
    };
  }

  let transactionStarted =
    false;

  const contentHash =
    createBalanceContentHash(
      request,
    );

  operationId =
    request.operationId ??
    createOperationLogInDatabase(
      database,
      {
        projectId,
        operationType:
          'shopee_balance_import',
        marketplace:
          'shopee',
        reportType:
          'shopee_balance_transactions',
        fileName:
          request.file.name,
        contentHash,
        friendlyMessage:
          'Importacao de saldo Shopee iniciada.',
        summary: {
          sheetName:
            request.sheet.name,
        },
      },
    );

  if (request.operationId) {
    database
      .prepare(`
        UPDATE operation_logs
        SET content_hash = ?
        WHERE operation_id = ?;
      `)
      .run(
        contentHash,
        request.operationId,
      );
  }

  try {
    database.exec(
      'BEGIN IMMEDIATE;',
    );

    transactionStarted = true;

    const duplicateImportId =
      findDuplicateImport(
        database,
        projectId,
        request,
        contentHash,
      );

    if (
      duplicateImportId !== null
    ) {
      database.exec(
        'ROLLBACK;',
      );

      transactionStarted = false;

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'duplicate',
          rowsRead:
            request.result.summary.totalRows,
          rowsValid:
            request.result.summary.parsedRows,
          rowsIgnored:
            request.result.summary.totalRows,
          duplicateRecords:
            1,
          warningsCount:
            request.result.summary.invalidRows,
          friendlyMessage:
            'Este relatorio ja foi salvo anteriormente.',
          summary: {
            duplicateImportId,
          },
        },
      );

      return {
        status:
          'duplicate',

        importBatchId:
          duplicateImportId,

        insertedTransactions:
          0,

        message:
          'Este relatório já foi salvo anteriormente.',
      };
    }

    const importedAt =
      new Date().toISOString();

    const batchResult =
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
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?
          );
        `)
        .run(
          projectId,
          request.file.name,
          request.file.path,
          request.file.extension,
          request.file.size,
          request.sheet.identification
            .marketplace,
          request.sheet.identification
            .reportType,
          'completed',
          importedAt,
          contentHash,
        );

    const importBatchId =
      convertDatabaseId(
        batchResult.lastInsertRowid,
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
          ?,
          ?,
          ?,
          ?,
          ?
        );
      `)
      .run(
        importBatchId,
        request.sheet.name,
        request.sheet.rowCount,
        request.sheet.columnCount,
        request.sheet.identification
          .confidence,
      );

    const insertTransaction =
      database.prepare(`
        INSERT INTO
          shopee_balance_transactions (
            import_batch_id,
            source_row_number,
            transaction_date,
            transaction_type,
            description,
            order_id,
            direction,
            amount,
            status,
            status_label,
            balance_after,
            raw_json,
            created_at
          )
        VALUES (
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?
        );
      `);

    for (
      const transaction
      of request.result.transactions
    ) {
      insertTransaction.run(
        importBatchId,
        transaction.sourceRowNumber,
        transaction.date,
        transaction.transactionType,
        transaction.description,
        transaction.orderId,
        transaction.direction,
        transaction.amount,
        transaction.status,
        transaction.statusLabel,
        transaction.balanceAfter,
        JSON.stringify(
          transaction.raw,
        ),
        importedAt,
      );
    }

    database.exec(
      'COMMIT;',
    );

    transactionStarted = false;

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          request.result.summary.invalidRows > 0
            ? 'success_with_warnings'
            : 'success',
        rowsRead:
          request.result.summary.totalRows,
        rowsValid:
          request.result.summary.parsedRows,
        rowsInserted:
          request.result.transactions
            .length,
        rowsIgnored:
          request.result.summary.invalidRows,
        failedRows:
          request.result.summary.invalidRows,
        warningsCount:
          request.result.summary.invalidRows,
        friendlyMessage:
          'Importacao de saldo Shopee concluida.',
        summary: {
          importBatchId,
          sheetName:
            request.sheet.name,
          inflow:
            request.result.summary.inflow,
          outflow:
            request.result.summary.outflow,
          importProblems:
            request.result.problemSummary
              ? {
                ...request.result
                  .problemSummary,
              }
              : null,
        },
      },
    );

    return {
      status:
        'saved',

      importBatchId,

      insertedTransactions:
        request.result.transactions
          .length,

      message:
        `${request.result.transactions.length.toLocaleString('pt-BR')} transação(ões) salva(s) com sucesso.`,
    };
  } catch (error) {
    if (transactionStarted) {
      try {
        database.exec(
          'ROLLBACK;',
        );
      } catch (
        rollbackError
      ) {
        console.error(
          'Não foi possível desfazer a gravação no banco:',
          rollbackError,
        );
      }
    }

    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao salvar a importação da Shopee:',
      error,
    );

    if (operationId) {
      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'failed',
          rowsRead:
            request.result.summary.totalRows,
          rowsValid:
            request.result.summary.parsedRows,
          failedRows:
            request.result.summary.invalidRows,
          warningsCount:
            request.result.summary.invalidRows,
          errorCode:
            'IMPORT_ROLLBACK',
          friendlyMessage:
            'Falha ao salvar a importacao de saldo Shopee.',
          technicalMessage,
        },
      );
    }

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedTransactions:
        0,

      message:
        `Não foi possível salvar o relatório. Detalhe: ${technicalMessage}`,
    };
  }
}

export function saveShopeeBalanceImport(
  request:
    SaveShopeeBalanceImportRequest,
): SaveShopeeBalanceImportResponse {
  return saveShopeeBalanceImportInDatabase(
    getDatabase(),
    request,
  );
}
