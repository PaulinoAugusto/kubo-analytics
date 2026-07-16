export interface OverviewDashboardSummary {
  importCount:
    number;

  transactionCount:
    number;

  inflow:
    number;

  outflow:
    number;

  netMovement:
    number;

  latestBalance:
    number | null;

  periodStart:
    string | null;

  periodEnd:
    string | null;
}

export type DashboardMarketplaceFilter =
  | 'all'
  | 'shopee'
  | 'tiktok';

export interface OverviewDashboardRequest {
  projectId?:
    number;

  periodStart?:
    string | null;

  periodEnd?:
    string | null;

  marketplace?:
    DashboardMarketplaceFilter;

  store?:
    string | null;

  product?:
    string | null;

  sku?:
    string | null;

  category?:
    string | null;

  status?:
    string | null;

  supplierId?:
    number | null;
}

export interface OverviewDailyMovement {
  date:
    string;

  transactionCount:
    number;

  inflow:
    number;

  outflow:
    number;

  netMovement:
    number;

  endingBalance:
    number | null;
}

export interface OverviewOperationalSummary {
  grossRevenue:
    number;

  netRevenue:
    number;

  orderCount:
    number;

  itemCount:
    number;

  averageTicket:
    number | null;

  fees:
    number;

  discounts:
    number;

  refunds:
    number;

  knownProductCost:
    number;

  grossProfit:
    number | null;

  margin:
    number | null;

  availableStock:
    number;

  inventoryCapital:
    number;

  productsAtRuptureRisk:
    number;

  stalledProducts:
    number;

  openPurchaseOrders:
    number;

  plannedPurchaseCapital:
    number;

  failedImports:
    number;

  unlinkedProducts:
    number;

  productsWithoutCost:
    number;
}

export interface OverviewMarketplaceBreakdown {
  marketplace:
    'shopee' | 'tiktok' | 'consolidated';

  grossRevenue:
    number;

  orderCount:
    number;

  itemCount:
    number;
}

export interface OverviewRankingItem {
  key:
    string;

  label:
    string;

  sku:
    string | null;

  value:
    number;

  auxiliaryValue?:
    number | null;
}

export type DashboardAlertSeverity =
  | 'info'
  | 'warning'
  | 'critical';

export type DashboardAlertStatus =
  | 'open'
  | 'reviewed';

export interface DashboardAlert {
  id:
    string;

  code:
    string;

  severity:
    DashboardAlertSeverity;

  title:
    string;

  explanation:
    string;

  entityType:
    string;

  entityId:
    string | null;

  date:
    string;

  origin:
    string;

  suggestedAction:
    string;

  status:
    DashboardAlertStatus;

  reviewedAt:
    string | null;

  reviewNote:
    string | null;
}

export interface MarkDashboardAlertReviewedRequest {
  projectId:
    number;

  alertId:
    string;

  reviewed:
    boolean;

  note?:
    string | null;
}

export interface MarkDashboardAlertReviewedResponse {
  success:
    boolean;

  alert?:
    DashboardAlert;

  error?:
    string;
}

export interface OverviewDashboardReport {
  summary:
    OverviewDashboardSummary;

  operational:
    OverviewOperationalSummary;

  dailyMovements:
    OverviewDailyMovement[];

  marketplaceBreakdown:
    OverviewMarketplaceBreakdown[];

  revenueRanking:
    OverviewRankingItem[];

  marginRanking:
    OverviewRankingItem[];

  alerts:
    DashboardAlert[];
}

export interface OverviewDashboardResponse {
  report:
    OverviewDashboardReport | null;

  error?:
    string;
}
