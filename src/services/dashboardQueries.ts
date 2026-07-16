import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  DashboardAlert,
  DashboardAlertStatus,
  MarkDashboardAlertReviewedRequest,
  MarkDashboardAlertReviewedResponse,
  OverviewDailyMovement,
  OverviewDashboardRequest,
  OverviewDashboardResponse,
  OverviewDashboardSummary,
  OverviewMarketplaceBreakdown,
  OverviewOperationalSummary,
  OverviewRankingItem,
} from '../shared/dashboard';

import {
  getDatabase,
} from './database';
import {
  ensureDashboardSchema,
} from './dashboardSchema';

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

interface OrdersSummaryQueryRow {
  gross_revenue:
    number | bigint | string | null;
  order_count:
    number | bigint | string;
  item_count:
    number | bigint | string;
  quantity:
    number | bigint | string | null;
  fees:
    number | bigint | string | null;
  refunds:
    number | bigint | string | null;
}

interface InventorySummaryQueryRow {
  available_stock:
    number | bigint | string | null;
  inventory_capital:
    number | bigint | string | null;
}

interface PurchasingSummaryQueryRow {
  open_purchase_orders:
    number | bigint | string;
  planned_purchase_capital:
    number | bigint | string | null;
}

interface CountQueryRow {
  count:
    number | bigint | string;
}

interface ReviewRow {
  alert_id:
    string;
  status:
    string;
  reviewed_at:
    string | null;
  note:
    string | null;
}

interface RankingQueryRow {
  key:
    string;
  label:
    string;
  sku:
    string | null;
  value:
    number | bigint | string | null;
  auxiliary_value:
    number | bigint | string | null;
}

const DEFAULT_PROJECT_ID =
  1;

function getErrorMessage(
  error:
    unknown,
): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function convertToNumber(
  value:
    unknown,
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
    const parsed =
      Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function convertToNullableNumber(
  value:
    unknown,
): number | null {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const numberValue =
    convertToNumber(value);

  return Number.isFinite(numberValue)
    ? numberValue
    : null;
}

function isIsoDate(
  value:
    unknown,
): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  );
}

function normalizeRequest(
  request:
    OverviewDashboardRequest | undefined,
): Required<
  Pick<
    OverviewDashboardRequest,
    'projectId' | 'marketplace'
  >
