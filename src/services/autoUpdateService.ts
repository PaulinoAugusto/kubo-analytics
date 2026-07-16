import type {
  DatabaseSync,
} from 'node:sqlite';

import packageJson from '../../package.json';
import type {
  AutoUpdateHistoryItem,
  AutoUpdateState,
  AutoUpdateStatus,
  CheckForUpdateRequest,
  CheckForUpdateResponse,
  GetAutoUpdateStatusResponse,
} from '../shared/autoUpdate';
import {
  getDatabase,
} from './database';
import {
  ensureAutoUpdateSchema,
} from './autoUpdateSchema';
import {
  getOperationalSettingsInDatabase,
} from './settingsService';

interface HistoryRow {
  id:
    number | bigint | string;
  action:
    string;
  state:
    AutoUpdateState;
  message:
    string | null;
  created_at:
    string;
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

function validateUpdateUrl(
  value:
    string | null | undefined,
): string | null {
  const normalized =
    value?.trim() ?? '';

  if (!normalized) {
    return null;
  }

  let parsed:
  URL;

  try {
    parsed =
      new URL(normalized);
  } catch {
    throw new Error(
      'URL de atualizacao invalida.',
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(
      'A URL de atualizacao deve usar HTTPS.',
    );
  }

  return parsed.toString();
}

function addHistory(
  database:
    DatabaseSync,
  projectId:
    number,
  action:
    string,
  state:
    AutoUpdateState,
  message:
    string | null,
): void {
  ensureAutoUpdateSchema(database);
  database
    .prepare(`
      INSERT INTO auto_update_history (
        project_id,
        action,
        state,
        message,
        created_at
      )
      VALUES (?, ?, ?, ?, ?);
    `)
    .run(
      projectId,
      action,
      state,
      message,
      new Date().toISOString(),
    );
}

function getHistory(
  database:
    DatabaseSync,
  projectId:
    number,
): AutoUpdateHistoryItem[] {
  const rows =
    database
      .prepare(`
        SELECT id, action, state, message, created_at
        FROM auto_update_history
        WHERE project_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT 10;
      `)
      .all(projectId) as unknown as HistoryRow[];

  return rows.map(
    (row) => ({
      id:
        convertToNumber(row.id),
      action:
        row.action,
      state:
        row.state,
      message:
        row.message,
      createdAt:
        row.created_at,
    }),
  );
}

function buildStatus(
  database:
    DatabaseSync,
  projectId:
    number,
  updateUrl:
    string | null,
  stateOverride?:
    AutoUpdateState,
  message:
    string | null = null,
): AutoUpdateStatus {
  const settings =
    getOperationalSettingsInDatabase(
      database,
      projectId,
    ).settings;

  if (!settings) {
    throw new Error(
      'Configuracoes operacionais indisponiveis.',
    );
  }

  const enabled =
    settings.autoUpdateEnabled;
  const state:
  AutoUpdateState =
    stateOverride ??
    (
      !enabled
        ? 'disabled'
        : updateUrl
          ? 'idle'
          : 'unavailable'
    );

  return {
    enabled,
    state,
    installedVersion:
      packageJson.version,
    availableVersion:
      null,
    updateUrl,
    channel:
      settings.updateChannel,
    progress:
      null,
    error:
      state === 'error'
        ? message
        : null,
    lastCheckedAt:
      getHistory(
        database,
        projectId,
      )[0]?.createdAt ?? null,
    history:
      getHistory(
        database,
        projectId,
      ),
  };
}

export function getAutoUpdateStatusInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
): GetAutoUpdateStatusResponse {
  try {
    ensureAutoUpdateSchema(database);

    return {
      status:
        buildStatus(
          database,
          projectId,
          null,
        ),
    };
  } catch (error) {
    return {
      status:
        null,
      error:
        `Nao foi possivel consultar atualizacao. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function checkForUpdateInDatabase(
  database:
    DatabaseSync,
  request:
    CheckForUpdateRequest,
): CheckForUpdateResponse {
  try {
    ensureAutoUpdateSchema(database);
    const updateUrl =
      validateUpdateUrl(
        request.updateUrl,
      );
    const settings =
      getOperationalSettingsInDatabase(
        database,
        request.projectId,
      ).settings;

    if (!settings?.autoUpdateEnabled) {
      addHistory(
        database,
        request.projectId,
        'manual_check',
        'disabled',
        'Atualizacao desabilitada por configuracao.',
      );

      return {
        status:
          buildStatus(
            database,
            request.projectId,
            updateUrl,
            'disabled',
          ),
      };
    }

    if (!updateUrl) {
      addHistory(
        database,
        request.projectId,
        'manual_check',
        'unavailable',
        'URL de atualizacao nao configurada.',
      );

      return {
        status:
          buildStatus(
            database,
            request.projectId,
            null,
            'unavailable',
          ),
      };
    }

    addHistory(
      database,
      request.projectId,
      'manual_check',
      'unavailable',
      'Cliente real de atualizacao ainda nao configurado.',
    );

    return {
      status:
        buildStatus(
          database,
          request.projectId,
          updateUrl,
          'unavailable',
        ),
    };
  } catch (error) {
    const message =
      getErrorMessage(error);

    try {
      addHistory(
        database,
        request.projectId,
        'manual_check',
        'error',
        message,
      );
    } catch {
      // Ignora falha secundaria de historico para preservar o erro original.
    }

    return {
      status:
        null,
      error:
        `Nao foi possivel verificar atualizacao. Detalhe: ${message}`,
    };
  }
}

export function getAutoUpdateStatus(
  request:
    { projectId: number },
): GetAutoUpdateStatusResponse {
  return getAutoUpdateStatusInDatabase(
    getDatabase(),
    request.projectId,
  );
}

export function checkForUpdate(
  request:
    CheckForUpdateRequest,
): CheckForUpdateResponse {
  return checkForUpdateInDatabase(
    getDatabase(),
    request,
  );
}
