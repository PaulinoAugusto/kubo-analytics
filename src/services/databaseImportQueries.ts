import type {
  GetSavedShopeeBalanceImportsResponse,
  SavedShopeeBalanceImportSummary,
} from '../shared/databaseImports';

import type {
  ImportReportType,
  MarketplaceId,
} from '../shared/imports';

import {
  getDatabase,
} from './database';

interface SavedImportQueryRow {
  import_batch_id:
    number | bigint;

  project_id:
    number | bigint;

  project_name:
    string;

  file_name:
    string;

  original_file_path:
    string;

  file_extension:
    string;

  file_size:
    number | bigint | string;

  marketplace:
    string;

  report_type:
    string;

  status:
    string;

  imported_at:
    string;

  sheet_name:
    string;

  row_count:
    number | bigint | string;

  column_count:
    number | bigint | string;

  identification_confidence:
    number | bigint | string;

  transaction_count:
    number | bigint | string;

  inflow:
    number | bigint | string;

  outflow:
    number | bigint | string;

  ending_balance:
    number | bigint | string | null;
}

function getErrorMessage(
  error: unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function convertToNumber(
  value: unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsedValue =
      Number(value);

    if (
      Number.isFinite(
        parsedValue,
      )
    ) {
      return parsedValue;
    }
  }

  return 0;
}

function convertToNullableNumber(
  value: unknown,
): number | null {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsedValue =
      Number(value);

    if (
      Number.isFinite(
        parsedValue,
      )
    ) {
      return parsedValue;
    }
  }

  return null;
}

function parseMarketplace(
  value: string,
): MarketplaceId {
  switch (value) {
    case 'shopee':
    case 'tiktok_shop':
    case 'mercado_livre':
      return value;

    default:
      return 'unknown';
  }
}

function parseReportType(
  value: string,
): ImportReportType {
  if (
    value ===
    'shopee_balance_transactions'
  ) {
    return value;
  }

  return 'unknown';
}

function convertSavedImportRow(
  row: SavedImportQueryRow,
): SavedShopeeBalanceImportSummary {
  const inflow =
    convertToNumber(
      row.inflow,
    );

  const outflow =
    convertToNumber(
      row.outflow,
    );

  return {
    importBatchId:
      convertToNumber(
        row.import_batch_id,
      ),

    projectId:
      convertToNumber(
        row.project_id,
      ),

    projectName:
      row.project_name,

    fileName:
      row.file_name,

    originalFilePath:
      row.original_file_path,

    fileExtension:
      row.file_extension,

    fileSize:
      convertToNumber(
        row.file_size,
      ),

    marketplace:
      parseMarketplace(
        row.marketplace,
      ),

    reportType:
      parseReportType(
        row.report_type,
      ),

    status:
      row.status,

    importedAt:
      row.imported_at,

    sheetName:
      row.sheet_name,

    rowCount:
      convertToNumber(
        row.row_count,
      ),

    columnCount:
      convertToNumber(
        row.column_count,
      ),

    identificationConfidence:
      convertToNumber(
        row.identification_confidence,
      ),

    transactionCount:
      convertToNumber(
        row.transaction_count,
      ),

    inflow,

    outflow,

    netMovement:
      inflow - outflow,

    endingBalance:
      convertToNullableNumber(
        row.ending_balance,
      ),
  };
}

export function getSavedShopeeBalanceImports():
GetSavedShopeeBalanceImportsResponse {
  try {
    const database =
      getDatabase();

    const rows =
      database
        .prepare(`
          SELECT
            import_batches.id
              AS import_batch_id,

            import_batches.project_id
              AS project_id,

            projects.name
              AS project_name,

            import_batches.file_name
              AS file_name,

            import_batches.original_file_path
              AS original_file_path,

            import_batches.file_extension
              AS file_extension,

            import_batches.file_size
              AS file_size,

            import_batches.marketplace
              AS marketplace,

            import_batches.report_type
              AS report_type,

            import_batches.status
              AS status,

            import_batches.imported_at
              AS imported_at,

            import_sheets.sheet_name
              AS sheet_name,

            import_sheets.row_count
              AS row_count,

            import_sheets.column_count
              AS column_count,

            import_sheets.identification_confidence
              AS identification_confidence,

            COUNT(
              shopee_balance_transactions.id
            )
              AS transaction_count,

            COALESCE(
              SUM(
                CASE
                  WHEN
                    shopee_balance_transactions.direction =
                    'inflow'
                  THEN
                    ABS(
                      COALESCE(
                        shopee_balance_transactions.amount,
                        0
                      )
                    )
                  ELSE 0
                END
              ),
              0
            )
              AS inflow,

            COALESCE(
              SUM(
                CASE
                  WHEN
                    shopee_balance_transactions.direction =
                    'outflow'
                  THEN
                    ABS(
                      COALESCE(
                        shopee_balance_transactions.amount,
                        0
                      )
                    )
                  ELSE 0
                END
              ),
              0
            )
              AS outflow,

            (
              SELECT
                latest_transaction.balance_after

              FROM
                shopee_balance_transactions
                AS latest_transaction

              WHERE
                latest_transaction.import_batch_id =
                import_batches.id

                AND
                latest_transaction.balance_after
                IS NOT NULL

              ORDER BY
                CASE
                  WHEN
                    latest_transaction.transaction_date
                    IS NULL
                  THEN 1
                  ELSE 0
                END,

                latest_transaction.transaction_date
                DESC,

                latest_transaction.source_row_number
                ASC,

                latest_transaction.id
                ASC

              LIMIT 1
            )
              AS ending_balance

          FROM
            import_batches

          INNER JOIN
            projects
          ON
            projects.id =
            import_batches.project_id

          INNER JOIN
            import_sheets
          ON
            import_sheets.import_batch_id =
            import_batches.id

          LEFT JOIN
            shopee_balance_transactions
          ON
            shopee_balance_transactions.import_batch_id =
            import_batches.id

          WHERE
            import_batches.report_type =
            'shopee_balance_transactions'

          GROUP BY
            import_batches.id,
            import_sheets.id

          ORDER BY
            import_batches.imported_at
            DESC,

            import_batches.id
            DESC;
        `)
        .all() as unknown as
        SavedImportQueryRow[];

    return {
      imports:
        rows.map(
          convertSavedImportRow,
        ),
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao consultar as importações salvas:',
      error,
    );

    return {
      imports:
        [],

      error:
        `Não foi possível consultar as importações salvas. Detalhe: ${technicalMessage}`,
    };
  }
}
