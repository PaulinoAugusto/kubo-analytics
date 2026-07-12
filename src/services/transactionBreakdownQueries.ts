import type {
  ShopeeTransactionBreakdownReport,
  ShopeeTransactionBreakdownResponse,
  ShopeeTransactionCategoryId,
  ShopeeTransactionCategorySummary,
} from '../shared/transactionBreakdown';

import {
  getDatabase,
} from './database';

interface BreakdownSummaryQueryRow {
  transaction_count:
    number | bigint | string;

  order_income:
    number | bigint | string;

  order_reversals:
    number | bigint | string;

  withdrawals:
    number | bigint | string;

  ads_payments:
    number | bigint | string;

  adjustments_inflow:
    number | bigint | string;

  adjustments_outflow:
    number | bigint | string;

  other_inflow:
    number | bigint | string;

  other_outflow:
    number | bigint | string;

  total_inflow:
    number | bigint | string;

  total_outflow:
    number | bigint | string;
}

interface BreakdownCategoryQueryRow {
  category_id:
    string;

  transaction_count:
    number | bigint | string;

  inflow:
    number | bigint | string;

  outflow:
    number | bigint | string;
}

interface CategoryDefinition {
  id:
    ShopeeTransactionCategoryId;

  label:
    string;
}

const CATEGORY_DEFINITIONS:
CategoryDefinition[] = [
  {
    id: 'order_income',
    label: 'Renda de pedidos',
  },
  {
    id: 'withdrawal',
    label: 'Saques',
  },
  {
    id: 'ads_payment',
    label: 'Pagamento de anúncios',
  },
  {
    id: 'adjustment',
    label: 'Ajustes',
  },
  {
    id: 'other',
    label: 'Outras movimentações',
  },
];

const CLASSIFIED_TRANSACTIONS_QUERY = `
  WITH classified_transactions AS (
    SELECT
      shopee_balance_transactions.id,

      shopee_balance_transactions.direction,

      ABS(
        COALESCE(
          shopee_balance_transactions.amount,
          0
        )
      )
        AS absolute_amount,

      CASE
        WHEN
          LOWER(
            TRIM(
              COALESCE(
                shopee_balance_transactions.transaction_type,
                ''
              )
            )
          ) =
          'renda do pedido'
        THEN
          'order_income'

        WHEN
          LOWER(
            TRIM(
              COALESCE(
                shopee_balance_transactions.transaction_type,
                ''
              )
            )
          ) =
          'saques'

          OR

          LOWER(
            TRIM(
              COALESCE(
                shopee_balance_transactions.description,
                ''
              )
            )
          ) =
          'saque'
        THEN
          'withdrawal'

        WHEN
          LOWER(
            TRIM(
              COALESCE(
                shopee_balance_transactions.transaction_type,
                ''
              )
            )
          ) =
          'saldo da carteira - pagamento'

          OR

          LOWER(
            COALESCE(
              shopee_balance_transactions.description,
              ''
            )
          )
          LIKE '%ads%'
        THEN
          'ads_payment'

        WHEN
          LOWER(
            TRIM(
              COALESCE(
                shopee_balance_transactions.transaction_type,
                ''
              )
            )
          ) =
          'ajuste'
        THEN
          'adjustment'

        ELSE
          'other'
      END
        AS category_id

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
  )
`;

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

function isTransactionCategoryId(
  value: string,
): value is ShopeeTransactionCategoryId {
  return CATEGORY_DEFINITIONS.some(
    (definition) =>
      definition.id === value,
  );
}

function getSummaryRow():
BreakdownSummaryQueryRow {
  const database =
    getDatabase();

  return database
    .prepare(`
      ${CLASSIFIED_TRANSACTIONS_QUERY}

      SELECT
        COUNT(*)
          AS transaction_count,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'order_income'

                AND

                direction =
                'inflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS order_income,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'order_income'

                AND

                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS order_reversals,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'withdrawal'

                AND

                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS withdrawals,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'ads_payment'

                AND

                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS ads_payments,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'adjustment'

                AND

                direction =
                'inflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS adjustments_inflow,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'adjustment'

                AND

                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS adjustments_outflow,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'other'

                AND

                direction =
                'inflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS other_inflow,

        COALESCE(
          SUM(
            CASE
              WHEN
                category_id =
                'other'

                AND

                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS other_outflow,

        COALESCE(
          SUM(
            CASE
              WHEN
                direction =
                'inflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS total_inflow,

        COALESCE(
          SUM(
            CASE
              WHEN
                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS total_outflow

      FROM
        classified_transactions;
    `)
    .get() as unknown as
    BreakdownSummaryQueryRow;
}

