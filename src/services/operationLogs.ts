import {
  randomUUID,
} from 'node:crypto';

import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  ImportReportType,
  MarketplaceId,
} from '../shared/imports';

import {
  OPERATION_LOG_OPERATION_TYPES,
  OPERATION_LOG_STATUSES,
  type OperationLogComparisonMetric,
  type OperationLogComparisonResponse,
  type OperationLogDetails,
  type OperationLogDetailsResponse,
  type OperationLogDiagnosticResponse,
  type OperationLogOperationType,
  type OperationLogSortDirection,
  type OperationLogSortField,
  type OperationLogStatus,
  type OperationLogSummary,
  type OperationLogsListRequest,
  type OperationLogsListResponse,
} from '../shared/operationLogs';

import {
  getDatabase,
} from './database';

const RUNNING_OPERATION_TIMEOUT_MS =
  60 * 60 * 1000;

const DEFAULT_PAGE =
  1;

const DEFAULT_PAGE_SIZE =
  25;

const MAX_PAGE_SIZE =
  100;

type SqlParameter =
  string | number | null;

interface OperationLogRow {
  id:
    number | bigint | string;
  operation_id:
    string;
  project_id:
    number | bigint | string | null;
  operation_type:
    string;
  marketplace:
    string | null;
  report_type:
    string | null;
  status:
    string;
  file_name:
    string | null;
  content_hash:
    string | null;
  started_at:
    string;
  finished_at:
    string | null;
  duration_ms:
    number | bigint | string | null;
  rows_read:
    number | bigint | string;
  rows_valid:
    number | bigint | string;
  rows_inserted:
    number | bigint | string;
  rows_updated:
    number | bigint | string;
  rows_ignored:
    number | bigint | string;
  duplicate_records:
    number | bigint | string;
  failed_rows:
    number | bigint | string;
  orders_processed:
    number | bigint | string;
  items_processed:
    number | bigint | string;
  warnings_count:
    number | bigint | string;
  error_code:
    string | null;
  friendly_message:
    string | null;
  technical_message:
    string | null;
  summary_json:
    string | null;
  created_at:
    string;
}

interface CountRow {
  count:
    number | bigint | string;
}

export interface OperationLogStartInput {
  projectId?:
    number | null;
  operationType:
    OperationLogOperationType;
  marketplace?:
    MarketplaceId | null;
  reportType?:
    ImportReportType | null;
  fileName?:
    string | null;
  contentHash?:
    string | null;
  friendlyMessage?:
    string | null;
  summary?:
    OperationLogSummary | null;
}

export interface OperationLogFinishInput {
  operationId:
    string;
  status:
    Exclude<OperationLogStatus, 'running'>;
  rowsRead?:
    number;
  rowsValid?:
    number;
  rowsInserted?:
    number;
  rowsUpdated?:
    number;
  rowsIgnored?:
    number;
  duplicateRecords?:
    number;
  failedRows?:
    number;
  ordersProcessed?:
    number;
  itemsProcessed?:
    number;
  warningsCount?:
    number;
  errorCode?:
    string | null;
  friendlyMessage?:
    string | null;
  technicalMessage?:
    string | null;
  summary?:
    OperationLogSummary | null;
}

export function getRunningOperationTimeoutMs():
number {
  return RUNNING_OPERATION_TIMEOUT_MS;
}

function getErrorMessage(
  error:
    unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function convertToNumber(
  value:
    unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsedValue =
      Number(value);

    if (Number.isFinite(parsedValue)) {
      return parsedValue;
    }
  }

  return 0;
}

function convertToNullableNumber(
  value:
    unknown,
): number | null {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  return convertToNumber(
    value,
  );
}

function isStatus(
  value:
    string,
): value is OperationLogStatus {
  return OPERATION_LOG_STATUSES.includes(
    value as OperationLogStatus,
  );
}

function isOperationType(
  value:
    string,
): value is OperationLogOperationType {
  return OPERATION_LOG_OPERATION_TYPES.includes(
    value as OperationLogOperationType,
  );
}

function sanitizeTechnicalMessage(
  value:
    string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }

  return value
    .replace(
      /[A-Z]:\\[^\s'"<>]+/gi,
      '[caminho-removido]',
    )
    .replace(
      /\/[^\s'"<>]+/g,
      '[caminho-removido]',
    )
    .replace(
      /\b(?:token|senha|password|secret|authorization)\b\s*[:=]\s*[^\s,;]+/gi,
      '$1=[removido]',
    )
    .split(/\r?\n/)
    .slice(0, 3)
    .join(' ')
    .slice(0, 500);
}

function serializeSummary(
  summary:
    OperationLogSummary | null | undefined,
): string | null {
  if (!summary) {
    return null;
  }

  return JSON.stringify(
    summary,
  );
}

function parseSummary(
  value:
    string | null,
): OperationLogSummary | null {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(
      value,
    ) as OperationLogSummary;
  } catch {
    return null;
  }
}

