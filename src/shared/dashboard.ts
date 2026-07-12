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

export interface OverviewDashboardReport {
  summary:
    OverviewDashboardSummary;

  dailyMovements:
    OverviewDailyMovement[];
}

export interface OverviewDashboardResponse {
  report:
    OverviewDashboardReport | null;

  error?:
    string;
}