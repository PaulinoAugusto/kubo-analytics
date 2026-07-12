import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
} from '../shared/databaseImports';

import {
  getDatabase,
} from './database';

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
          AND import_batches.file_name = ?
          AND import_batches.original_file_path = ?
          AND import_batches.file_size = ?
          AND import_batches.report_type = ?
          AND import_sheets.sheet_name = ?
          AND import_sheets.row_count = ?
        LIMIT 1;
      `)
      .get(
        projectId,
        request.file.name,
        request.file.path,
        request.file.size,
        request.sheet.identification
          .reportType,
        request.sheet.name,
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

export function saveShopeeBalanceImport(
  request:
    SaveShopeeBalanceImportRequest,
): SaveShopeeBalanceImportResponse {
  const validationError =
    validateSaveRequest(
      request,
    );

  if (validationError) {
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

  const database =
    getDatabase();

  const projectId =
    resolveProjectId(
      database,
      request.projectId,
    );

  if (projectId === null) {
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
      );

    if (
      duplicateImportId !== null
    ) {
      database.exec(
        'ROLLBACK;',
      );

      transactionStarted = false;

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
            imported_at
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