import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  GetReplenishmentPlanRequest,
  GetReplenishmentPlanResponse,
  ReplenishmentParameters,
} from '../shared/replenishment';

import {
  getDatabase,
} from './database';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  ensureProductsSchema,
} from './productsSchema';
import {
  calculateReplenishmentItem,
} from './replenishmentCalculator';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';

interface PlanInputRow {
  product_id:
    number | bigint | string;
  internal_sku:
    string;
  product_name:
    string;
  category:
    string;
  replenishment_lead_time_days:
    number | bigint | string;
  minimum_stock:
    number | bigint | string;
  safety_stock:
    number | bigint | string;
  units_per_box:
    number | bigint | string;
  reference_standard_cost:
    number | bigint | string | null;
  physical_stock:
    number | bigint | string | null;
  reserved_stock:
    number | bigint | string | null;
  sold_quantity:
    number | bigint | string | null;
  first_sale_at:
    string | null;
  last_sale_at:
    string | null;
}

const DEFAULT_PERIOD_DAYS = 30;
const DEFAULT_LOW_COVERAGE_DAYS = 14;
const DEFAULT_EXCESS_COVERAGE_DAYS = 90;
const DEFAULT_IDLE_DAYS = 60;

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

  return convertToNumber(value);
}

function normalizePositiveInteger(
  value:
    number | undefined,
  fallback:
    number,
): number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  )
    ? value
    : fallback;
}

function normalizeParameters(
  request:
    GetReplenishmentPlanRequest,
): ReplenishmentParameters {
  return {
    projectId:
      request.projectId,
    periodDays:
      normalizePositiveInteger(
        request.periodDays,
        DEFAULT_PERIOD_DAYS,
      ),
    lowCoverageDays:
      normalizePositiveInteger(
        request.lowCoverageDays,
        DEFAULT_LOW_COVERAGE_DAYS,
      ),
    excessCoverageDays:
      normalizePositiveInteger(
        request.excessCoverageDays,
        DEFAULT_EXCESS_COVERAGE_DAYS,
      ),
    idleDays:
      normalizePositiveInteger(
        request.idleDays,
        DEFAULT_IDLE_DAYS,
      ),
    roundToBox:
      request.roundToBox ?? true,
  };
}

function getDaysBetween(
  from:
    string | null,
  today:
    Date,
): number | null {
  if (!from) {
    return null;
  }

  const time =
    Date.parse(from);

  if (!Number.isFinite(time)) {
    return null;
  }

  return Math.max(
    0,
    Math.floor(
      (
        today.getTime() -
        time
      ) /
      86400000,
    ),
  );
}

