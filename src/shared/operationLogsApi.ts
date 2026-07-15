import type {
  OperationLogComparisonRequest,
  OperationLogComparisonResponse,
  OperationLogDetailsRequest,
  OperationLogDetailsResponse,
  OperationLogDiagnosticRequest,
  OperationLogDiagnosticResponse,
  OperationLogsListRequest,
  OperationLogsListResponse,
} from './operationLogs';

export const OPERATION_LOGS_IPC_CHANNELS = {
  listOperationLogs:
    'operation-logs:list',
  getOperationLogDetails:
    'operation-logs:get-details',
  compareOperationLogs:
    'operation-logs:compare',
  createOperationDiagnostic:
    'operation-logs:create-diagnostic',
} as const;

export interface OperationLogsElectronAPI {
  listOperationLogs: (
    request:
      OperationLogsListRequest,
  ) => Promise<OperationLogsListResponse>;

  getOperationLogDetails: (
    request:
      OperationLogDetailsRequest,
  ) => Promise<OperationLogDetailsResponse>;

  compareOperationLogs: (
    request:
      OperationLogComparisonRequest,
  ) => Promise<OperationLogComparisonResponse>;

  createOperationDiagnostic: (
    request:
      OperationLogDiagnosticRequest,
  ) => Promise<OperationLogDiagnosticResponse>;
}
