import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  ProductCost,
} from '../shared/costs';

import type {
  ProfitabilityCostIssue,
  ProfitabilityPeriodRequest,
  ProfitabilityRankingItem,
  ProfitabilityReport,
  ProfitabilityResponse,
} from '../shared/profitability';

import type {
  ShopeeOrderLine,
  ShopeeOrderStatus,
} from '../shared/imports';

import {
  getDatabase,
} from './database';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';

import {
  calculateProfitability,
  fromCents,
  type ProfitabilityItem,
} from './profitabilityCalculator';

interface OrderItemQueryRow {
  order_id:
    string;
  source_row_number:
    number | bigint | string;
  status:
    string;
  status_label:
    string;
  return_refund_status:
    string | null;
  created_at:
    string | null;
  paid_at:
    string | null;
  completed_at:
    string | null;
  parent_sku:
    string | null;
  sku:
    string | null;
  product_name:
    string;
  variation_name:
    string | null;
  original_price:
    number | bigint | string | null;
  agreed_price:
    number | bigint | string | null;
  quantity:
    number | bigint | string;
  returned_quantity:
    number | bigint | string;
  product_subtotal:
    number | bigint | string | null;
  order_total:
    number | bigint | string | null;
  global_total:
    number | bigint | string | null;
  transaction_fee:
    number | bigint | string | null;
  net_commission_fee:
    number | bigint | string | null;
  net_service_fee:
    number | bigint | string | null;
  estimated_shipping_fee:
    number | bigint | string | null;
  item_raw_json:
    string;
}

interface ProductCostQueryRow {
  id:
    number | bigint | string;
  project_id:
    number | bigint | string;
  sku:
    string;
  product_name:
    string;
  unit_cost:
    number | bigint | string;
  status:
    string;
  effective_from:
    string;
  effective_to:
    string | null;
  created_at:
    string;
  updated_at:
    string;
}

interface ProjectQueryRow {
  id:
    number | bigint | string;
}

interface PeriodQueryRow {
  period_start:
    string | null;
  period_end:
    string | null;
}

function getErrorMessage(
  error:
    unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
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
  value:
    unknown,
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
      Number.isFinite(parsedValue)
    ) {
      return parsedValue;
    }
  }

  return null;
}

