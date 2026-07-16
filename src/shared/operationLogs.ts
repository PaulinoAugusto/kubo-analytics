import type {
  ImportReportType,
  MarketplaceId,
} from './imports';

export const OPERATION_LOG_STATUSES = [
  'running',
  'success',
  'success_with_warnings',
  'duplicate',
  'failed',
  'interrupted',
] as const;

export type OperationLogStatus =
  typeof OPERATION_LOG_STATUSES[number];

export const OPERATION_LOG_OPERATION_TYPES = [
  'import_attempt',
  'shopee_balance_import',
  'shopee_orders_import',
  'duplicate_import',
  'product_cost_create',
  'product_cost_update',
  'product_cost_delete',
  'product_master_create',
  'product_master_update',
  'product_mapping_upsert',
  'inventory_movement_create',
  'profitability_refresh',
] as const;

export type OperationLogOperationType =
  typeof OPERATION_LOG_OPERATION_TYPES[number];

export type OperationLogSortField =
  | 'startedAt'
  | 'finishedAt'
  | 'durationMs'
  | 'status'
  | 'operationType';

export type OperationLogSortDirection =
  | 'asc'
  | 'desc';

export interface OperationLogCounters {
  rowsRead:
    number;
  rowsValid:
    number;
  rowsInserted:
    number;
  rowsUpdated:
    number;
  rowsIgnored:
    number;
  duplicateRecords:
    number;
  failedRows:
    number;
  ordersProcessed:
    number;
  itemsProcessed:
    number;
  warningsCount:
    number;
}

export interface OperationLogSummary {
  [key: string]:
    | string
    | number
    | boolean
    | null
    | OperationLogSummary
    | OperationLogSummary[];
}

export interface OperationLogListItem
  extends OperationLogCounters {
  id:
    number;
  operationId:
    string;
  projectId:
    number | null;
  operationType:
    OperationLogOperationType;
  marketplace:
    MarketplaceId | null;
  reportType:
    ImportReportType | null;
  status:
    OperationLogStatus;
  fileName:
    string | null;
  contentHash:
    string | null;
  contentHashShort:
    string | null;
  startedAt:
    string;
  finishedAt:
    string | null;
  durationMs:
    number | null;
  errorCode:
    string | null;
  friendlyMessage:
    string | null;
  technicalMessage:
    string | null;
  createdAt:
    string;
}

export interface OperationLogDetails
  extends OperationLogListItem {
  summary:
    OperationLogSummary | null;
}

export interface OperationLogsListRequest {
  projectId?:
    number | null;
  status?:
    OperationLogStatus | null;
  operationType?:
    OperationLogOperationType | null;
  marketplace?:
    MarketplaceId | null;
  reportType?:
    ImportReportType | null;
  periodStart?:
    string | null;
  periodEnd?:
    string | null;
  page?:
    number;
  pageSize?:
    number;
  sortField?:
    OperationLogSortField;
  sortDirection?:
    OperationLogSortDirection;
}

export interface OperationLogsListResponse {
  logs:
    OperationLogListItem[];
  total:
    number;
  page:
    number;
  pageSize:
    number;
  error?:
    string;
}

export interface OperationLogDetailsRequest {
  operationId:
    string;
}

export interface OperationLogDetailsResponse {
  log:
    OperationLogDetails | null;
  error?:
    string;
}

export interface OperationLogComparisonRequest {
  leftOperationId:
    string;
  rightOperationId:
    string;
}

export interface OperationLogComparisonMetric {
  key:
    keyof OperationLogCounters | 'durationMs' | 'status';
  label:
    string;
  left:
    number | string | null;
  right:
    number | string | null;
  difference:
    number | null;
}

export interface OperationLogComparison {
  compatible:
    boolean;
  reason:
    string | null;
  left:
    OperationLogDetails;
  right:
    OperationLogDetails;
  metrics:
    OperationLogComparisonMetric[];
}

export interface OperationLogComparisonResponse {
  comparison:
    OperationLogComparison | null;
  error?:
    string;
}

export interface OperationLogDiagnosticRequest {
  operationId:
    string;
}

export interface OperationLogDiagnosticResponse {
  diagnostic:
    string | null;
  error?:
    string;
}