function normalizePage(
  value:
    number | undefined,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return DEFAULT_PAGE;
  }

  return value;
}

function normalizePageSize(
  value:
    number | undefined,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return DEFAULT_PAGE_SIZE;
  }

  return Math.min(
    value,
    MAX_PAGE_SIZE,
  );
}

function getSortColumn(
  sortField:
    OperationLogSortField | undefined,
): string {
  switch (sortField) {
    case 'finishedAt':
      return 'finished_at';
    case 'durationMs':
      return 'duration_ms';
    case 'status':
      return 'status';
    case 'operationType':
      return 'operation_type';
    case 'startedAt':
    default:
      return 'started_at';
  }
}

function getSortDirection(
  sortDirection:
    OperationLogSortDirection | undefined,
): OperationLogSortDirection {
  return sortDirection === 'asc'
    ? 'asc'
    : 'desc';
}

function convertRow(
  row:
    OperationLogRow,
): OperationLogDetails {
  const status =
    isStatus(row.status)
      ? row.status
      : 'failed';

  const operationType =
    isOperationType(row.operation_type)
      ? row.operation_type
      : 'shopee_balance_import';

  const contentHash =
    row.content_hash;

  return {
    id:
      convertToNumber(row.id),
    operationId:
      row.operation_id,
    projectId:
      convertToNullableNumber(
        row.project_id,
      ),
    operationType,
    marketplace:
      row.marketplace as
        MarketplaceId | null,
    reportType:
      row.report_type as
        ImportReportType | null,
    status,
    fileName:
      row.file_name,
    contentHash,
    contentHashShort:
      contentHash
        ? contentHash.slice(0, 12)
        : null,
    startedAt:
      row.started_at,
    finishedAt:
      row.finished_at,
    durationMs:
      convertToNullableNumber(
        row.duration_ms,
      ),
    rowsRead:
      convertToNumber(row.rows_read),
    rowsValid:
      convertToNumber(row.rows_valid),
    rowsInserted:
      convertToNumber(row.rows_inserted),
    rowsUpdated:
      convertToNumber(row.rows_updated),
    rowsIgnored:
      convertToNumber(row.rows_ignored),
    duplicateRecords:
      convertToNumber(row.duplicate_records),
    failedRows:
      convertToNumber(row.failed_rows),
    ordersProcessed:
      convertToNumber(row.orders_processed),
    itemsProcessed:
      convertToNumber(row.items_processed),
    warningsCount:
      convertToNumber(row.warnings_count),
    errorCode:
      row.error_code,
    friendlyMessage:
      row.friendly_message,
    technicalMessage:
      row.technical_message,
    summary:
      parseSummary(
        row.summary_json,
      ),
    createdAt:
      row.created_at,
  };
}

