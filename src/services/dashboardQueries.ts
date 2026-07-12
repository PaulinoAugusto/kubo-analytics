import type {
  OverviewDailyMovement,
  OverviewDashboardResponse,
  OverviewDashboardSummary,
} from '../shared/dashboard';

import {
  getDatabase,
} from './database';

interface OverviewSummaryQueryRow {
  import_count:
    number | bigint | string;

  transaction_count:
    number | bigint | string;

  inflow:
    number | bigint | string;

  outflow:
    number | bigint | string;

  latest_balance:
    number | bigint | string | null;

  period_start:
    string | null;

  period_end:
    string | null;
}

interface OverviewDailyQueryRow {
  date:
    string;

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

function getOverviewSummary():
OverviewDashboardSummary {
  const database =
    getDatabase();

  const row =
    database
      .prepare(`
        SELECT
          COUNT(
            DISTINCT import_batches.id
          )
            AS import_count,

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

          MIN(
            shopee_balance_transactions.transaction_date
          )
            AS period_start,

          MAX(
            shopee_balance_transactions.transaction_date
          )
            AS period_end,

          (
            SELECT
              latest_transaction.balance_after

            FROM
              shopee_balance_transactions
              AS latest_transaction

            INNER JOIN
              import_batches
              AS latest_import_batch
            ON
              latest_import_batch.id =
              latest_transaction.import_batch_id

            WHERE
              latest_import_batch.report_type =
              'shopee_balance_transactions'

              AND
              latest_import_batch.status =
              'completed'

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

              latest_transaction.id
              DESC

            LIMIT 1
          )
            AS latest_balance

        FROM
          import_batches

        LEFT JOIN
          shopee_balance_transactions
        ON
          shopee_balance_transactions.import_batch_id =
          import_batches.id

        WHERE
          import_batches.report_type =
          'shopee_balance_transactions'

          AND
          import_batches.status =
          'completed';
      `)
      .get() as unknown as
      OverviewSummaryQueryRow;

  const inflow =
    convertToNumber(
      row.inflow,
    );

  const outflow =
    convertToNumber(
      row.outflow,
    );

  return {
    importCount:
      convertToNumber(
        row.import_count,
      ),

    transactionCount:
      convertToNumber(
        row.transaction_count,
      ),

    inflow,

    outflow,

    netMovement:
      inflow - outflow,

    latestBalance:
      convertToNullableNumber(
        row.latest_balance,
      ),

    periodStart:
      row.period_start,

    periodEnd:
      row.period_end,
  };
}

function getDailyMovements():
OverviewDailyMovement[] {
  const database =
    getDatabase();

  const rows =
    database
      .prepare(`
        SELECT
          SUBSTR(
            shopee_balance_transactions.transaction_date,
            1,
            10
          )
            AS date,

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
              final_transaction.balance_after

            FROM
              shopee_balance_transactions
              AS final_transaction

            INNER JOIN
              import_batches
              AS final_import_batch
            ON
              final_import_batch.id =
              final_transaction.import_batch_id

            WHERE
              final_import_batch.report_type =
              'shopee_balance_transactions'

              AND
              final_import_batch.status =
              'completed'

              AND
              final_transaction.transaction_date
              IS NOT NULL

              AND
              SUBSTR(
                final_transaction.transaction_date,
                1,
                10
              ) =
              SUBSTR(
                shopee_balance_transactions.transaction_date,
                1,
                10
              )

              AND
              final_transaction.balance_after
              IS NOT NULL

            ORDER BY
              final_transaction.transaction_date
              DESC,

              final_transaction.id
              DESC

            LIMIT 1
          )
            AS ending_balance

        FROM
          shopee_balance_transactions

        INNER JOIN
          import_batches
        ON
          import_batches.id =
          shopee_balance_transactions.import_batch_id

        WHERE
          import_batches.report_type =
          'shopee_balance_transactions'

          AND
          import_batches.status =
          'completed'

          AND
          shopee_balance_transactions.transaction_date
          IS NOT NULL

          AND
          LENGTH(
            TRIM(
              shopee_balance_transactions.transaction_date
            )
          ) > 0

        GROUP BY
          SUBSTR(
            shopee_balance_transactions.transaction_date,
            1,
            10
          )

        ORDER BY
          date ASC;
      `)
      .all() as unknown as
      OverviewDailyQueryRow[];

  return rows.map(
    (row) => {
      const inflow =
        convertToNumber(
          row.inflow,
        );

      const outflow =
        convertToNumber(
          row.outflow,
        );

      return {
        date:
          row.date,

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
    },
  );
}

export function getOverviewDashboard():
OverviewDashboardResponse {
  try {
    return {
      report: {
        summary:
          getOverviewSummary(),

        dailyMovements:
          getDailyMovements(),
      },
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao consultar os dados do dashboard:',
      error,
    );

    return {
      report:
        null,

      error:
        `Não foi possível consultar o dashboard. Detalhe: ${technicalMessage}`,
    };
  }
}