> &
Omit<OverviewDashboardRequest, 'projectId' | 'marketplace'> {
  const normalizedProjectId =
    request?.projectId ?? DEFAULT_PROJECT_ID;

  if (
    !Number.isInteger(normalizedProjectId) ||
    normalizedProjectId < 1
  ) {
    throw new Error(
      'O projeto informado e invalido.',
    );
  }

  if (
    request?.periodStart !== undefined &&
    request.periodStart !== null &&
    !isIsoDate(request.periodStart)
  ) {
    throw new Error(
      'A data inicial deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request?.periodEnd !== undefined &&
    request.periodEnd !== null &&
    !isIsoDate(request.periodEnd)
  ) {
    throw new Error(
      'A data final deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request?.periodStart &&
    request.periodEnd &&
    request.periodStart > request.periodEnd
  ) {
    throw new Error(
      'A data inicial nao pode ser posterior a data final.',
    );
  }

  return {
    projectId:
      normalizedProjectId,
    periodStart:
      request?.periodStart ?? null,
    periodEnd:
      request?.periodEnd ?? null,
    marketplace:
      request?.marketplace ?? 'all',
    store:
      request?.store ?? null,
    product:
      request?.product ?? null,
    sku:
      request?.sku ?? null,
    category:
      request?.category ?? null,
    status:
      request?.status ?? null,
    supplierId:
      request?.supplierId ?? null,
  };
}

function getBalancePeriodCondition(
  request:
    ReturnType<typeof normalizeRequest>,
): {
  sql:
    string;
  parameters:
    Array<string | number>;
} {
  const conditions = [
    `import_batches.report_type = 'shopee_balance_transactions'`,
    `import_batches.status = 'completed'`,
    'import_batches.project_id = ?',
  ];
  const parameters:
  Array<string | number> = [
    request.projectId,
  ];

  if (request.periodStart) {
    conditions.push(
      'SUBSTR(shopee_balance_transactions.transaction_date, 1, 10) >= ?',
    );
    parameters.push(
      request.periodStart,
    );
  }

  if (request.periodEnd) {
    conditions.push(
      'SUBSTR(shopee_balance_transactions.transaction_date, 1, 10) <= ?',
    );
    parameters.push(
      request.periodEnd,
    );
  }

  return {
    sql:
      conditions.join('\nAND\n'),
    parameters,
  };
}

function getOrderPeriodCondition(
  request:
    ReturnType<typeof normalizeRequest>,
): {
  sql:
    string;
  parameters:
    Array<string | number>;
} {
  const conditions = [
    'shopee_orders.project_id = ?',
  ];
  const parameters:
  Array<string | number> = [
    request.projectId,
  ];
  const dateExpression =
    `SUBSTR(COALESCE(shopee_orders.completed_at, shopee_orders.paid_at, shopee_orders.created_at), 1, 10)`;

  if (request.periodStart) {
    conditions.push(
      `${dateExpression} >= ?`,
    );
    parameters.push(
      request.periodStart,
    );
  }

  if (request.periodEnd) {
    conditions.push(
      `${dateExpression} <= ?`,
    );
    parameters.push(
      request.periodEnd,
    );
  }

  if (request.status) {
    conditions.push(
      'shopee_orders.status = ?',
    );
    parameters.push(
      request.status,
    );
  }

  if (request.sku) {
    conditions.push(
      `(
        shopee_order_items.sku = ?
        OR shopee_order_items.parent_sku = ?
      )`,
    );
    parameters.push(
      request.sku,
      request.sku,
    );
  }

  if (request.product) {
    conditions.push(
      'shopee_order_items.product_name LIKE ?',
    );
    parameters.push(
      `%${request.product}%`,
    );
  }

  return {
    sql:
      conditions.join('\nAND\n'),
    parameters,
  };
}

function getOverviewSummaryInDatabase(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
): OverviewDashboardSummary {
  const condition =
    getBalancePeriodCondition(request);
  const row =
    database
      .prepare(`
        SELECT
          COUNT(DISTINCT import_batches.id) AS import_count,
          COUNT(shopee_balance_transactions.id) AS transaction_count,
          COALESCE(SUM(
            CASE
              WHEN shopee_balance_transactions.direction = 'inflow'
              THEN ABS(COALESCE(shopee_balance_transactions.amount, 0))
              ELSE 0
            END
          ), 0) AS inflow,
          COALESCE(SUM(
            CASE
              WHEN shopee_balance_transactions.direction = 'outflow'
              THEN ABS(COALESCE(shopee_balance_transactions.amount, 0))
              ELSE 0
            END
          ), 0) AS outflow,
          MIN(shopee_balance_transactions.transaction_date) AS period_start,
          MAX(shopee_balance_transactions.transaction_date) AS period_end,
          (
            SELECT latest_transaction.balance_after
            FROM shopee_balance_transactions AS latest_transaction
            INNER JOIN import_batches AS latest_import_batch
              ON latest_import_batch.id = latest_transaction.import_batch_id
            WHERE latest_import_batch.report_type = 'shopee_balance_transactions'
              AND latest_import_batch.status = 'completed'
              AND latest_import_batch.project_id = ?
              AND latest_transaction.balance_after IS NOT NULL
            ORDER BY
              CASE
                WHEN latest_transaction.transaction_date IS NULL THEN 1
                ELSE 0
              END,
              latest_transaction.transaction_date DESC,
              latest_transaction.id DESC
            LIMIT 1
          ) AS latest_balance
        FROM import_batches
        LEFT JOIN shopee_balance_transactions
          ON shopee_balance_transactions.import_batch_id = import_batches.id
        WHERE ${condition.sql};
      `)
      .get(
        request.projectId,
        ...condition.parameters,
      ) as unknown as OverviewSummaryQueryRow;

  const inflow =
    convertToNumber(row.inflow);
  const outflow =
    convertToNumber(row.outflow);

  return {
    importCount:
      convertToNumber(row.import_count),
    transactionCount:
      convertToNumber(row.transaction_count),
    inflow,
    outflow,
    netMovement:
      inflow - outflow,
    latestBalance:
      convertToNullableNumber(row.latest_balance),
    periodStart:
      request.periodStart ?? row.period_start,
    periodEnd:
      request.periodEnd ?? row.period_end,
  };
}

function getDailyMovementsInDatabase(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
): OverviewDailyMovement[] {
  const condition =
    getBalancePeriodCondition(request);
  const rows =
    database
      .prepare(`
        SELECT
          SUBSTR(shopee_balance_transactions.transaction_date, 1, 10) AS date,
          COUNT(shopee_balance_transactions.id) AS transaction_count,
          COALESCE(SUM(
            CASE
              WHEN shopee_balance_transactions.direction = 'inflow'
              THEN ABS(COALESCE(shopee_balance_transactions.amount, 0))
              ELSE 0
            END
          ), 0) AS inflow,
          COALESCE(SUM(
            CASE
              WHEN shopee_balance_transactions.direction = 'outflow'
              THEN ABS(COALESCE(shopee_balance_transactions.amount, 0))
              ELSE 0
            END
          ), 0) AS outflow,
          (
            SELECT final_transaction.balance_after
            FROM shopee_balance_transactions AS final_transaction
            INNER JOIN import_batches AS final_import_batch
              ON final_import_batch.id = final_transaction.import_batch_id
            WHERE final_import_batch.report_type = 'shopee_balance_transactions'
              AND final_import_batch.status = 'completed'
              AND final_import_batch.project_id = ?
              AND final_transaction.transaction_date IS NOT NULL
              AND SUBSTR(final_transaction.transaction_date, 1, 10) =
                SUBSTR(shopee_balance_transactions.transaction_date, 1, 10)
              AND final_transaction.balance_after IS NOT NULL
            ORDER BY final_transaction.transaction_date DESC, final_transaction.id DESC
            LIMIT 1
          ) AS ending_balance
        FROM shopee_balance_transactions
        INNER JOIN import_batches
          ON import_batches.id = shopee_balance_transactions.import_batch_id
        WHERE ${condition.sql}
          AND shopee_balance_transactions.transaction_date IS NOT NULL
          AND LENGTH(TRIM(shopee_balance_transactions.transaction_date)) > 0
        GROUP BY SUBSTR(shopee_balance_transactions.transaction_date, 1, 10)
        ORDER BY date ASC;
      `)
      .all(
        request.projectId,
        ...condition.parameters,
      ) as unknown as OverviewDailyQueryRow[];

  return rows.map(
    (row) => {
      const inflow =
        convertToNumber(row.inflow);
      const outflow =
        convertToNumber(row.outflow);

      return {
        date:
          row.date,
        transactionCount:
          convertToNumber(row.transaction_count),
        inflow,
        outflow,
        netMovement:
          inflow - outflow,
        endingBalance:
          convertToNullableNumber(row.ending_balance),
      };
    },
  );
}

function getOrdersSummary(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
): OrdersSummaryQueryRow {
  if (request.marketplace === 'tiktok') {
    return {
      gross_revenue:
        0,
      order_count:
        0,
      item_count:
        0,
      quantity:
        0,
      fees:
        0,
      refunds:
        0,
    };
  }

  const condition =
    getOrderPeriodCondition(request);

  return database
    .prepare(`
      SELECT
        COALESCE(SUM(
          CASE
            WHEN shopee_orders.status = 'cancelled' THEN 0
            ELSE COALESCE(shopee_order_items.product_subtotal, 0)
          END
        ), 0) AS gross_revenue,
        COUNT(DISTINCT shopee_orders.order_id) AS order_count,
        COUNT(shopee_order_items.id) AS item_count,
        COALESCE(SUM(
          CASE
            WHEN shopee_orders.status = 'cancelled' THEN 0
            ELSE COALESCE(shopee_order_items.quantity, 0)
          END
        ), 0) AS quantity,
        COALESCE(SUM(
          COALESCE(shopee_orders.transaction_fee, 0) +
          COALESCE(shopee_orders.net_commission_fee, 0) +
          COALESCE(shopee_orders.net_service_fee, 0)
        ), 0) AS fees,
        COALESCE(SUM(
          CASE
            WHEN shopee_orders.status = 'return_refund'
              OR shopee_orders.return_refund_status IS NOT NULL
            THEN COALESCE(shopee_order_items.product_subtotal, 0)
            ELSE 0
          END
        ), 0) AS refunds
      FROM shopee_orders
      INNER JOIN shopee_order_items
        ON shopee_order_items.shopee_order_id = shopee_orders.id
      WHERE ${condition.sql};
    `)
    .get(
      ...condition.parameters,
    ) as unknown as OrdersSummaryQueryRow;
}

function getKnownProductCost(
  database:
    DatabaseSync,
  projectId:
    number,
): number {
  const row =
    database
      .prepare(`
        SELECT COALESCE(SUM(latest_cost.unit_cost), 0) AS count
        FROM (
          SELECT product_costs.sku, product_costs.unit_cost
          FROM product_costs
          INNER JOIN (
            SELECT sku, MAX(effective_from) AS effective_from
            FROM product_costs
            WHERE project_id = ?
              AND status = 'active'
              AND unit_cost IS NOT NULL
            GROUP BY sku
          ) AS latest
            ON latest.sku = product_costs.sku
           AND latest.effective_from = product_costs.effective_from
          WHERE product_costs.project_id = ?
        ) AS latest_cost;
      `)
      .get(
        projectId,
        projectId,
      ) as unknown as CountQueryRow;

  return convertToNumber(row.count);
}

function getInventorySummary(
  database:
    DatabaseSync,
  projectId:
    number,
): InventorySummaryQueryRow {
  return database
    .prepare(`
      SELECT
        COALESCE(SUM(balance.available_quantity), 0) AS available_stock,
        COALESCE(SUM(
          balance.available_quantity *
          COALESCE(products.reference_standard_cost, 0)
        ), 0) AS inventory_capital
      FROM (
        SELECT
          inventory_movements.product_id,
          SUM(inventory_movements.physical_delta) -
          SUM(inventory_movements.reserved_delta) AS available_quantity
        FROM inventory_movements
        WHERE inventory_movements.project_id = ?
        GROUP BY inventory_movements.product_id
      ) AS balance
      INNER JOIN products
        ON products.id = balance.product_id
      WHERE products.project_id = ?;
    `)
    .get(
      projectId,
      projectId,
    ) as unknown as InventorySummaryQueryRow;
}

function getPurchasingSummary(
  database:
    DatabaseSync,
  projectId:
    number,
): PurchasingSummaryQueryRow {
  return database
    .prepare(`
      SELECT
        COUNT(DISTINCT purchase_orders.id) AS open_purchase_orders,
        COALESCE(SUM(
          purchase_order_items.estimated_unit_cost *
          MAX(
            purchase_order_items.quantity -
            purchase_order_items.received_quantity,
            0
          )
        ), 0) AS planned_purchase_capital
      FROM purchase_orders
      LEFT JOIN purchase_order_items
        ON purchase_order_items.purchase_order_id = purchase_orders.id
      WHERE purchase_orders.project_id = ?
        AND purchase_orders.status NOT IN ('received', 'cancelled');
    `)
    .get(
      projectId,
    ) as unknown as PurchasingSummaryQueryRow;
}

function getCount(
  database:
    DatabaseSync,
  sql:
    string,
  parameters:
    Array<string | number>,
): number {
  const row =
    database
      .prepare(sql)
      .get(...parameters) as unknown as CountQueryRow;

  return convertToNumber(row.count);
}

function getRankings(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
): {
  revenueRanking:
    OverviewRankingItem[];
  marginRanking:
    OverviewRankingItem[];
} {
  if (request.marketplace === 'tiktok') {
    return {
      revenueRanking:
        [],
      marginRanking:
        [],
    };
  }

  const condition =
    getOrderPeriodCondition(request);
  const rows =
    database
      .prepare(`
        SELECT
          COALESCE(shopee_order_items.sku, shopee_order_items.parent_sku, shopee_order_items.product_name) AS key,
          shopee_order_items.product_name AS label,
          COALESCE(shopee_order_items.sku, shopee_order_items.parent_sku) AS sku,
          COALESCE(SUM(
            CASE
              WHEN shopee_orders.status = 'cancelled' THEN 0
              ELSE COALESCE(shopee_order_items.product_subtotal, 0)
            END
          ), 0) AS value,
          COALESCE(SUM(shopee_order_items.quantity), 0) AS auxiliary_value
        FROM shopee_order_items
        INNER JOIN shopee_orders
          ON shopee_orders.id = shopee_order_items.shopee_order_id
        WHERE ${condition.sql}
        GROUP BY key, label, sku
        ORDER BY value DESC, label ASC
        LIMIT 10;
      `)
      .all(
        ...condition.parameters,
      ) as unknown as RankingQueryRow[];

  const revenueRanking =
    rows.map(
      (row) => ({
        key:
          row.key,
        label:
          row.label,
        sku:
          row.sku,
        value:
          convertToNumber(row.value),
        auxiliaryValue:
          convertToNullableNumber(row.auxiliary_value),
      }),
    );

  return {
    revenueRanking,
    marginRanking:
      [...revenueRanking].sort(
        (left, right) =>
          right.value - left.value,
      ),
  };
}

function loadAlertReviews(
  database:
    DatabaseSync,
  projectId:
    number,
): Map<string, ReviewRow> {
  const rows =
    database
      .prepare(`
        SELECT alert_id, status, reviewed_at, note
        FROM dashboard_alert_reviews
        WHERE project_id = ?;
      `)
      .all(projectId) as unknown as ReviewRow[];

  return new Map(
    rows.map(
      (row) => [
        row.alert_id,
        row,
      ],
    ),
  );
}

function applyReview(
  alert:
    DashboardAlert,
  review:
    ReviewRow | undefined,
): DashboardAlert {
  if (!review) {
    return alert;
  }

  return {
    ...alert,
    status:
      review.status === 'reviewed'
        ? 'reviewed'
        : 'open',
    reviewedAt:
      review.reviewed_at,
    reviewNote:
      review.note,
  };
}

function buildAlert(
  partial:
    Omit<
      DashboardAlert,
      'date' | 'status' | 'reviewedAt' | 'reviewNote'
    >,
): DashboardAlert {
  return {
    ...partial,
    date:
      new Date().toISOString(),
    status:
      'open',
    reviewedAt:
      null,
    reviewNote:
      null,
  };
}

function buildAlerts(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
  operational:
    OverviewOperationalSummary,
): DashboardAlert[] {
  const alerts:
  DashboardAlert[] = [];

  if (
    operational.margin !== null &&
    operational.margin < 0
  ) {
    alerts.push(
      buildAlert({
        id:
          `margin-negative:${request.projectId}`,
        code:
          'MARGIN_NEGATIVE',
        severity:
          'critical',
        title:
          'Margem negativa',
        explanation:
          'A receita liquida ficou abaixo dos custos e taxas conhecidos.',
        entityType:
          'dashboard',
        entityId:
          String(request.projectId),
        origin:
          'dashboard',
        suggestedAction:
          'Revise precos, taxas e custos cadastrados no periodo filtrado.',
      }),
    );
  }

  if (operational.productsWithoutCost > 0) {
    alerts.push(
      buildAlert({
        id:
          `products-without-cost:${request.projectId}`,
        code:
          'PRODUCT_WITHOUT_COST',
        severity:
          'warning',
        title:
          'Produtos sem custo',
        explanation:
          'Existem produtos ativos sem custo padrao de referencia.',
        entityType:
          'product',
        entityId:
          null,
        origin:
          'products',
        suggestedAction:
          'Cadastre custo de referencia ou custo historico antes de analisar margem.',
      }),
    );
  }

  if (operational.unlinkedProducts > 0) {
    alerts.push(
      buildAlert({
        id:
          `unlinked-skus:${request.projectId}`,
        code:
          'SKU_UNLINKED',
        severity:
          'warning',
        title:
          'SKU nao vinculado',
        explanation:
          'Ha anuncios ou SKUs externos sem produto interno vinculado.',
        entityType:
          'product_mapping',
        entityId:
          null,
        origin:
          'products',
        suggestedAction:
          'Revise os problemas de vinculo no cadastro mestre de produtos.',
      }),
    );
  }

  if (operational.failedImports > 0) {
    alerts.push(
      buildAlert({
        id:
          `failed-imports:${request.projectId}`,
        code:
          'IMPORT_FAILED',
        severity:
          'critical',
        title:
          'Importacoes com erro',
        explanation:
          'Existem lotes de importacao marcados como erro.',
        entityType:
          'import_batch',
        entityId:
          null,
        origin:
          'imports',
        suggestedAction:
          'Abra o Historico de Execucoes e revise as mensagens tecnicas.',
      }),
    );
  }

  if (operational.openPurchaseOrders > 0) {
    const delayedCount =
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM purchase_orders
          WHERE project_id = ?
            AND status NOT IN ('received', 'cancelled')
            AND expected_date IS NOT NULL
            AND expected_date < DATE('now');
        `,
        [
          request.projectId,
        ],
      );

    if (delayedCount > 0) {
      alerts.push(
        buildAlert({
          id:
            `purchase-delayed:${request.projectId}`,
          code:
            'PURCHASE_DELAYED',
          severity:
            'warning',
          title:
            'Compra atrasada',
          explanation:
            'Ha pedidos de compra abertos com previsao anterior a data atual.',
          entityType:
            'purchase_order',
          entityId:
            null,
          origin:
            'purchasing',
          suggestedAction:
            'Atualize a previsao ou registre o recebimento do pedido.',
        }),
      );
    }
  }

  const reviews =
    loadAlertReviews(
      database,
      request.projectId,
    );

  return alerts.map(
    (alert) =>
      applyReview(
        alert,
        reviews.get(alert.id),
      ),
  );
}

function getOperationalSummary(
  database:
    DatabaseSync,
  request:
    ReturnType<typeof normalizeRequest>,
): OverviewOperationalSummary {
  const orders =
    getOrdersSummary(
      database,
      request,
    );
  const grossRevenue =
    convertToNumber(orders.gross_revenue);
  const fees =
    convertToNumber(orders.fees);
  const refunds =
    convertToNumber(orders.refunds);
  const orderCount =
    convertToNumber(orders.order_count);
  const knownProductCost =
    getKnownProductCost(
      database,
      request.projectId,
    );
  const inventory =
    getInventorySummary(
      database,
      request.projectId,
    );
  const purchasing =
    getPurchasingSummary(
      database,
      request.projectId,
    );
  const netRevenue =
    grossRevenue - fees - refunds;
  const grossProfit =
    grossRevenue === 0 && knownProductCost === 0
      ? null
      : netRevenue - knownProductCost;

  return {
    grossRevenue,
    netRevenue,
    orderCount,
    itemCount:
      convertToNumber(orders.item_count),
    averageTicket:
      orderCount === 0
        ? null
        : grossRevenue / orderCount,
    fees,
    discounts:
      0,
    refunds,
    knownProductCost,
    grossProfit,
    margin:
      grossProfit === null ||
      grossRevenue === 0
        ? null
        : grossProfit / grossRevenue,
    availableStock:
      convertToNumber(inventory.available_stock),
    inventoryCapital:
      convertToNumber(inventory.inventory_capital),
    productsAtRuptureRisk:
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM products
          LEFT JOIN (
            SELECT product_id, SUM(physical_delta) - SUM(reserved_delta) AS available
            FROM inventory_movements
            WHERE project_id = ?
            GROUP BY product_id
          ) AS balance
            ON balance.product_id = products.id
          WHERE products.project_id = ?
            AND products.status = 'active'
            AND COALESCE(balance.available, 0) <= products.minimum_stock;
        `,
        [
          request.projectId,
          request.projectId,
        ],
      ),
    stalledProducts:
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM products
          WHERE project_id = ?
            AND status = 'active'
            AND internal_sku NOT IN (
              SELECT DISTINCT COALESCE(sku, parent_sku)
              FROM shopee_order_items
              INNER JOIN shopee_orders
                ON shopee_orders.id = shopee_order_items.shopee_order_id
              WHERE shopee_orders.project_id = ?
                AND COALESCE(sku, parent_sku) IS NOT NULL
            );
        `,
        [
          request.projectId,
          request.projectId,
        ],
      ),
    openPurchaseOrders:
      convertToNumber(purchasing.open_purchase_orders),
    plannedPurchaseCapital:
      convertToNumber(purchasing.planned_purchase_capital),
    failedImports:
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM import_batches
          WHERE project_id = ?
            AND status IN ('error', 'failed');
        `,
        [
          request.projectId,
        ],
      ),
    unlinkedProducts:
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM product_external_mappings
          WHERE project_id = ?
            AND status IN ('unlinked', 'conflict')
            AND product_id IS NULL;
        `,
        [
          request.projectId,
        ],
      ),
    productsWithoutCost:
      getCount(
        database,
        `
          SELECT COUNT(*) AS count
          FROM products
          WHERE project_id = ?
            AND status = 'active'
            AND reference_standard_cost IS NULL;
        `,
        [
          request.projectId,
        ],
      ),
  };
}

function getMarketplaceBreakdown(
  operational:
    OverviewOperationalSummary,
  marketplace:
    ReturnType<typeof normalizeRequest>['marketplace'],
): OverviewMarketplaceBreakdown[] {
  const breakdown:
  OverviewMarketplaceBreakdown[] = [];

  if (
    marketplace === 'all' ||
    marketplace === 'shopee'
  ) {
    breakdown.push({
      marketplace:
        'shopee',
      grossRevenue:
        operational.grossRevenue,
      orderCount:
        operational.orderCount,
      itemCount:
        operational.itemCount,
    });
  }

  if (
    marketplace === 'all' ||
    marketplace === 'tiktok'
  ) {
    breakdown.push({
      marketplace:
        'tiktok',
      grossRevenue:
        0,
      orderCount:
        0,
      itemCount:
        0,
    });
  }

  breakdown.push({
    marketplace:
      'consolidated',
    grossRevenue:
      operational.grossRevenue,
    orderCount:
      operational.orderCount,
    itemCount:
      operational.itemCount,
  });

  return breakdown;
}

export function getOverviewDashboardInDatabase(
  database:
    DatabaseSync,
  request?:
    OverviewDashboardRequest,
): OverviewDashboardResponse {
  try {
    ensureDashboardSchema(database);
    const normalizedRequest =
      normalizeRequest(request);
    const operational =
      getOperationalSummary(
        database,
        normalizedRequest,
      );
    const rankings =
      getRankings(
        database,
        normalizedRequest,
      );

    return {
      report: {
        summary:
          getOverviewSummaryInDatabase(
            database,
            normalizedRequest,
          ),
        operational,
        dailyMovements:
          getDailyMovementsInDatabase(
            database,
            normalizedRequest,
          ),
        marketplaceBreakdown:
          getMarketplaceBreakdown(
            operational,
            normalizedRequest.marketplace,
          ),
        revenueRanking:
          rankings.revenueRanking,
        marginRanking:
          rankings.marginRanking,
        alerts:
          buildAlerts(
            database,
            normalizedRequest,
            operational,
          ),
      },
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(error);

    console.error(
      'Erro ao consultar os dados do dashboard:',
      error,
    );

    return {
      report:
        null,
      error:
        `Nao foi possivel consultar o dashboard. Detalhe: ${technicalMessage}`,
    };
  }
}

export function markDashboardAlertReviewedInDatabase(
  database:
    DatabaseSync,
  request:
    MarkDashboardAlertReviewedRequest,
): MarkDashboardAlertReviewedResponse {
  try {
    ensureDashboardSchema(database);
    const normalizedRequest =
      normalizeRequest({
        projectId:
          request.projectId,
      });

    if (!request.alertId.trim()) {
      throw new Error(
        'O alerta informado e invalido.',
      );
    }

    const previous =
      database
        .prepare(`
          SELECT status
          FROM dashboard_alert_reviews
          WHERE project_id = ?
            AND alert_id = ?
          LIMIT 1;
        `)
        .get(
          normalizedRequest.projectId,
          request.alertId,
        ) as
        | {
            status: DashboardAlertStatus;
          }
        | undefined;
    const now =
      new Date().toISOString();
    const nextStatus:
    DashboardAlertStatus =
      request.reviewed
        ? 'reviewed'
        : 'open';

    database.exec('BEGIN;');

    try {
      database
        .prepare(`
          INSERT INTO dashboard_alert_reviews (
            project_id,
            alert_id,
            status,
            note,
            reviewed_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (project_id, alert_id)
          DO UPDATE SET
            status = excluded.status,
            note = excluded.note,
            reviewed_at = excluded.reviewed_at,
            updated_at = excluded.updated_at;
        `)
        .run(
          normalizedRequest.projectId,
          request.alertId,
          nextStatus,
          request.note?.trim() || null,
          request.reviewed ? now : null,
          now,
        );

      database
        .prepare(`
          INSERT INTO dashboard_alert_review_history (
            project_id,
            alert_id,
            from_status,
            to_status,
            note,
            created_at
          )
          VALUES (?, ?, ?, ?, ?, ?);
        `)
        .run(
          normalizedRequest.projectId,
          request.alertId,
          previous?.status ?? null,
          nextStatus,
          request.note?.trim() || null,
          now,
        );

      database.exec('COMMIT;');
    } catch (error) {
      database.exec('ROLLBACK;');
      throw error;
    }

    const refreshed =
      getOverviewDashboardInDatabase(
        database,
        {
          projectId:
            normalizedRequest.projectId,
        },
      ).report?.alerts.find(
        (alert) =>
          alert.id === request.alertId,
      );

    return {
      success:
        true,
      alert:
        refreshed,
    };
  } catch (error) {
    return {
      success:
        false,
      error:
        `Nao foi possivel revisar o alerta. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getOverviewDashboard(
  request?:
    OverviewDashboardRequest,
): OverviewDashboardResponse {
  return getOverviewDashboardInDatabase(
    getDatabase(),
    request,
  );
}

export function markDashboardAlertReviewed(
  request:
    MarkDashboardAlertReviewedRequest,
): MarkDashboardAlertReviewedResponse {
  return markDashboardAlertReviewedInDatabase(
    getDatabase(),
    request,
  );
}