function getCategoryRows():
BreakdownCategoryQueryRow[] {
  const database =
    getDatabase();

  return database
    .prepare(`
      ${CLASSIFIED_TRANSACTIONS_QUERY}

      SELECT
        category_id,

        COUNT(*)
          AS transaction_count,

        COALESCE(
          SUM(
            CASE
              WHEN
                direction =
                'inflow'
              THEN
                absolute_amount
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
                direction =
                'outflow'
              THEN
                absolute_amount
              ELSE 0
            END
          ),
          0
        )
          AS outflow

      FROM
        classified_transactions

      GROUP BY
        category_id;
    `)
    .all() as unknown as
    BreakdownCategoryQueryRow[];
}

function createCategories(
  rows:
    BreakdownCategoryQueryRow[],
): ShopeeTransactionCategorySummary[] {
  const rowsByCategory =
    new Map<
      ShopeeTransactionCategoryId,
      BreakdownCategoryQueryRow
    >();

  rows.forEach(
    (row) => {
      if (
        isTransactionCategoryId(
          row.category_id,
        )
      ) {
        rowsByCategory.set(
          row.category_id,
          row,
        );
      }
    },
  );

  return CATEGORY_DEFINITIONS.map(
    (definition) => {
      const row =
        rowsByCategory.get(
          definition.id,
        );

      const inflow =
        convertToNumber(
          row?.inflow,
        );

      const outflow =
        convertToNumber(
          row?.outflow,
        );

      return {
        id:
          definition.id,

        label:
          definition.label,

        transactionCount:
          convertToNumber(
            row?.transaction_count,
          ),

        inflow,

        outflow,

        netMovement:
          inflow - outflow,
      };
    },
  );
}

function createBreakdownReport():
ShopeeTransactionBreakdownReport {
  const summaryRow =
    getSummaryRow();

  const orderIncome =
    convertToNumber(
      summaryRow.order_income,
    );

  const orderReversals =
    convertToNumber(
      summaryRow.order_reversals,
    );

  const withdrawals =
    convertToNumber(
      summaryRow.withdrawals,
    );

  const adsPayments =
    convertToNumber(
      summaryRow.ads_payments,
    );

  const adjustmentsInflow =
    convertToNumber(
      summaryRow.adjustments_inflow,
    );

  const adjustmentsOutflow =
    convertToNumber(
      summaryRow.adjustments_outflow,
    );

  const otherInflow =
    convertToNumber(
      summaryRow.other_inflow,
    );

  const otherOutflow =
    convertToNumber(
      summaryRow.other_outflow,
    );

  const totalInflow =
    convertToNumber(
      summaryRow.total_inflow,
    );

  const totalOutflow =
    convertToNumber(
      summaryRow.total_outflow,
    );

  const netOrderIncome =
    orderIncome -
    orderReversals;

  const netAdjustments =
    adjustmentsInflow -
    adjustmentsOutflow;

  const operationalMovementBeforeWithdrawals =
    netOrderIncome -
    adsPayments +
    netAdjustments +
    otherInflow -
    otherOutflow;

  return {
    summary: {
      transactionCount:
        convertToNumber(
          summaryRow.transaction_count,
        ),

      orderIncome,

      orderReversals,

      netOrderIncome,

      withdrawals,

      adsPayments,

      adjustmentsInflow,

      adjustmentsOutflow,

      netAdjustments,

      otherInflow,

      otherOutflow,

      operationalMovementBeforeWithdrawals,

      walletNetMovement:
        totalInflow -
        totalOutflow,
    },

    categories:
      createCategories(
        getCategoryRows(),
      ),
  };
}

export function getShopeeTransactionBreakdown():
ShopeeTransactionBreakdownResponse {
  try {
    return {
      report:
        createBreakdownReport(),
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao classificar as transações da Shopee:',
      error,
    );

    return {
      report:
        null,

      error:
        `Não foi possível classificar as transações. Detalhe: ${technicalMessage}`,
    };
  }
}