export function ensureOperationLogsSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS operation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_id TEXT NOT NULL UNIQUE,
      project_id INTEGER,
      operation_type TEXT NOT NULL,
      marketplace TEXT,
      report_type TEXT,
      status TEXT NOT NULL
        CHECK (
          status IN (
            'running',
            'success',
            'success_with_warnings',
            'duplicate',
            'failed',
            'interrupted'
          )
        ),
      file_name TEXT,
      content_hash TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      duration_ms INTEGER,
      rows_read INTEGER NOT NULL DEFAULT 0,
      rows_valid INTEGER NOT NULL DEFAULT 0,
      rows_inserted INTEGER NOT NULL DEFAULT 0,
      rows_updated INTEGER NOT NULL DEFAULT 0,
      rows_ignored INTEGER NOT NULL DEFAULT 0,
      duplicate_records INTEGER NOT NULL DEFAULT 0,
      failed_rows INTEGER NOT NULL DEFAULT 0,
      orders_processed INTEGER NOT NULL DEFAULT 0,
      items_processed INTEGER NOT NULL DEFAULT 0,
      warnings_count INTEGER NOT NULL DEFAULT 0,
      error_code TEXT,
      friendly_message TEXT,
      technical_message TEXT,
      summary_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_operation_logs_project_id
      ON operation_logs (project_id);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_status
      ON operation_logs (status);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_operation_type
      ON operation_logs (operation_type);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_started_at
      ON operation_logs (started_at);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_marketplace
      ON operation_logs (marketplace);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_report_type
      ON operation_logs (report_type);
    CREATE INDEX IF NOT EXISTS idx_operation_logs_content_hash
      ON operation_logs (content_hash);
  `);
}

export function createOperationLogInDatabase(
  database:
    DatabaseSync,

  input:
    OperationLogStartInput,
): string {
  ensureOperationLogsSchema(
    database,
  );

  const now =
    new Date().toISOString();

  const operationId =
    randomUUID();

  database
    .prepare(`
      INSERT INTO operation_logs (
        operation_id,
        project_id,
        operation_type,
        marketplace,
        report_type,
        status,
        file_name,
        content_hash,
        started_at,
        friendly_message,
        summary_json,
        created_at
      )
      VALUES (
        ?,
        ?,
        ?,
        ?,
        ?,
        'running',
        ?,
        ?,
        ?,
        ?,
        ?,
        ?
      );
    `)
    .run(
      operationId,
      input.projectId ?? null,
      input.operationType,
      input.marketplace ?? null,
      input.reportType ?? null,
      input.fileName ?? null,
      input.contentHash ?? null,
      now,
      input.friendlyMessage ?? null,
      serializeSummary(
        input.summary,
      ),
      now,
    );

  return operationId;
}

export function finishOperationLogInDatabase(
  database:
    DatabaseSync,

  input:
    OperationLogFinishInput,
): void {
  ensureOperationLogsSchema(
    database,
  );

  const finishedAt =
    new Date().toISOString();

  const current =
    getOperationLogDetailsInDatabase(
      database,
      input.operationId,
    );

  if (!current) {
    return;
  }

  const startedAt =
    Date.parse(
      current.startedAt,
    );

  const durationMs =
    Number.isFinite(startedAt)
      ? Math.max(
        0,
        Date.parse(finishedAt) -
          startedAt,
      )
      : null;

  database
    .prepare(`
      UPDATE operation_logs
      SET
        status = ?,
        finished_at = ?,
        duration_ms = ?,
        rows_read = ?,
        rows_valid = ?,
        rows_inserted = ?,
        rows_updated = ?,
        rows_ignored = ?,
        duplicate_records = ?,
        failed_rows = ?,
        orders_processed = ?,
        items_processed = ?,
        warnings_count = ?,
        error_code = ?,
        friendly_message = ?,
        technical_message = ?,
        summary_json = ?
      WHERE operation_id = ?;
    `)
    .run(
      input.status,
      finishedAt,
      durationMs,
      input.rowsRead ?? current.rowsRead,
      input.rowsValid ?? current.rowsValid,
      input.rowsInserted ?? current.rowsInserted,
      input.rowsUpdated ?? current.rowsUpdated,
      input.rowsIgnored ?? current.rowsIgnored,
      input.duplicateRecords ??
        current.duplicateRecords,
      input.failedRows ?? current.failedRows,
      input.ordersProcessed ??
        current.ordersProcessed,
      input.itemsProcessed ??
        current.itemsProcessed,
      input.warningsCount ??
        current.warningsCount,
      input.errorCode ?? current.errorCode,
      input.friendlyMessage ??
        current.friendlyMessage,
      sanitizeTechnicalMessage(
        input.technicalMessage ??
          current.technicalMessage,
      ),
      serializeSummary(
        input.summary ?? current.summary,
      ),
      input.operationId,
    );
}

function buildListWhereClause(
  request:
    OperationLogsListRequest,
): {
  sql:
    string;
  parameters:
    SqlParameter[];
} {
  const conditions:
  string[] = [];

  const parameters:
  SqlParameter[] = [];

  if (
    typeof request.projectId === 'number'
  ) {
    conditions.push(
      'project_id = ?',
    );
    parameters.push(
      request.projectId,
    );
  }

  if (request.status) {
    conditions.push(
      'status = ?',
    );
    parameters.push(
      request.status,
    );
  }

  if (request.operationType) {
    conditions.push(
      'operation_type = ?',
    );
    parameters.push(
      request.operationType,
    );
  }

  if (request.marketplace) {
    conditions.push(
      'marketplace = ?',
    );
    parameters.push(
      request.marketplace,
    );
  }

  if (request.reportType) {
    conditions.push(
      'report_type = ?',
    );
    parameters.push(
      request.reportType,
    );
  }

  if (request.periodStart) {
    conditions.push(
      'SUBSTR(started_at, 1, 10) >= ?',
    );
    parameters.push(
      request.periodStart,
    );
  }

  if (request.periodEnd) {
    conditions.push(
      'SUBSTR(started_at, 1, 10) <= ?',
    );
    parameters.push(
      request.periodEnd,
    );
  }

  return {
    sql:
      conditions.length > 0
        ? `WHERE ${conditions.join(' AND ')}`
        : '',
    parameters,
  };
}

export function listOperationLogsInDatabase(
  database:
    DatabaseSync,

  request:
    OperationLogsListRequest,
): OperationLogsListResponse {
  try {
    ensureOperationLogsSchema(
      database,
    );

    const page =
      normalizePage(
        request.page,
      );

    const pageSize =
      normalizePageSize(
        request.pageSize,
      );

    const whereClause =
      buildListWhereClause(
        request,
      );

    const sortColumn =
      getSortColumn(
        request.sortField,
      );

    const sortDirection =
      getSortDirection(
        request.sortDirection,
      );

    const totalRow =
      database
        .prepare(`
          SELECT COUNT(*) AS count
          FROM operation_logs
          ${whereClause.sql};
        `)
        .get(
          ...whereClause.parameters,
        ) as
        | CountRow
        | undefined;

    const rows =
      database
        .prepare(`
          SELECT *
          FROM operation_logs
          ${whereClause.sql}
          ORDER BY ${sortColumn} ${sortDirection}, id ${sortDirection}
          LIMIT ?
          OFFSET ?;
        `)
        .all(
          ...whereClause.parameters,
          pageSize,
          (
            page - 1
        ) * pageSize,
        ) as unknown as
        OperationLogRow[];

    return {
      logs:
        rows.map(
          convertRow,
        ),
      total:
        convertToNumber(
          totalRow?.count,
        ),
      page,
      pageSize,
    };
  } catch (error) {
    return {
      logs: [],
      total: 0,
      page: DEFAULT_PAGE,
      pageSize: DEFAULT_PAGE_SIZE,
      error:
        `Nao foi possivel consultar o historico. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getOperationLogDetailsInDatabase(
  database:
    DatabaseSync,

  operationId:
    string,
): OperationLogDetails | null {
  ensureOperationLogsSchema(
    database,
  );

  const row =
    database
      .prepare(`
        SELECT *
        FROM operation_logs
        WHERE operation_id = ?
        LIMIT 1;
      `)
      .get(
        operationId,
      ) as
      | OperationLogRow
      | undefined;

  return row
    ? convertRow(
      row,
    )
    : null;
}

