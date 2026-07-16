import {
  ipcMain,
} from 'electron';

import type {
  ExportManagementReportRequest,
  ExportManagementReportResponse,
} from '../shared/reports';
import {
  REPORTS_IPC_CHANNELS,
} from '../shared/reportsApi';
import {
  exportManagementReport,
} from './reportsExport';

let isHandlerRegistered =
  false;

export function registerReportsIpcHandlers():
void {
  if (isHandlerRegistered) {
    return;
  }

  ipcMain.handle(
    REPORTS_IPC_CHANNELS
      .exportManagementReport,
    (
      _event,
      request:
        ExportManagementReportRequest,
    ): Promise<ExportManagementReportResponse> =>
      exportManagementReport(
        request,
      ),
  );

  isHandlerRegistered =
    true;
}
