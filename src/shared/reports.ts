export type ManagementReportType =
  | 'sales_by_period'
  | 'profitability'
  | 'costs'
  | 'inventory'
  | 'inventory_movements'
  | 'replenishment'
  | 'stalled_products'
  | 'suppliers'
  | 'purchase_orders'
  | 'imports'
  | 'import_problems'
  | 'operation_history'
  | 'alerts'
  | 'marketplace_consolidated';

export type ManagementReportFormat =
  | 'csv'
  | 'json';

export interface ManagementReportFilters {
  periodStart?:
    string | null;

  periodEnd?:
    string | null;

  marketplace?:
    string | null;

  sku?:
    string | null;
}

export interface ExportManagementReportRequest {
  projectId:
    number;

  reportType:
    ManagementReportType;

  format:
    ManagementReportFormat;

  filters?:
    ManagementReportFilters;
}

export interface ExportManagementReportResponse {
  canceled:
    boolean;

  filePath:
    string | null;

  rowCount:
    number;

  fileName:
    string | null;

  error?:
    string;
}

export interface ManagementReportRow {
  [key: string]:
    string | number | boolean | null;
}
