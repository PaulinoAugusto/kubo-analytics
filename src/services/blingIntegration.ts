import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  BlingAuthenticationState,
  BlingDiagnostic,
  BlingIntegrationConfig,
  BlingIntegrationEnvironment,
  BlingQueueItem,
  BlingQueueStatus,
  BlingSourceAuthority,
  BlingSyncEntity,
  EnqueueBlingSyncRequest,
  EnqueueBlingSyncResponse,
  GetBlingConfigResponse,
  GetBlingDiagnosticResponse,
  RunBlingQueueRequest,
  RunBlingQueueResponse,
  SaveBlingConfigRequest,
  SaveBlingConfigResponse,
} from '../shared/bling';

import {
  getDatabase,
} from './database';
import {
  ensureBlingSchema,
} from './blingSchema';

interface ConfigRow {
  project_id: number | bigint | string;
  enabled: number | bigint | string;
  environment: string;
  account_id: string | null;
  authentication_state: string;
  last_sync_at: string | null;
  stock_authority: string;
  products_authority: string;
  costs_authority: string;
  orders_authority: string;
  dry_run: number | bigint | string;
  updated_at: string;
}

interface QueueRow {
  id: number | bigint | string;
  project_id: number | bigint | string;
  entity: string;
  action: string;
  idempotency_key: string;
  status: string;
  attempts: number | bigint | string;
  max_attempts: number | bigint | string;
  dry_run: number | bigint | string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

const ENVIRONMENTS:
readonly BlingIntegrationEnvironment[] = [
  'sandbox',
  'production',
];

const AUTH_STATES:
readonly BlingAuthenticationState[] = [
  'not_configured',
  'pending',
  'authenticated',
  'expired',
  'error',
];

const AUTHORITIES:
readonly BlingSourceAuthority[] = [
  'kubo',
  'bling',
  'manual',
];

const SYNC_ENTITIES:
readonly BlingSyncEntity[] = [
  'products',
  'stock',
  'orders',
  'costs',
  'suppliers',
  'documents',
];

const QUEUE_STATUSES:
readonly BlingQueueStatus[] = [
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled',
];

interface BlingClient {
  sync(
    item:
      BlingQueueItem,
  ): {
    ok: boolean;
    error?: string;
  };
}

class DisabledBlingClient implements BlingClient {
  sync(
    item:
      BlingQueueItem,
  ): {
    ok: boolean;
    error?: string;
  } {
    if (!item.dryRun) {
      return {
        ok:
          false,
        error:
          'Cliente real Bling indisponivel nesta versao.',
      };
    }

    return {
      ok:
        true,
    };
  }
}

function getErrorMessage(
  error:
    unknown,
): string {
  return error instanceof Error
    ? error.message
    : String(error);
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
    const parsed =
      Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function toBoolean(
  value:
    unknown,
): boolean {
  return convertToNumber(value) === 1;
}

function normalizeText(
  value:
    string | null | undefined,
): string | null {
  const normalized =
    value?.trim() ?? '';

  return normalized || null;
}

function requireProjectId(
  projectId:
    number,
): void {
  if (
    !Number.isInteger(projectId) ||
    projectId < 1
  ) {
    throw new Error(
      'O projeto informado e invalido.',
    );
  }
}

function ensureProjectExists(
  database:
    DatabaseSync,
  projectId:
    number,
): void {
  const row =
    database
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
        LIMIT 1;
      `)
      .get(projectId);

  if (!row) {
    throw new Error(
      `O projeto ${projectId} nao foi encontrado.`,
    );
  }
}

function normalizeEnvironment(
  value:
    string,
): BlingIntegrationEnvironment {
  if (
    ENVIRONMENTS.includes(
      value as BlingIntegrationEnvironment,
    )
  ) {
    return value as BlingIntegrationEnvironment;
  }

  throw new Error(
    'Ambiente Bling invalido.',
  );
}

function normalizeAuthority(
  value:
    string,
): BlingSourceAuthority {
  if (
    AUTHORITIES.includes(
      value as BlingSourceAuthority,
    )
  ) {
    return value as BlingSourceAuthority;
  }

  throw new Error(
    'Fonte principal invalida.',
  );
}

function normalizeEntity(
  value:
    string,
): BlingSyncEntity {
  if (
    SYNC_ENTITIES.includes(
      value as BlingSyncEntity,
    )
  ) {
    return value as BlingSyncEntity;
  }

  throw new Error(
    'Entidade de sincronizacao invalida.',
  );
}

function convertConfigRow(
  row:
    ConfigRow,
): BlingIntegrationConfig {
  return {
    projectId:
      convertToNumber(row.project_id),
    enabled:
      toBoolean(row.enabled),
    environment:
      normalizeEnvironment(row.environment),
    accountId:
      row.account_id,
    authenticationState:
      AUTH_STATES.includes(row.authentication_state as BlingAuthenticationState)
        ? row.authentication_state as BlingAuthenticationState
        : 'error',
    lastSyncAt:
      row.last_sync_at,
    stockAuthority:
      normalizeAuthority(row.stock_authority),
    productsAuthority:
      normalizeAuthority(row.products_authority),
    costsAuthority:
      normalizeAuthority(row.costs_authority),
    ordersAuthority:
      normalizeAuthority(row.orders_authority),
    dryRun:
      toBoolean(row.dry_run),
    updatedAt:
      row.updated_at,
  };
}

function convertQueueRow(
  row:
    QueueRow,
): BlingQueueItem {
  return {
    id:
      convertToNumber(row.id),
    projectId:
      convertToNumber(row.project_id),
    entity:
      normalizeEntity(row.entity),
    action:
      row.action,
    idempotencyKey:
      row.idempotency_key,
    status:
      QUEUE_STATUSES.includes(row.status as BlingQueueStatus)
        ? row.status as BlingQueueStatus
        : 'failed',
    attempts:
      convertToNumber(row.attempts),
    maxAttempts:
      convertToNumber(row.max_attempts),
    dryRun:
      toBoolean(row.dry_run),
    lastError:
      row.last_error,
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function ensureDefaultConfig(
  database:
    DatabaseSync,
  projectId:
    number,
): BlingIntegrationConfig {
  ensureBlingSchema(database);
  ensureProjectExists(database, projectId);

  const existing =
    database
      .prepare(`
        SELECT *
        FROM bling_integration_config
        WHERE project_id = ?
        LIMIT 1;
      `)
      .get(projectId) as
      | ConfigRow
      | undefined;

  if (existing) {
    return convertConfigRow(existing);
  }

  const now =
    new Date().toISOString();

  database
    .prepare(`
      INSERT INTO bling_integration_config (
        project_id,
        enabled,
        environment,
        authentication_state,
        stock_authority,
        products_authority,
        costs_authority,
        orders_authority,
        dry_run,
        updated_at
      )
      VALUES (
        ?,
        0,
        'sandbox',
        'not_configured',
        'kubo',
        'kubo',
        'kubo',
        'kubo',
        1,
        ?
      );
    `)
    .run(projectId, now);

  return ensureDefaultConfig(
    database,
    projectId,
  );
}

function getQueueItemById(
  database:
    DatabaseSync,
  id:
    number,
): BlingQueueItem | null {
  const row =
    database
      .prepare(`
        SELECT *
        FROM bling_sync_queue
        WHERE id = ?
        LIMIT 1;
      `)
      .get(id) as
      | QueueRow
      | undefined;

  return row
    ? convertQueueRow(row)
    : null;
}

export function getBlingConfigInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
): GetBlingConfigResponse {
  try {
    requireProjectId(projectId);

    return {
      config:
        ensureDefaultConfig(
          database,
          projectId,
        ),
    };
  } catch (error) {
    return {
      config:
        null,
      error:
        `Nao foi possivel consultar Bling. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function saveBlingConfigInDatabase(
  database:
    DatabaseSync,
  request:
    SaveBlingConfigRequest,
): SaveBlingConfigResponse {
  try {
    ensureBlingSchema(database);
    requireProjectId(request.projectId);
    ensureProjectExists(database, request.projectId);

    const environment =
      normalizeEnvironment(request.environment);
    const stockAuthority =
      normalizeAuthority(request.stockAuthority);
    const productsAuthority =
      normalizeAuthority(request.productsAuthority);
    const costsAuthority =
      normalizeAuthority(request.costsAuthority);
    const ordersAuthority =
      normalizeAuthority(request.ordersAuthority);
    const accountId =
      normalizeText(request.accountId);
    const now =
      new Date().toISOString();

    database
      .prepare(`
        INSERT INTO bling_integration_config (
          project_id,
          enabled,
          environment,
          account_id,
          authentication_state,
          stock_authority,
          products_authority,
          costs_authority,
          orders_authority,
          dry_run,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (project_id)
        DO UPDATE SET
          enabled = excluded.enabled,
          environment = excluded.environment,
          account_id = excluded.account_id,
          authentication_state = excluded.authentication_state,
          stock_authority = excluded.stock_authority,
          products_authority = excluded.products_authority,
          costs_authority = excluded.costs_authority,
          orders_authority = excluded.orders_authority,
          dry_run = excluded.dry_run,
          updated_at = excluded.updated_at;
      `)
      .run(
        request.projectId,
        request.enabled ? 1 : 0,
        environment,
        accountId,
        request.enabled && accountId
          ? 'pending'
          : 'not_configured',
        stockAuthority,
        productsAuthority,
        costsAuthority,
        ordersAuthority,
        request.dryRun ? 1 : 0,
        now,
      );

    return getBlingConfigInDatabase(
      database,
      request.projectId,
    );
  } catch (error) {
    return {
      config:
        null,
      error:
        `Nao foi possivel salvar Bling. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function enqueueBlingSyncInDatabase(
  database:
    DatabaseSync,
  request:
    EnqueueBlingSyncRequest,
): EnqueueBlingSyncResponse {
  try {
    ensureBlingSchema(database);
    const config =
      ensureDefaultConfig(
        database,
        request.projectId,
      );
    const entity =
      normalizeEntity(request.entity);
    const action =
      normalizeText(request.action);
    const idempotencyKey =
      normalizeText(request.idempotencyKey);

    if (!action || !idempotencyKey) {
      throw new Error(
        'Acao e idempotencyKey sao obrigatorios.',
      );
    }

    const existing =
      database
        .prepare(`
          SELECT *
          FROM bling_sync_queue
          WHERE project_id = ?
            AND idempotency_key = ?
          LIMIT 1;
        `)
        .get(
          request.projectId,
          idempotencyKey,
        ) as
        | QueueRow
        | undefined;

    if (existing) {
      return {
        item:
          convertQueueRow(existing),
        duplicate:
          true,
      };
    }

    const now =
      new Date().toISOString();
    const result =
      database
        .prepare(`
          INSERT INTO bling_sync_queue (
            project_id,
            entity,
            action,
            idempotency_key,
            status,
            attempts,
            max_attempts,
            dry_run,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, 'pending', 0, 3, ?, ?, ?);
        `)
        .run(
          request.projectId,
          entity,
          action,
          idempotencyKey,
          (request.dryRun ?? config.dryRun) ? 1 : 0,
          now,
          now,
        );

    return {
      item:
        getQueueItemById(
          database,
          Number(result.lastInsertRowid),
        ),
      duplicate:
        false,
    };
  } catch (error) {
    return {
      item:
        null,
      duplicate:
        false,
      error:
        `Nao foi possivel enfileirar Bling. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function runBlingQueueInDatabase(
  database:
    DatabaseSync,
  request:
    RunBlingQueueRequest,
  client:
    BlingClient = new DisabledBlingClient(),
): RunBlingQueueResponse {
  try {
    ensureBlingSchema(database);
    const config =
      ensureDefaultConfig(
        database,
        request.projectId,
      );

    if (!config.enabled) {
      return {
        processed:
          0,
        completed:
          0,
        failed:
          0,
        items:
          [],
        error:
          'Integracao Bling desabilitada por configuracao.',
      };
    }

    const limit =
      Math.max(
        1,
        Math.min(request.limit ?? 10, 50),
      );
    const rows =
      database
        .prepare(`
          SELECT *
          FROM bling_sync_queue
          WHERE project_id = ?
            AND status IN ('pending', 'failed')
            AND attempts < max_attempts
          ORDER BY created_at ASC, id ASC
          LIMIT ?;
        `)
        .all(
          request.projectId,
          limit,
        ) as unknown as QueueRow[];

    const processedItems:
    BlingQueueItem[] = [];
    let completed = 0;
    let failed = 0;

    rows.forEach((row) => {
      const item =
        convertQueueRow(row);
      const now =
        new Date().toISOString();
      const nextAttempts =
        item.attempts + 1;

      database
        .prepare(`
          UPDATE bling_sync_queue
          SET
            status = 'running',
            attempts = ?,
            updated_at = ?
          WHERE id = ?;
        `)
        .run(nextAttempts, now, item.id);

      const result =
        client.sync({
          ...item,
          attempts:
            nextAttempts,
        });
      const finalStatus:
      BlingQueueStatus =
        result.ok
          ? 'completed'
          : 'failed';

      if (result.ok) {
        completed += 1;
      } else {
        failed += 1;
      }

      database
        .prepare(`
          UPDATE bling_sync_queue
          SET
            status = ?,
            last_error = ?,
            updated_at = ?
          WHERE id = ?;
        `)
        .run(
          finalStatus,
          result.error ?? null,
          new Date().toISOString(),
          item.id,
        );

      const refreshed =
        getQueueItemById(
          database,
          item.id,
        );

      if (refreshed) {
        processedItems.push(refreshed);
      }
    });

    if (completed > 0) {
      database
        .prepare(`
          UPDATE bling_integration_config
          SET last_sync_at = ?, updated_at = ?
          WHERE project_id = ?;
        `)
        .run(
          new Date().toISOString(),
          new Date().toISOString(),
          request.projectId,
        );
    }

    return {
      processed:
        processedItems.length,
      completed,
      failed,
      items:
        processedItems,
    };
  } catch (error) {
    return {
      processed:
        0,
      completed:
        0,
      failed:
        0,
      items:
        [],
      error:
        `Nao foi possivel executar fila Bling. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getBlingDiagnosticInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
): GetBlingDiagnosticResponse {
  try {
    const config =
      ensureDefaultConfig(
        database,
        projectId,
      );
    const counts =
      database
        .prepare(`
          SELECT
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count
          FROM bling_sync_queue
          WHERE project_id = ?;
        `)
        .get(projectId) as
        | {
            pending_count: number | bigint | string | null;
            failed_count: number | bigint | string | null;
          }
        | undefined;

    const warnings:
    string[] = [];

    if (!config.enabled) {
      warnings.push(
        'Integracao desabilitada por padrao.',
      );
    }

    if (config.authenticationState !== 'authenticated') {
      warnings.push(
        'OAuth real ainda nao configurado; tokens nao sao armazenados no banco.',
      );
    }

    if (!config.dryRun) {
      warnings.push(
        'Dry-run desligado, mas cliente real ainda nao foi implementado.',
      );
    }

    const diagnostic:
    BlingDiagnostic = {
      enabled:
        config.enabled,
      environment:
        config.environment,
      authenticationState:
        config.authenticationState,
      accountConfigured:
        config.accountId !== null,
      dryRun:
        config.dryRun,
      pendingQueueItems:
        convertToNumber(counts?.pending_count),
      failedQueueItems:
        convertToNumber(counts?.failed_count),
      lastSyncAt:
        config.lastSyncAt,
      warnings,
    };

    return {
      diagnostic,
    };
  } catch (error) {
    return {
      diagnostic:
        null,
      error:
        `Nao foi possivel diagnosticar Bling. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getBlingConfig(
  request:
    { projectId: number },
): GetBlingConfigResponse {
  return getBlingConfigInDatabase(
    getDatabase(),
    request.projectId,
  );
}

export function saveBlingConfig(
  request:
    SaveBlingConfigRequest,
): SaveBlingConfigResponse {
  return saveBlingConfigInDatabase(
    getDatabase(),
    request,
  );
}

export function enqueueBlingSync(
  request:
    EnqueueBlingSyncRequest,
): EnqueueBlingSyncResponse {
  return enqueueBlingSyncInDatabase(
    getDatabase(),
    request,
  );
}

export function runBlingQueue(
  request:
    RunBlingQueueRequest,
): RunBlingQueueResponse {
  return runBlingQueueInDatabase(
    getDatabase(),
    request,
  );
}

export function getBlingDiagnostic(
  request:
    { projectId: number },
): GetBlingDiagnosticResponse {
  return getBlingDiagnosticInDatabase(
    getDatabase(),
    request.projectId,
  );
}
