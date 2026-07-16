export type ReplenishmentAlertCode =
  | 'STOCK_BELOW_MINIMUM'
  | 'LOW_COVERAGE'
  | 'EXCESS_COVERAGE'
  | 'IDLE_PRODUCT'
  | 'HIGH_SALES_LOW_STOCK'
  | 'MISSING_LEAD_TIME'
  | 'MISSING_COST'
  | 'INSUFFICIENT_DATA'
  | 'STOCKOUT_BEFORE_REPLENISHMENT';

export interface ReplenishmentAlert {
  code:
    ReplenishmentAlertCode;
  severity:
    'info'
    | 'warning'
    | 'critical';
  message:
    string;
}

export interface ReplenishmentItem {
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
  dailyAverageSales:
    number | null;
  weeklyAverageSales:
    number | null;
  coverageDays:
    number | null;
  replenishmentLeadTimeDays:
    number;
  safetyStock:
    number;
  reorderPoint:
    number | null;
  estimatedStockoutDate:
    string | null;
  suggestedPurchaseQuantity:
    number | null;
  requiredCapital:
    number | null;
  turnover:
    number | null;
  daysWithoutSale:
    number | null;
  isNewProduct:
    boolean;
  hasInsufficientData:
    boolean;
  method:
    string;
  alerts:
    ReplenishmentAlert[];
}

export interface ReplenishmentParameters {
  projectId:
    number;
  periodDays:
    number;
  lowCoverageDays:
    number;
  excessCoverageDays:
    number;
  idleDays:
    number;
  roundToBox:
    boolean;
}

export interface GetReplenishmentPlanRequest
  extends Partial<ReplenishmentParameters> {
  projectId:
    number;
  search?:
    string | null;
}

export interface GetReplenishmentPlanResponse {
  items:
    ReplenishmentItem[];
  parameters:
    ReplenishmentParameters;
  totalRequiredCapital:
    number;
  error?:
    string;
}
