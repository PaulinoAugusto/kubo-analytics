import type {
  ProductCost,
} from '../shared/costs';

import type {
  ShopeeOrderLine,
} from '../shared/imports';

export type CostMatchStatus =
  | 'matched'
  | 'missing_sku'
  | 'sku_not_found'
  | 'no_effective_cost'
  | 'invalid_cost';

export interface ProductCostWithOptionalEnd
  extends ProductCost {
  effectiveTo?:
    string | null;
}

export interface AllocatedFeeInput {
  key:
    string;

  weightCents:
    number;
}

export interface AllocatedFee {
  key:
    string;

  amountCents:
    number;
}

export interface CostResolution {
  status:
    CostMatchStatus;

  lookupSku:
    string | null;

  matchedCost:
    ProductCostWithOptionalEnd | null;
}

export interface ProfitabilityItem {
  orderId:
    string;

  sourceRowNumber:
    number;

  sku:
    string | null;

  parentSku:
    string | null;

  productName:
    string;

  status:
    ShopeeOrderLine['status'];

  quantitySold:
    number;

  quantityReturned:
    number;

  netQuantity:
    number;

  revenueCents:
    number;

  allocatedFeesCents:
    number;

  unitCostCents:
    number | null;

  goodsCostCents:
    number | null;

  contributionProfitCents:
    number | null;

  contributionMargin:
    number | null;

  costResolution:
    CostResolution;
}

export interface ProfitabilitySummary {
  revenueCents:
    number;

  feesCents:
    number;

  goodsCostCents:
    number;

  contributionProfitCents:
    number;

  contributionMargin:
    number | null;

  costCoveredRevenueCents:
    number;

  missingCostRevenueCents:
    number;

  costCoverage:
    number | null;
}

export interface ProfitabilityResult {
  items:
    ProfitabilityItem[];

  summary:
    ProfitabilitySummary;
}

export function toCents(
  value:
    number | null | undefined,
): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(
      value,
    )
  ) {
    return null;
  }

  return Math.round(
    value * 100,
  );
}

export function fromCents(
  cents:
    number,
): number {
  return cents / 100;
}

function getSaleDate(
  line:
    ShopeeOrderLine,
): string | null {
  return (
    line.completedAt ??
    line.paidAt ??
    line.createdAt
  );
}

function normalizeSkuForLookup(
  sku:
    string,
): string {
  return sku
    .trim()
    .toLowerCase();
}

function isCostEffectiveOnDate(
  cost:
    ProductCostWithOptionalEnd,

  saleDate:
    string,
): boolean {
  const saleDay =
    saleDate.slice(
      0,
      10,
    );

  const effectiveFrom =
    cost.effectiveFrom.slice(
      0,
      10,
    );

  const effectiveTo =
    cost.effectiveTo?.slice(
      0,
      10,
    ) ?? null;

  return (
    effectiveFrom <= saleDay &&
    (
      effectiveTo === null ||
      saleDay <= effectiveTo
    )
  );
}

export function resolveCostForLine(
  line:
    ShopeeOrderLine,

  costs:
    ProductCostWithOptionalEnd[],
): CostResolution {
  const lookupSku =
    (
      line.sku ??
      line.parentSku
    )?.trim() ||
    null;

  if (!lookupSku) {
    return {
      status:
        'missing_sku',

      lookupSku:
        null,

      matchedCost:
        null,
    };
  }

  const costsBySku =
    costs.filter(
      (cost) =>
        normalizeSkuForLookup(
          cost.sku,
        ) ===
          normalizeSkuForLookup(
            lookupSku,
          ),
    );

  if (
    costsBySku.length === 0
  ) {
    return {
      status:
        'sku_not_found',

      lookupSku,

      matchedCost:
        null,
    };
  }

  const saleDate =
    getSaleDate(
      line,
    );

  if (!saleDate) {
    return {
      status:
        'no_effective_cost',

      lookupSku,

      matchedCost:
        null,
    };
  }

  const effectiveCosts =
    costsBySku
      .filter(
        (cost) =>
          isCostEffectiveOnDate(
            cost,
            saleDate,
          ),
      )
      .sort(
        (left, right) => {
          // Historical cost rows can be inactive today; sale date
          // validity decides the match. On overlap, use the latest
          // effective start and then the highest id deterministically.
          const dateComparison =
            right.effectiveFrom
              .localeCompare(
                left.effectiveFrom,
              );

          if (
            dateComparison !== 0
          ) {
            return dateComparison;
          }

          return right.id - left.id;
        },
      );

  const matchedCost =
    effectiveCosts[0] ??
    null;

  if (!matchedCost) {
    return {
      status:
        'no_effective_cost',

      lookupSku,

      matchedCost:
        null,
    };
  }

  if (
    matchedCost.unitCost < 0 ||
    !Number.isFinite(
      matchedCost.unitCost,
    )
  ) {
    return {
      status:
        'invalid_cost',

      lookupSku,

      matchedCost,
    };
  }

  return {
    status:
      'matched',

    lookupSku,

    matchedCost,
  };
}