export function getOperationLogDetailsResponseInDatabase(
  database:
    DatabaseSync,

  operationId:
    string,
): OperationLogDetailsResponse {
  const log =
    getOperationLogDetailsInDatabase(
      database,
      operationId,
    );

  if (!log) {
    return {
      log:
        null,
      error:
        'Registro de historico nao encontrado.',
    };
  }

  return {
    log,
  };
}

function createMetric(
  key:
    OperationLogComparisonMetric['key'],

  label:
    string,

  left:
    OperationLogDetails,

  right:
    OperationLogDetails,
): OperationLogComparisonMetric {
  const leftValue =
    left[key];
  const rightValue =
    right[key];

  const difference =
    typeof leftValue === 'number' &&
    typeof rightValue === 'number'
      ? rightValue - leftValue
      : null;

  return {
    key,
    label,
    left:
      typeof leftValue === 'number' ||
      typeof leftValue === 'string'
        ? leftValue
        : null,
    right:
      typeof rightValue === 'number' ||
      typeof rightValue === 'string'
        ? rightValue
        : null,
    difference,
  };
}

export function compareOperationLogsInDatabase(
  database:
    DatabaseSync,

  leftOperationId:
    string,

  rightOperationId:
    string,
): OperationLogComparisonResponse {
  const left =
    getOperationLogDetailsInDatabase(
      database,
      leftOperationId,
    );

  const right =
    getOperationLogDetailsInDatabase(
      database,
      rightOperationId,
    );

  if (!left || !right) {
    return {
      comparison:
        null,
      error:
        'Selecione duas execucoes existentes para comparar.',
    };
  }

  if (
    left.operationType !==
    right.operationType
  ) {
    return {
      comparison: {
        compatible:
          false,
        reason:
          'As execucoes selecionadas sao de tipos diferentes.',
        left,
        right,
        metrics: [],
      },
    };
  }

  const metrics = [
    createMetric('rowsRead', 'Linhas lidas', left, right),
    createMetric('rowsInserted', 'Linhas inseridas', left, right),
    createMetric('rowsIgnored', 'Linhas ignoradas', left, right),
    createMetric('duplicateRecords', 'Duplicidades', left, right),
    createMetric('failedRows', 'Falhas', left, right),
    createMetric('ordersProcessed', 'Pedidos', left, right),
    createMetric('itemsProcessed', 'Itens', left, right),
    createMetric('durationMs', 'Duracao', left, right),
    createMetric('status', 'Status', left, right),
  ];

  return {
    comparison: {
      compatible:
        true,
      reason:
        null,
      left,
      right,
      metrics,
    },
  };
}

