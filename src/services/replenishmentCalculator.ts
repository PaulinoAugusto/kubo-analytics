import type {
  ReplenishmentAlert,
  ReplenishmentItem,
} from '../shared/replenishment';

export interface ReplenishmentCalculationInput {
  productId:
    number;
  internalSku:
    string;
  productName:
    string;
  category:
    string;
  availableStock:
    number;
  physicalStock:
    number;
  reservedStock:
    number;
  soldQuantity:
    number;
  periodDays:
    number;
  daysSinceFirstSale:
    number | null;
  daysWithoutSale:
    number | null;
  replenishmentLeadTimeDays:
    number;
  minimumStock:
    number;
  safetyStock:
    number;
  unitsPerBox:
    number;
  referenceStandardCost:
    number | null;
  lowCoverageDays:
    number;
  excessCoverageDays:
    number;
  idleDays:
    number;
  roundToBox:
    boolean;
  today:
    Date;
}

function roundUpToBox(
  quantity:
    number,
  unitsPerBox:
    number,
): number {
  if (unitsPerBox <= 1) {
    return Math.ceil(quantity);
  }

  return Math.ceil(quantity / unitsPerBox) * unitsPerBox;
}

function addDays(
  date:
    Date,
  days:
    number,
): string {
  const next =
    new Date(date);
  next.setDate(
    next.getDate() + Math.ceil(days),
  );

  return next.toISOString().slice(0, 10);
}

function createAlert(
  code:
    ReplenishmentAlert['code'],
  severity:
    ReplenishmentAlert['severity'],
  message:
    string,
): ReplenishmentAlert {
  return {
    code,
    severity,
    message,
  };
}

export function calculateReplenishmentItem(
  input:
    ReplenishmentCalculationInput,
): ReplenishmentItem {
  const effectivePeriodDays =
    Math.max(
      input.periodDays,
      1,
    );

  const hasSales =
    input.soldQuantity > 0;

  const isNewProduct =
    input.daysSinceFirstSale !== null &&
    input.daysSinceFirstSale <
      effectivePeriodDays;

  const hasInsufficientData =
    !hasSales ||
    input.daysSinceFirstSale === null;

  const dailyAverageSales =
    hasSales
      ? input.soldQuantity /
        effectivePeriodDays
      : null;

  const weeklyAverageSales =
    dailyAverageSales === null
      ? null
      : dailyAverageSales * 7;

  const coverageDays =
    dailyAverageSales === null ||
    dailyAverageSales === 0
      ? null
      : input.availableStock /
        dailyAverageSales;

  const reorderPoint =
    dailyAverageSales === null
      ? null
      : dailyAverageSales *
        input.replenishmentLeadTimeDays +
        input.safetyStock;

  const targetStock =
    reorderPoint === null
      ? null
      : reorderPoint +
        input.minimumStock;

  const rawSuggestedQuantity =
    targetStock === null
      ? null
      : Math.max(
        targetStock -
          input.availableStock,
        0,
      );

  const suggestedPurchaseQuantity =
    rawSuggestedQuantity === null
      ? null
      : input.roundToBox
        ? roundUpToBox(
          rawSuggestedQuantity,
          input.unitsPerBox,
        )
        : Math.ceil(
          rawSuggestedQuantity,
        );

  const estimatedStockoutDate =
    coverageDays === null ||
    input.availableStock <= 0
      ? null
      : addDays(
        input.today,
        coverageDays,
      );

  const requiredCapital =
    suggestedPurchaseQuantity === null ||
    input.referenceStandardCost === null
      ? null
      : suggestedPurchaseQuantity *
        input.referenceStandardCost;

  const turnover =
    input.physicalStock <= 0
      ? null
      : input.soldQuantity /
        input.physicalStock;

  const alerts:
  ReplenishmentAlert[] = [];

  if (input.replenishmentLeadTimeDays === 0) {
    alerts.push(
      createAlert(
        'MISSING_LEAD_TIME',
        'warning',
        'Produto sem prazo de reposicao configurado.',
      ),
    );
  }

  if (input.referenceStandardCost === null) {
    alerts.push(
      createAlert(
        'MISSING_COST',
        'warning',
        'Produto sem custo de referencia para estimar capital.',
      ),
    );
  }

  if (hasInsufficientData) {
    alerts.push(
      createAlert(
        'INSUFFICIENT_DATA',
        'info',
        'Dados de venda insuficientes para previsao confiavel.',
      ),
    );
  }

  if (
    input.availableStock <
    input.minimumStock
  ) {
    alerts.push(
      createAlert(
        'STOCK_BELOW_MINIMUM',
        'critical',
        'Estoque disponivel abaixo do minimo configurado.',
      ),
    );
  }

  if (
    coverageDays !== null &&
    coverageDays <
      input.lowCoverageDays
  ) {
    alerts.push(
      createAlert(
        'LOW_COVERAGE',
        'warning',
        'Cobertura baixa para o parametro definido.',
      ),
    );
  }

  if (
    coverageDays !== null &&
    coverageDays >
      input.excessCoverageDays
  ) {
    alerts.push(
      createAlert(
        'EXCESS_COVERAGE',
        'info',
        'Cobertura acima do limite configurado.',
      ),
    );
  }

  if (
    input.daysWithoutSale !== null &&
    input.daysWithoutSale >=
      input.idleDays
  ) {
    alerts.push(
      createAlert(
        'IDLE_PRODUCT',
        'warning',
        'Produto sem venda dentro do limite de dias configurado.',
      ),
    );
  }

  if (
    coverageDays !== null &&
    coverageDays <
      input.replenishmentLeadTimeDays
  ) {
    alerts.push(
      createAlert(
        'STOCKOUT_BEFORE_REPLENISHMENT',
        'critical',
        'Ruptura prevista antes do prazo de reposicao.',
      ),
    );
  }

  if (
    dailyAverageSales !== null &&
    dailyAverageSales > 0 &&
    input.availableStock <=
      input.safetyStock
  ) {
    alerts.push(
      createAlert(
        'HIGH_SALES_LOW_STOCK',
        'critical',
        'Produto com venda e estoque disponivel insuficiente.',
      ),
    );
  }

  return {
    productId:
      input.productId,
    internalSku:
      input.internalSku,
    productName:
      input.productName,
    category:
      input.category,
    availableStock:
      input.availableStock,
    physicalStock:
      input.physicalStock,
    reservedStock:
      input.reservedStock,
    dailyAverageSales,
    weeklyAverageSales,
    coverageDays,
    replenishmentLeadTimeDays:
      input.replenishmentLeadTimeDays,
    safetyStock:
      input.safetyStock,
    reorderPoint,
    estimatedStockoutDate,
    suggestedPurchaseQuantity,
    requiredCapital,
    turnover,
    daysWithoutSale:
      input.daysWithoutSale,
    isNewProduct,
    hasInsufficientData,
    method:
      `media_${effectivePeriodDays}_dias_com_estoque_disponivel`,
    alerts,
  };
}