export function allocateCentsByWeight(
  totalCents:
    number,

  inputs:
    AllocatedFeeInput[],
): AllocatedFee[] {
  if (
    inputs.length === 0
  ) {
    return [];
  }

  const orderedInputs =
    [...inputs].sort(
      (left, right) =>
        left.key.localeCompare(
          right.key,
        ),
    );

  const totalWeight =
    orderedInputs.reduce(
      (
        total,
        input,
      ) =>
        total +
        Math.max(
          input.weightCents,
          0,
        ),
      0,
    );

  if (
    totalWeight === 0
  ) {
    const baseShare =
      Math.trunc(
        totalCents /
        orderedInputs.length,
      );

    let remainder =
      totalCents -
      baseShare *
      orderedInputs.length;

    return orderedInputs.map(
      (input) => {
        const extra =
          remainder > 0
            ? 1
            : remainder < 0
              ? -1
              : 0;

        remainder -= extra;

        return {
          key:
            input.key,

          amountCents:
            baseShare + extra,
        };
      },
    );
  }

  const allocations =
    orderedInputs.map(
      (input) => {
        const rawShare =
          totalCents *
          Math.max(
            input.weightCents,
            0,
          ) /
          totalWeight;

        const amountCents =
          totalCents >= 0
            ? Math.floor(
              rawShare,
            )
            : Math.ceil(
              rawShare,
            );

        return {
          key:
            input.key,

          amountCents,

          remainder:
            Math.abs(
              rawShare -
              amountCents,
            ),
        };
      },
    );

  let remainingCents =
    totalCents -
    allocations.reduce(
      (
        total,
        allocation,
      ) =>
        total +
        allocation.amountCents,
      0,
    );

  const remainderOrder =
    [...allocations].sort(
      (left, right) => {
        const remainderComparison =
          right.remainder -
          left.remainder;

        if (
          remainderComparison !== 0
        ) {
          return remainderComparison;
        }

        return left.key.localeCompare(
          right.key,
        );
      },
    );

  for (
    const allocation of remainderOrder
  ) {
    if (
      remainingCents === 0
    ) {
      break;
    }

    const adjustment =
      remainingCents > 0
        ? 1
        : -1;

    allocation.amountCents +=
      adjustment;

    remainingCents -=
      adjustment;
  }

  return allocations.map(
    (allocation) => ({
      key:
        allocation.key,

      amountCents:
        allocation.amountCents,
    }),
  );
}

function calculateNetQuantity(
  line:
    ShopeeOrderLine,
): number {
  return Math.max(
    line.quantity -
    line.returnedQuantity,
    0,
  );
}

function calculateLineRevenueCents(
  line:
    ShopeeOrderLine,
): number {
  if (
    line.status === 'cancelled'
  ) {
    return 0;
  }

  return toCents(
    line.productSubtotal,
  ) ?? 0;
}

function calculateOrderFeeCents(
  lines:
    ShopeeOrderLine[],
): number {
  const activeLines =
    lines.filter(
      (line) =>
        line.status !== 'cancelled',
    );

  if (
    activeLines.length === 0
  ) {
    return 0;
  }

  const getFirstFeeCents =
    (
      selector:
        (
          line:
            ShopeeOrderLine,
        ) => number | null,
    ): number =>
      activeLines.reduce<
        number | null
      >(
        (
          currentValue,
          line,
        ) =>
          currentValue ??
          toCents(
            selector(line),
          ),
        null,
      ) ?? 0;

  return (
    getFirstFeeCents(
      (line) =>
        line.transactionFee,
    ) +
    getFirstFeeCents(
      (line) =>
        line.netCommissionFee,
    ) +
    getFirstFeeCents(
      (line) =>
        line.netServiceFee,
    )
  );
}