export function getReplenishmentPlanInDatabase(
  database:
    DatabaseSync,
  request:
    GetReplenishmentPlanRequest,
  today:
    Date = new Date(),
): GetReplenishmentPlanResponse {
  const parameters =
    normalizeParameters(request);

  try {
    ensureProductsSchema(database);
    ensureInventorySchema(database);
    ensureShopeeOrdersSchema(database);

    if (
      !Number.isInteger(request.projectId) ||
      request.projectId < 1
    ) {
      throw new Error(
        'O projeto informado e invalido.',
      );
    }

    const periodStart =
      new Date(today);
    periodStart.setDate(
      periodStart.getDate() -
        parameters.periodDays,
    );
    const periodStartIso =
      periodStart.toISOString();

    const search =
      request.search?.trim() ?? '';
    const searchClause =
      search
        ? `AND (
            product.internal_sku LIKE ?
            OR product.name LIKE ?
            OR product.category LIKE ?
          )`
        : '';
    const searchParameters =
      search
        ? [
            `%${search}%`,
            `%${search}%`,
            `%${search}%`,
          ]
        : [];

    const rows =
      database
        .prepare(`
          WITH stock AS (
            SELECT
              product_id,
              COALESCE(SUM(physical_delta), 0) AS physical_stock,
              COALESCE(SUM(reserved_delta), 0) AS reserved_stock
            FROM inventory_movements
            WHERE project_id = ?
            GROUP BY product_id
          ),
          sales AS (
            SELECT
              product.id AS product_id,
              COALESCE(
                SUM(
                  MAX(item.quantity - item.returned_quantity, 0)
                ),
                0
              ) AS sold_quantity,
              MIN(
                COALESCE(
                  orders.completed_at,
                  orders.paid_at,
                  orders.created_at
                )
              ) AS first_sale_at,
              MAX(
                COALESCE(
                  orders.completed_at,
                  orders.paid_at,
                  orders.created_at
                )
              ) AS last_sale_at
            FROM products product
            INNER JOIN shopee_order_items item
              ON LOWER(TRIM(item.sku)) = LOWER(TRIM(product.internal_sku))
            INNER JOIN shopee_orders orders
              ON orders.id = item.shopee_order_id
            WHERE product.project_id = ?
              AND orders.project_id = ?
              AND orders.status <> 'cancelled'
              AND COALESCE(
                orders.completed_at,
                orders.paid_at,
                orders.created_at
              ) >= ?
            GROUP BY product.id
          )
          SELECT
            product.id AS product_id,
            product.internal_sku,
            product.name AS product_name,
            product.category,
            product.replenishment_lead_time_days,
            product.minimum_stock,
            product.safety_stock,
            product.units_per_box,
            product.reference_standard_cost,
            stock.physical_stock,
            stock.reserved_stock,
            sales.sold_quantity,
            sales.first_sale_at,
            sales.last_sale_at
          FROM products product
          LEFT JOIN stock
            ON stock.product_id = product.id
          LEFT JOIN sales
            ON sales.product_id = product.id
          WHERE product.project_id = ?
            AND product.status = 'active'
            ${searchClause}
          ORDER BY product.name ASC, product.internal_sku ASC;
        `)
        .all(
          request.projectId,
          request.projectId,
          request.projectId,
          periodStartIso,
          request.projectId,
          ...searchParameters,
        ) as unknown as
        PlanInputRow[];

    const items =
      rows.map(
        (row) => {
          const physicalStock =
            convertToNumber(
              row.physical_stock,
            );
          const reservedStock =
            convertToNumber(
              row.reserved_stock,
            );

          return calculateReplenishmentItem({
            productId:
              convertToNumber(
                row.product_id,
              ),
            internalSku:
              row.internal_sku,
            productName:
              row.product_name,
            category:
              row.category,
            availableStock:
              physicalStock -
              reservedStock,
            physicalStock,
            reservedStock,
            soldQuantity:
              convertToNumber(
                row.sold_quantity,
              ),
            periodDays:
              parameters.periodDays,
            daysSinceFirstSale:
              getDaysBetween(
                row.first_sale_at,
                today,
              ),
            daysWithoutSale:
              getDaysBetween(
                row.last_sale_at,
                today,
              ),
            replenishmentLeadTimeDays:
              convertToNumber(
                row.replenishment_lead_time_days,
              ),
            minimumStock:
              convertToNumber(
                row.minimum_stock,
              ),
            safetyStock:
              convertToNumber(
                row.safety_stock,
              ),
            unitsPerBox:
              convertToNumber(
                row.units_per_box,
              ),
            referenceStandardCost:
              convertToNullableNumber(
                row.reference_standard_cost,
              ),
            lowCoverageDays:
              parameters.lowCoverageDays,
            excessCoverageDays:
              parameters.excessCoverageDays,
            idleDays:
              parameters.idleDays,
            roundToBox:
              parameters.roundToBox,
            today,
          });
        },
      );

    return {
      items,
      parameters,
      totalRequiredCapital:
        items.reduce(
          (
            total,
            item,
          ) =>
            total +
            (
              item.requiredCapital ??
              0
            ),
          0,
        ),
    };
  } catch (error) {
    return {
      items: [],
      parameters,
      totalRequiredCapital: 0,
      error:
        `Nao foi possivel calcular reposicao. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getReplenishmentPlan(
  request:
    GetReplenishmentPlanRequest,
): GetReplenishmentPlanResponse {
  return getReplenishmentPlanInDatabase(
    getDatabase(),
    request,
  );
}
