import {
  ipcMain,
} from 'electron';

import type {
  OperationLogComparisonRequest,
  OperationLogComparisonResponse,
  OperationLogDetailsRequest,
  OperationLogDetailsResponse,
  OperationLogDiagnosticRequest,
  OperationLogDiagnosticResponse,
  OperationLogsListRequest,
  OperationLogsListResponse,
} from '../shared/operationLogs';

import {
  OPERATION_LOGS_IPC_CHANNELS,
} from '../shared/operationLogsApi';

import {
  compareOperationLogs,
  createOperationDiagnostic,
  getOperationLogDetailsResponse,
  listOperationLogs,
} from './operationLogs';

let isHandlerRegistered =
  false;

export function registerOperationLogsIpcHandler():
void {
  if (
    isHandlerRegistered
  ) {
    return;
  }

  ipcMain.handle(
    OPERATION_LOGS_IPC_CHANNELS
      .listOperationLogs,
    (
      _event,
      request:
        OperationLogsListRequest,
    ): OperationLogsListResponse =>
      listOperationLogs(
        request,
      ),
  );

  ipcMain.handle(
    OPERATION_LOGS_IPC_CHANNELS
      .getOperationLogDetails,
    (
      _event,
      request:
        OperationLogDetailsRequest,
    ): OperationLogDetailsResponse =>
      getOperationLogDetailsResponse(
        request.operationId,
      ),
  );

  ipcMain.handle(
    OPERATION_LOGS_IPC_CHANNELS
      .compareOperationLogs,
    (
      _event,
      request:
        OperationLogComparisonRequest,
    ): OperationLogComparisonResponse =>
      compareOperationLogs(
        request.leftOperationId,
        request.rightOperationId,
      ),
  );

  ipcMain.handle(
    OPERATION_LOGS_IPC_CHANNELS
      .createOperationDiagnostic,
    (
      _event,
      request:
        OperationLogDiagnosticRequest,
    ): OperationLogDiagnosticResponse =>
      createOperationDiagnostic(
        request.operationId,
      ),
  );

  isHandlerRegistered =
    true;
}