export function calculateProfitability(
  orderLines:
    ShopeeOrderLine[],

  costs:
    ProductCostWithOptionalEnd[],
): ProfitabilityResult {
  const linesByOrder =
    new Map<
      string,
      ShopeeOrderLine[]
    >();

  orderLines.forEach(
    (line) => {
      const currentLines =
        linesByOrder.get(
          line.orderId,
        ) ?? [];

      currentLines.push(
        line,
      );

      linesByOrder.set(
        line.orderId,
        currentLines,
      );
    },
  );

  const feeAllocationsByLine =
    new Map<
      string,
      number
    >();

  linesByOrder.forEach(
    (lines, orderId) => {
      const allocationInputs =
        lines.map(
          (line) => ({
            key:
              `${orderId}:${line.sourceRowNumber}`,

            weightCents:
              calculateLineRevenueCents(
                line,
              ),
          }),
        );

      allocateCentsByWeight(
        calculateOrderFeeCents(
          lines,
        ),
        allocationInputs,
      ).forEach(
        (allocation) => {
          feeAllocationsByLine.set(
            allocation.key,
            allocation.amountCents,
          );
        },
      );
    },
  );

  const items =
    orderLines.map(
      (line): ProfitabilityItem => {
        const revenueCents =
          calculateLineRevenueCents(
            line,
          );

        const costResolution =
          resolveCostForLine(
            line,
            costs,
          );

        const unitCostCents =
          costResolution.matchedCost
            ? toCents(
              costResolution
                .matchedCost
                .unitCost,
            )
            : null;

        const netQuantity =
          calculateNetQuantity(
            line,
          );

        const goodsCostCents =
          costResolution.status ===
            'matched' &&
          unitCostCents !== null
            ? unitCostCents *
              netQuantity
            : null;

        const allocatedFeesCents =
          feeAllocationsByLine.get(
            `${line.orderId}:${line.sourceRowNumber}`,
          ) ?? 0;

        const contributionProfitCents =
          goodsCostCents === null
            ? null
            : revenueCents -
              allocatedFeesCents -
              goodsCostCents;

        return {
          orderId:
            line.orderId,

          sourceRowNumber:
            line.sourceRowNumber,

          sku:
            line.sku,

          parentSku:
            line.parentSku,

          productName:
            line.productName,

          status:
            line.status,

          quantitySold:
            line.quantity,

          quantityReturned:
            line.returnedQuantity,

          netQuantity,

          revenueCents,

          allocatedFeesCents,

          unitCostCents,

          goodsCostCents,

          contributionProfitCents,

          contributionMargin:
            contributionProfitCents === null ||
            revenueCents === 0
              ? null
              : contributionProfitCents /
                revenueCents,

          costResolution,
        };
      },
    );

  const revenueCents =
    items.reduce(
      (
        total,
        item,
      ) =>
        total +
        item.revenueCents,
      0,
    );

  const feesCents =
    items.reduce(
      (
        total,
        item,
      ) =>
        total +
        item.allocatedFeesCents,
      0,
    );

  const goodsCostCents =
    items.reduce(
      (
        total,
        item,
      ) =>
        total +
        (
          item.goodsCostCents ??
          0
        ),
      0,
    );

  const costCoveredRevenueCents =
    items.reduce(
      (
        total,
        item,
      ) =>
        total +
        (
          item.goodsCostCents ===
          null
            ? 0
            : item.revenueCents
        ),
      0,
    );

  const missingCostRevenueCents =
    revenueCents -
    costCoveredRevenueCents;

  const contributionProfitCents =
    revenueCents -
    feesCents -
    goodsCostCents;

  return {
    items,

    summary: {
      revenueCents,

      feesCents,

      goodsCostCents,

      contributionProfitCents,

      contributionMargin:
        revenueCents === 0
          ? null
          : contributionProfitCents /
            revenueCents,

      costCoveredRevenueCents,

      missingCostRevenueCents,

      costCoverage:
        revenueCents === 0
          ? null
          : costCoveredRevenueCents /
            revenueCents,
    },
  };
}
