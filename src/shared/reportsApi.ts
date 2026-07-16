import type {
  ExportManagementReportRequest,
  ExportManagementReportResponse,
} from './reports';

export const REPORTS_IPC_CHANNELS = {
  exportManagementReport:
    'reports:export-management-report',
} as const;

export interface ReportsElectronAPI {
  exportManagementReport: (
    request:
      ExportManagementReportRequest,
  ) => Promise<ExportManagementReportResponse>;
}