export function createOperationDiagnosticInDatabase(
  database:
    DatabaseSync,

  operationId:
    string,
): OperationLogDiagnosticResponse {
  const log =
    getOperationLogDetailsInDatabase(
      database,
      operationId,
    );

  if (!log) {
    return {
      diagnostic:
        null,
      error:
        'Registro de historico nao encontrado.',
    };
  }

  const diagnostic = [
    'Kubo Analytics 1.0.0',
    `Execucao: ${log.startedAt}`,
    `ID: ${log.operationId}`,
    `Operacao: ${log.operationType}`,
    `Status: ${log.status}`,
    `DuracaoMs: ${log.durationMs ?? 'indisponivel'}`,
    `LinhasLidas: ${log.rowsRead}`,
    `LinhasInseridas: ${log.rowsInserted}`,
    `LinhasIgnoradas: ${log.rowsIgnored}`,
    `Duplicidades: ${log.duplicateRecords}`,
    `Falhas: ${log.failedRows}`,
    `Pedidos: ${log.ordersProcessed}`,
    `Itens: ${log.itemsProcessed}`,
    `CodigoErro: ${log.errorCode ?? 'nenhum'}`,
    `MensagemTecnica: ${
      sanitizeTechnicalMessage(
        log.technicalMessage,
      ) ?? 'nenhuma'
    }`,
  ].join('\n');

  return {
    diagnostic,
  };
}

export function markInterruptedOperationLogsInDatabase(
  database:
    DatabaseSync,

  now:
    Date = new Date(),
): number {
  ensureOperationLogsSchema(
    database,
  );

  const threshold =
    new Date(
      now.getTime() -
        RUNNING_OPERATION_TIMEOUT_MS,
    ).toISOString();

  // A running operation older than one hour cannot be an IPC call still
  // executing in this desktop app lifecycle, so it is treated as abandoned.
  const result =
    database
      .prepare(`
        UPDATE operation_logs
        SET
          status = 'interrupted',
          finished_at = ?,
          duration_ms = CAST(
            (
              JULIANDAY(?) -
              JULIANDAY(started_at)
            ) * 86400000
            AS INTEGER
          ),
          friendly_message = COALESCE(
            friendly_message,
            'Execucao interrompida antes da conclusao.'
          ),
          technical_message = COALESCE(
            technical_message,
            'Registro running antigo marcado como interrupted na inicializacao.'
          )
        WHERE
          status = 'running'
          AND started_at < ?;
      `)
      .run(
        now.toISOString(),
        now.toISOString(),
        threshold,
      );

  return convertToNumber(
    result.changes,
  );
}

export function createOperationLog(
  input:
    OperationLogStartInput,
): string {
  return createOperationLogInDatabase(
    getDatabase(),
    input,
  );
}

export function finishOperationLog(
  input:
    OperationLogFinishInput,
): void {
  finishOperationLogInDatabase(
    getDatabase(),
    input,
  );
}

export function listOperationLogs(
  request:
    OperationLogsListRequest,
): OperationLogsListResponse {
  return listOperationLogsInDatabase(
    getDatabase(),
    request,
  );
}

export function getOperationLogDetailsResponse(
  operationId:
    string,
): OperationLogDetailsResponse {
  return getOperationLogDetailsResponseInDatabase(
    getDatabase(),
    operationId,
  );
}

export function compareOperationLogs(
  leftOperationId:
    string,

  rightOperationId:
    string,
): OperationLogComparisonResponse {
  return compareOperationLogsInDatabase(
    getDatabase(),
    leftOperationId,
    rightOperationId,
  );
}

export function createOperationDiagnostic(
  operationId:
    string,
): OperationLogDiagnosticResponse {
  return createOperationDiagnosticInDatabase(
    getDatabase(),
    operationId,
  );
}
