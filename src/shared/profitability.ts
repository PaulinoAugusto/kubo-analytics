export interface ProfitabilityPeriodRequest {
  projectId:
    number;

  periodStart?:
    string | null;

  periodEnd?:
    string | null;
}

export interface ProfitabilityMoneySummary {
  grossRevenue:
    number;

  netRevenue:
    number;

  totalFees:
    number;

  knownProductCost:
    number;

  totalProductCost:
    number | null;

  contributionProfit:
    number | null;

  contributionMargin:
    number | null;

  averageTicket:
    number | null;

  costCoverage:
    number | null;
}

export interface ProfitabilityOperationalSummary {
  orderCount:
    number;

  itemCount:
    number;

  soldQuantity:
    number;

  returnedQuantity:
    number;

  cancelledOrders:
    number;

  returnRefundOrders:
    number;
}

export interface ProfitabilityRankingItem {
  key:
    string;

  sku:
    string | null;

  productName:
    string;

  soldQuantity:
    number;

  grossRevenue:
    number;

  netRevenue:
    number;

  knownProductCost:
    number;

  contributionProfit:
    number | null;

  contributionMargin:
    number | null;

  costStatus:
    'complete' | 'missing' | 'no_effective_cost' | 'partial';
}

export interface ProfitabilityCostIssue {
  key:
    string;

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

  revenue:
    number;

  reason:
    'missing_sku' | 'sku_not_found' | 'no_effective_cost' | 'invalid_cost';
}

export interface ProfitabilityReport {
  periodStart:
    string | null;

  periodEnd:
    string | null;

  summary:
    ProfitabilityMoneySummary;

  operational:
    ProfitabilityOperationalSummary;

  bySku:
    ProfitabilityRankingItem[];

  byProduct:
    ProfitabilityRankingItem[];

  topSellingProducts:
    ProfitabilityRankingItem[];

  topRevenueProducts:
    ProfitabilityRankingItem[];

  topProfitProducts:
    ProfitabilityRankingItem[];

  negativeMarginProducts:
    ProfitabilityRankingItem[];

  missingCostItems:
    ProfitabilityCostIssue[];

  noEffectiveCostItems:
    ProfitabilityCostIssue[];
}

export interface ProfitabilityResponse {
  report:
    ProfitabilityReport | null;

  error?:
    string;
}