function isIsoDate(
  value:
    unknown,
): value is string {
  if (
    typeof value !== 'string'
  ) {
    return false;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(
    value,
  );
}

function validateRequest(
  request:
    ProfitabilityPeriodRequest,
): void {
  if (
    !request ||
    typeof request.projectId !==
      'number' ||
    !Number.isInteger(
      request.projectId,
    ) ||
    request.projectId <= 0
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }

  if (
    request.periodStart !==
      undefined &&
    request.periodStart !== null &&
    !isIsoDate(
      request.periodStart,
    )
  ) {
    throw new Error(
      'A data inicial deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request.periodEnd !==
      undefined &&
    request.periodEnd !== null &&
    !isIsoDate(
      request.periodEnd,
    )
  ) {
    throw new Error(
      'A data final deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request.periodStart &&
    request.periodEnd &&
    request.periodStart >
      request.periodEnd
  ) {
    throw new Error(
      'A data inicial não pode ser posterior à data final.',
    );
  }
}

function ensureProjectExists(
  database:
    DatabaseSync,

  projectId:
    number,
): void {
  const project =
    database
      .prepare(`
        SELECT
          id
        FROM projects
        WHERE id = ?
        LIMIT 1;
      `)
      .get(
        projectId,
      ) as
      | ProjectQueryRow
      | undefined;

  if (!project) {
    throw new Error(
      `O projeto ${projectId} não foi encontrado.`,
    );
  }
}

function createPeriodCondition(
  request:
    ProfitabilityPeriodRequest,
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

  const saleDateExpression =
    `SUBSTR(COALESCE(shopee_orders.completed_at, shopee_orders.paid_at, shopee_orders.created_at), 1, 10)`;

  if (request.periodStart) {
    conditions.push(
      `${saleDateExpression} >= ?`,
    );
    parameters.push(
      request.periodStart,
    );
  }

  if (request.periodEnd) {
    conditions.push(
      `${saleDateExpression} <= ?`,
    );
    parameters.push(
      request.periodEnd,
    );
  }

  return {
    sql:
      conditions.join(
        '\nAND\n',
      ),
    parameters,
  };
}

function parseStatus(
  value:
    string,
): ShopeeOrderStatus {
  switch (value) {
    case 'completed':
    case 'cancelled':
    case 'shipping':
    case 'pending':
    case 'return_refund':
      return value;
    default:
      return 'unknown';
  }
}

function convertRowToLine(
  row:
    OrderItemQueryRow,
): ShopeeOrderLine {
  return {
    sourceRowNumber:
      convertToNumber(
        row.source_row_number,
      ),
    orderId:
      row.order_id,
    status:
      parseStatus(
        row.status,
      ),
    statusLabel:
      row.status_label,
    returnRefundStatus:
      row.return_refund_status,
    createdAt:
      row.created_at,
    paidAt:
      row.paid_at,
    completedAt:
      row.completed_at,
    parentSku:
      row.parent_sku,
    sku:
      row.sku,
    productName:
      row.product_name,
    variationName:
      row.variation_name,
    originalPrice:
      convertToNullableNumber(
        row.original_price,
      ),
    agreedPrice:
      convertToNullableNumber(
        row.agreed_price,
      ),
    quantity:
      convertToNumber(
        row.quantity,
      ),
    returnedQuantity:
      convertToNumber(
        row.returned_quantity,
      ),
    productSubtotal:
      convertToNullableNumber(
        row.product_subtotal,
      ),
    transactionFee:
      convertToNullableNumber(
        row.transaction_fee,
      ),
    grossCommissionFee:
      null,
    netCommissionFee:
      convertToNullableNumber(
        row.net_commission_fee,
      ),
    grossServiceFee:
      null,
    netServiceFee:
      convertToNullableNumber(
        row.net_service_fee,
      ),
    orderTotal:
      convertToNullableNumber(
        row.order_total,
      ),
    globalTotal:
      convertToNullableNumber(
        row.global_total,
      ),
    estimatedShippingFee:
      convertToNullableNumber(
        row.estimated_shipping_fee,
      ),
    raw:
      JSON.parse(
        row.item_raw_json || '{}',
      ) as Record<string, string>,
  };
}

function convertCostRow(
  row:
    ProductCostQueryRow,
): ProductCost {
  return {
    id:
      convertToNumber(
        row.id,
      ),
    projectId:
      convertToNumber(
        row.project_id,
      ),
    sku:
      row.sku,
    productName:
      row.product_name,
    unitCost:
      convertToNumber(
        row.unit_cost,
      ),
    status:
      row.status === 'inactive'
        ? 'inactive'
        : 'active',
    effectiveFrom:
      row.effective_from,
    effectiveTo:
      row.effective_to,
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function getOrderLines(
  database:
    DatabaseSync,

  request:
    ProfitabilityPeriodRequest,
): ShopeeOrderLine[] {
  const periodCondition =
    createPeriodCondition(
      request,
    );

  const rows =
    database
      .prepare(`
        SELECT
          shopee_orders.order_id,
          shopee_order_items.source_row_number,
          shopee_orders.status,
          shopee_orders.status_label,
          shopee_orders.return_refund_status,
          shopee_orders.created_at,
          shopee_orders.paid_at,
          shopee_orders.completed_at,
          shopee_order_items.parent_sku,
          shopee_order_items.sku,
          shopee_order_items.product_name,
          shopee_order_items.variation_name,
          shopee_order_items.original_price,
          shopee_order_items.agreed_price,
          shopee_order_items.quantity,
          shopee_order_items.returned_quantity,
          shopee_order_items.product_subtotal,
          shopee_orders.order_total,
          shopee_orders.global_total,
          shopee_orders.transaction_fee,
          shopee_orders.net_commission_fee,
          shopee_orders.net_service_fee,
          shopee_order_items.estimated_shipping_fee,
          shopee_order_items.raw_json
            AS item_raw_json
        FROM shopee_order_items
        INNER JOIN shopee_orders
          ON shopee_orders.id =
            shopee_order_items.shopee_order_id
        WHERE
          ${periodCondition.sql}
        ORDER BY
          shopee_orders.order_id ASC,
          shopee_order_items.source_row_number ASC,
          shopee_order_items.id ASC;
      `)
      .all(
        ...periodCondition.parameters,
      ) as unknown as
      OrderItemQueryRow[];

  return rows.map(
    convertRowToLine,
  );
}

function getCosts(
  database:
    DatabaseSync,

  projectId:
    number,
): ProductCost[] {
  const rows =
    database
      .prepare(`
        SELECT
          id,
          project_id,
          sku,
          product_name,
          unit_cost,
          status,
          effective_from,
          effective_to,
          created_at,
          updated_at
        FROM product_costs
        WHERE project_id = ?
        ORDER BY
          sku ASC,
          effective_from DESC,
          id DESC;
      `)
      .all(
        projectId,
      ) as unknown as
      ProductCostQueryRow[];

  return rows.map(
    convertCostRow,
  );
}

function getActualPeriod(
  database:
    DatabaseSync,

  request:
    ProfitabilityPeriodRequest,
): {
  periodStart:
    string | null;
  periodEnd:
    string | null;
} {
  const periodCondition =
    createPeriodCondition(
      request,
    );

  const row =
    database
      .prepare(`
        SELECT
          MIN(
            SUBSTR(
              COALESCE(
                shopee_orders.completed_at,
                shopee_orders.paid_at,
                shopee_orders.created_at
              ),
              1,
              10
            )
          ) AS period_start,
          MAX(
            SUBSTR(
              COALESCE(
                shopee_orders.completed_at,
                shopee_orders.paid_at,
                shopee_orders.created_at
              ),
              1,
              10
            )
          ) AS period_end
        FROM shopee_orders
        WHERE
          ${periodCondition.sql};
      `)
      .get(
        ...periodCondition.parameters,
      ) as
      | PeriodQueryRow
      | undefined;

  return {
    periodStart:
      request.periodStart ??
      row?.period_start ??
      null,
    periodEnd:
      request.periodEnd ??
      row?.period_end ??
      null,
  };
}

function createEmptyReport(
  database:
    DatabaseSync,

  request:
    ProfitabilityPeriodRequest,
): ProfitabilityReport {
  const actualPeriod =
    getActualPeriod(
      database,
      request,
    );

  return {
    ...actualPeriod,
    summary: {
      grossRevenue:
        0,
      netRevenue:
        0,
      totalFees:
        0,
      knownProductCost:
        0,
      totalProductCost:
        null,
      contributionProfit:
        null,
      contributionMargin:
        null,
      averageTicket:
        null,
      costCoverage:
        null,
    },
    operational: {
      orderCount:
        0,
      itemCount:
        0,
      soldQuantity:
        0,
      returnedQuantity:
        0,
      cancelledOrders:
        0,
      returnRefundOrders:
        0,
    },
    bySku:
      [],
    byProduct:
      [],
    topSellingProducts:
      [],
    topRevenueProducts:
      [],
    topProfitProducts:
      [],
    negativeMarginProducts:
      [],
    missingCostItems:
      [],
    noEffectiveCostItems:
      [],
  };
}

function aggregateItems(
  items:
    ProfitabilityItem[],

  createKey:
    (item: ProfitabilityItem) => string,
): ProfitabilityRankingItem[] {
  const groups =
    new Map<
      string,
      {
        key: string;
        sku: string | null;
        productName: string;
        soldQuantity: number;
        grossRevenueCents: number;
        feesCents: number;
        knownProductCostCents: number;
        contributionProfitCents: number;
        hasMissingCost: boolean;
        hasNoEffectiveCost: boolean;
      }
    >();

  items.forEach(
    (item) => {
      if (
        item.status === 'cancelled'
      ) {
        return;
      }

      const key =
        createKey(
          item,
        );

      const group =
        groups.get(key) ?? {
          key,
          sku:
            item.costResolution.lookupSku ??
            item.sku ??
            item.parentSku,
          productName:
            item.productName,
          soldQuantity:
            0,
          grossRevenueCents:
            0,
          feesCents:
            0,
          knownProductCostCents:
            0,
          contributionProfitCents:
            0,
          hasMissingCost:
            false,
          hasNoEffectiveCost:
            false,
        };

      group.soldQuantity +=
        item.netQuantity;
      group.grossRevenueCents +=
        item.revenueCents;
      group.feesCents +=
        item.allocatedFeesCents;

      if (
        item.goodsCostCents === null ||
        item.contributionProfitCents === null
      ) {
        if (
          item.costResolution.status ===
          'no_effective_cost'
        ) {
          group.hasNoEffectiveCost =
            true;
        } else {
          group.hasMissingCost =
            true;
        }
      } else {
        group.knownProductCostCents +=
          item.goodsCostCents;
        group.contributionProfitCents +=
          item.contributionProfitCents;
      }

      groups.set(
        key,
        group,
      );
    },
  );

  return Array.from(
    groups.values(),
  ).map(
    (group) => {
      const hasCostIssue =
        group.hasMissingCost ||
        group.hasNoEffectiveCost;

      const netRevenueCents =
        group.grossRevenueCents -
        group.feesCents;

      const contributionProfit =
        hasCostIssue
          ? null
          : fromCents(
            group.contributionProfitCents,
          );

      return {
        key:
          group.key,
        sku:
          group.sku,
        productName:
          group.productName,
        soldQuantity:
          group.soldQuantity,
        grossRevenue:
          fromCents(
            group.grossRevenueCents,
          ),
        netRevenue:
          fromCents(
            netRevenueCents,
          ),
        knownProductCost:
          fromCents(
            group.knownProductCostCents,
          ),
        contributionProfit,
        contributionMargin:
          contributionProfit === null ||
          group.grossRevenueCents === 0
            ? null
            : contributionProfit /
              fromCents(
                group.grossRevenueCents,
              ),
        costStatus:
          group.hasMissingCost &&
          group.hasNoEffectiveCost
            ? 'partial'
            : group.hasMissingCost
              ? 'missing'
              : group.hasNoEffectiveCost
                ? 'no_effective_cost'
                : 'complete',
      };
    },
  );
}

function sortByNumberDesc(
  items:
    ProfitabilityRankingItem[],

  selector:
    (item: ProfitabilityRankingItem) => number | null,
): ProfitabilityRankingItem[] {
  return [...items].sort(
    (left, right) => {
      const rightValue =
        selector(right) ??
        Number.NEGATIVE_INFINITY;
      const leftValue =
        selector(left) ??
        Number.NEGATIVE_INFINITY;

      if (
        rightValue !== leftValue
      ) {
        return rightValue - leftValue;
      }

      return left.key.localeCompare(
        right.key,
      );
    },
  );
}

function createCostIssues(
  items:
    ProfitabilityItem[],

  statuses:
    Set<ProfitabilityItem['costResolution']['status']>,
): ProfitabilityCostIssue[] {
  return items
    .filter(
      (item) =>
        item.status !== 'cancelled' &&
        statuses.has(
          item.costResolution.status,
        ),
    )
    .map(
      (item) => ({
        key:
          `${item.orderId}:${item.sourceRowNumber}`,
        orderId:
          item.orderId,
        sourceRowNumber:
          item.sourceRowNumber,
        sku:
          item.sku,
        parentSku:
          item.parentSku,
        productName:
          item.productName,
        revenue:
          fromCents(
            item.revenueCents,
          ),
        reason:
          item.costResolution.status ===
          'matched'
            ? 'invalid_cost'
            : item.costResolution.status,
      }),
    );
}

function buildReport(
  database:
    DatabaseSync,

  request:
    ProfitabilityPeriodRequest,

  lines:
    ShopeeOrderLine[],
): ProfitabilityReport {
  if (
    lines.length === 0
  ) {
    return createEmptyReport(
      database,
      request,
    );
  }

  const calculation =
    calculateProfitability(
      lines,
      getCosts(
        database,
        request.projectId,
      ),
    );

  const actualPeriod =
    getActualPeriod(
      database,
      request,
    );

  const uniqueOrders =
    new Set(
      lines.map(
        (line) => line.orderId,
      ),
    );

  const revenueOrderIds =
    new Set(
      calculation.items
        .filter(
          (item) =>
            item.status !==
              'cancelled' &&
            item.revenueCents > 0,
        )
        .map(
          (item) => item.orderId,
        ),
    );

  const cancelledOrders =
    new Set(
      lines
        .filter(
          (line) =>
            line.status === 'cancelled',
        )
        .map(
          (line) => line.orderId,
        ),
    );

  const returnRefundOrders =
    new Set(
      lines
        .filter(
          (line) =>
            line.status ===
              'return_refund' ||
            (
              line.returnRefundStatus !==
              null
            ),
        )
        .map(
          (line) => line.orderId,
        ),
    );

  const bySku =
    aggregateItems(
      calculation.items,
      (item) =>
        item.costResolution.lookupSku ??
        item.sku ??
        item.parentSku ??
        `sem-sku:${item.productName}`,
    );

  const byProduct =
    aggregateItems(
      calculation.items,
      (item) =>
        item.productName,
    );

  const hasMissingCost =
    calculation.summary
      .missingCostRevenueCents > 0;

  const netRevenueCents =
    calculation.summary.revenueCents -
    calculation.summary.feesCents;

  const knownProductCostCents =
    calculation.items.reduce(
      (
        total,
        item,
      ) =>
        total +
        (
          item.status === 'cancelled'
            ? 0
            : item.goodsCostCents ??
              0
        ),
      0,
    );

  const contributionProfit =
    hasMissingCost
      ? null
      : fromCents(
        calculation.summary
          .contributionProfitCents,
      );

  return {
    ...actualPeriod,
    summary: {
      grossRevenue:
        fromCents(
          calculation.summary
            .revenueCents,
        ),
      netRevenue:
        fromCents(
          netRevenueCents,
        ),
      totalFees:
        fromCents(
          calculation.summary
            .feesCents,
        ),
      knownProductCost:
        fromCents(
          knownProductCostCents,
        ),
      totalProductCost:
        hasMissingCost
          ? null
          : fromCents(
            knownProductCostCents,
          ),
      contributionProfit,
      contributionMargin:
        contributionProfit === null ||
        calculation.summary
          .revenueCents === 0
          ? null
          : contributionProfit /
            fromCents(
              calculation.summary
                .revenueCents,
            ),
      averageTicket:
        revenueOrderIds.size === 0
          ? null
          : fromCents(
            Math.round(
              calculation.summary
                .revenueCents /
              revenueOrderIds.size,
            ),
          ),
      costCoverage:
        calculation.summary
          .costCoverage,
    },
    operational: {
      orderCount:
        uniqueOrders.size,
      itemCount:
        calculation.items.length,
      soldQuantity:
        calculation.items.reduce(
          (
            total,
            item,
          ) =>
            total +
            (
              item.status === 'cancelled'
                ? 0
                : item.quantitySold
            ),
          0,
        ),
      returnedQuantity:
        calculation.items.reduce(
          (
            total,
            item,
          ) =>
            total +
            (
              item.status === 'cancelled'
                ? 0
                : item.quantityReturned
            ),
          0,
        ),
      cancelledOrders:
        cancelledOrders.size,
      returnRefundOrders:
        returnRefundOrders.size,
    },
    bySku:
      sortByNumberDesc(
        bySku,
        (item) =>
          item.grossRevenue,
      ),
    byProduct:
      sortByNumberDesc(
        byProduct,
        (item) =>
          item.grossRevenue,
      ),
    topSellingProducts:
      sortByNumberDesc(
        byProduct,
        (item) =>
          item.soldQuantity,
      ).slice(0, 8),
    topRevenueProducts:
      sortByNumberDesc(
        byProduct,
        (item) =>
          item.grossRevenue,
      ).slice(0, 8),
    topProfitProducts:
      sortByNumberDesc(
        byProduct.filter(
          (item) =>
            item.contributionProfit !==
            null,
        ),
        (item) =>
          item.contributionProfit,
      ).slice(0, 8),
    negativeMarginProducts:
      sortByNumberDesc(
        byProduct.filter(
          (item) =>
            item.contributionMargin !==
              null &&
            item.contributionMargin < 0,
        ),
        (item) =>
          item.contributionMargin ===
          null
            ? null
            : -item.contributionMargin,
      ),
    missingCostItems:
      createCostIssues(
        calculation.items,
        new Set([
          'missing_sku',
          'sku_not_found',
          'invalid_cost',
        ]),
      ),
    noEffectiveCostItems:
      createCostIssues(
        calculation.items,
        new Set([
          'no_effective_cost',
        ]),
      ),
  };
}

export function getShopeeProfitabilityInDatabase(
  database:
    DatabaseSync,

  request:
    ProfitabilityPeriodRequest,
): ProfitabilityResponse {
  let operationId:
    string | null = null;

  try {
    validateRequest(
      request,
    );

    operationId =
      createOperationLogInDatabase(
        database,
        {
          projectId:
            request.projectId,
          operationType:
            'profitability_refresh',
          marketplace:
            'shopee',
          friendlyMessage:
            'Atualizacao de rentabilidade iniciada.',
          summary: {
            periodStart:
              request.periodStart ?? null,
            periodEnd:
              request.periodEnd ?? null,
          },
        },
      );

    ensureProjectExists(
      database,
      request.projectId,
    );

    const report =
      buildReport(
        database,
        request,
        getOrderLines(
          database,
          request,
        ),
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'success',
        ordersProcessed:
          report.operational.orderCount,
        itemsProcessed:
          report.operational.itemCount,
        rowsRead:
          report.operational.itemCount,
        friendlyMessage:
          'Indicadores de rentabilidade atualizados.',
        summary: {
          grossRevenue:
            report.summary.grossRevenue,
          netRevenue:
            report.summary.netRevenue,
          contributionProfit:
            report.summary.contributionProfit,
        },
      },
    );

    return {
      report:
        report,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao consultar rentabilidade da Shopee:',
      error,
    );

    if (operationId) {
      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'failed',
          failedRows:
            1,
          errorCode:
            'PROFITABILITY_REFRESH_FAILED',
          friendlyMessage:
            'Falha ao atualizar indicadores de rentabilidade.',
          technicalMessage,
        },
      );
    }

    return {
      report:
        null,
      error:
        `Não foi possível consultar a rentabilidade. Detalhe: ${technicalMessage}`,
    };
  }
}

export function getShopeeProfitability(
  request:
    ProfitabilityPeriodRequest,
): ProfitabilityResponse {
  return getShopeeProfitabilityInDatabase(
    getDatabase(),
    request,
  );
}
