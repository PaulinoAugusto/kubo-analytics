import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  AppLogLevel,
  AppMarketplace,
  AppUpdateChannel,
  GetOperationalSettingsResponse,
  OperationalSettings,
  RestoreOperationalSettingsRequest,
  RestoreOperationalSettingsResponse,
  SaveOperationalSettingsRequest,
  SaveOperationalSettingsResponse,
} from '../shared/settings';

import {
  getDatabase,
} from './database';
import {
  ensureSettingsSchema,
} from './settingsSchema';

interface SettingsRow {
  project_id:
    number | bigint | string;
  version:
    number | bigint | string;
  settings_json:
    string;
  updated_at:
    string;
}

const SETTINGS_VERSION =
  1;

const DEFAULT_SETTINGS:
Omit<
  OperationalSettings,
  'projectId' | 'updatedAt'
> = {
  version:
    SETTINGS_VERSION,
  currency:
    'BRL',
  locale:
    'pt-BR',
  dateFormat:
    'dd/MM/yyyy',
  lowMarginThreshold:
    0.12,
  criticalMarginThreshold:
    0,
  lowCoverageDays:
    14,
  excessiveCoverageDays:
    120,
  defaultSafetyStock:
    0,
  salesAveragePeriodDays:
    30,
  allowNegativeStock:
    false,
  backupRetentionCount:
    10,
  defaultExportFolder:
    null,
  defaultMarketplace:
    'shopee',
  autoUpdateEnabled:
    false,
  updateChannel:
    'stable',
  logLevel:
    'info',
  localDiagnosticsEnabled:
    true,
  restartRequired:
    false,
};

const LOG_LEVELS:
readonly AppLogLevel[] = [
  'error',
  'warn',
  'info',
  'debug',
];

const UPDATE_CHANNELS:
readonly AppUpdateChannel[] = [
  'stable',
  'beta',
];

const MARKETPLACES:
readonly AppMarketplace[] = [
  'shopee',
  'tiktok',
  'consolidated',
];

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

function requireProject(
  database:
    DatabaseSync,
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

function createDefaultSettings(
  projectId:
    number,
  updatedAt:
    string,
): OperationalSettings {
  return {
    projectId,
    ...DEFAULT_SETTINGS,
    updatedAt,
  };
}

function normalizeFolder(
  value:
    unknown,
): string | null {
  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new Error(
      'Pasta de exportacao invalida.',
    );
  }

  const trimmed =
    value.trim();

  return trimmed || null;
}

function validateNumber(
  value:
    unknown,
  label:
    string,
  minimum:
    number,
  maximum:
    number,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new Error(
      `${label} invalido.`,
    );
  }

  return value;
}

function validateSettings(
  settings:
    OperationalSettings,
): OperationalSettings {
  if (
    settings.currency !== 'BRL' ||
    settings.locale !== 'pt-BR' ||
    settings.dateFormat !== 'dd/MM/yyyy'
  ) {
    throw new Error(
      'Moeda, localidade ou formato de data invalidos.',
    );
  }

  if (!MARKETPLACES.includes(settings.defaultMarketplace)) {
    throw new Error(
      'Marketplace padrao invalido.',
    );
  }

  if (!UPDATE_CHANNELS.includes(settings.updateChannel)) {
    throw new Error(
      'Canal de atualizacao invalido.',
    );
  }

  if (!LOG_LEVELS.includes(settings.logLevel)) {
    throw new Error(
      'Nivel de log invalido.',
    );
  }

  return {
    ...settings,
    lowMarginThreshold:
      validateNumber(settings.lowMarginThreshold, 'Limite de margem baixa', -1, 1),
    criticalMarginThreshold:
      validateNumber(settings.criticalMarginThreshold, 'Limite de margem critica', -1, 1),
    lowCoverageDays:
      validateNumber(settings.lowCoverageDays, 'Limite de cobertura baixa', 0, 3650),
    excessiveCoverageDays:
      validateNumber(settings.excessiveCoverageDays, 'Limite de cobertura excessiva', 1, 3650),
    defaultSafetyStock:
      validateNumber(settings.defaultSafetyStock, 'Estoque de seguranca padrao', 0, 1000000),
    salesAveragePeriodDays:
      Math.round(validateNumber(settings.salesAveragePeriodDays, 'Periodo de media de vendas', 1, 3650)),
    backupRetentionCount:
      Math.round(validateNumber(settings.backupRetentionCount, 'Quantidade de backups', 1, 1000)),
    defaultExportFolder:
      normalizeFolder(settings.defaultExportFolder),
  };
}

function convertRow(
  row:
    SettingsRow,
): OperationalSettings {
  const parsed =
    JSON.parse(row.settings_json) as OperationalSettings;

  return validateSettings({
    ...createDefaultSettings(
      convertToNumber(row.project_id),
      row.updated_at,
    ),
    ...parsed,
    projectId:
      convertToNumber(row.project_id),
    version:
      convertToNumber(row.version),
    updatedAt:
      row.updated_at,
  });
}

function serializeSettings(
  settings:
    OperationalSettings,
): string {
  const serializable:
  Omit<
    OperationalSettings,
    'projectId' | 'updatedAt'
  > = {
    version:
      settings.version,
    currency:
      settings.currency,
    locale:
      settings.locale,
    dateFormat:
      settings.dateFormat,
    lowMarginThreshold:
      settings.lowMarginThreshold,
    criticalMarginThreshold:
      settings.criticalMarginThreshold,
    lowCoverageDays:
      settings.lowCoverageDays,
    excessiveCoverageDays:
      settings.excessiveCoverageDays,
    defaultSafetyStock:
      settings.defaultSafetyStock,
    salesAveragePeriodDays:
      settings.salesAveragePeriodDays,
    allowNegativeStock:
      settings.allowNegativeStock,
    backupRetentionCount:
      settings.backupRetentionCount,
    defaultExportFolder:
      settings.defaultExportFolder,
    defaultMarketplace:
      settings.defaultMarketplace,
    autoUpdateEnabled:
      settings.autoUpdateEnabled,
    updateChannel:
      settings.updateChannel,
    logLevel:
      settings.logLevel,
    localDiagnosticsEnabled:
      settings.localDiagnosticsEnabled,
    restartRequired:
      settings.restartRequired,
  };

  return JSON.stringify(
    serializable,
  );
}

function saveSettingsRow(
  database:
    DatabaseSync,
  settings:
    OperationalSettings,
  action:
    string,
  changedKeys:
    string[],
): OperationalSettings {
  const validated =
    validateSettings(settings);

  database.exec('BEGIN;');

  try {
    database
      .prepare(`
        INSERT INTO operational_settings (
          project_id,
          version,
          settings_json,
          updated_at
        )
        VALUES (?, ?, ?, ?)
        ON CONFLICT (project_id)
        DO UPDATE SET
          version = excluded.version,
          settings_json = excluded.settings_json,
          updated_at = excluded.updated_at;
      `)
      .run(
        validated.projectId,
        validated.version,
        serializeSettings(validated),
        validated.updatedAt,
      );

    database
      .prepare(`
        INSERT INTO operational_settings_audit_logs (
          project_id,
          action,
          changed_keys_json,
          created_at
        )
        VALUES (?, ?, ?, ?);
      `)
      .run(
        validated.projectId,
        action,
        JSON.stringify(changedKeys),
        validated.updatedAt,
      );

    database.exec('COMMIT;');
  } catch (error) {
    database.exec('ROLLBACK;');
    throw error;
  }

  return validated;
}

export function getOperationalSettingsInDatabase(
  database:
    DatabaseSync,
  projectId:
    number,
): GetOperationalSettingsResponse {
  try {
    ensureSettingsSchema(database);
    requireProject(database, projectId);

    const row =
      database
        .prepare(`
          SELECT *
          FROM operational_settings
          WHERE project_id = ?
          LIMIT 1;
        `)
        .get(projectId) as
        | SettingsRow
        | undefined;

    if (row) {
      return {
        settings:
          convertRow(row),
      };
    }

    const now =
      new Date().toISOString();
    const settings =
      saveSettingsRow(
        database,
        createDefaultSettings(
          projectId,
          now,
        ),
        'create_defaults',
        Object.keys(DEFAULT_SETTINGS),
      );

    return {
      settings,
    };
  } catch (error) {
    return {
      settings:
        null,
      error:
        `Nao foi possivel consultar configuracoes. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function saveOperationalSettingsInDatabase(
  database:
    DatabaseSync,
  request:
    SaveOperationalSettingsRequest,
): SaveOperationalSettingsResponse {
  try {
    const current =
      getOperationalSettingsInDatabase(
        database,
        request.projectId,
      ).settings;

    if (!current) {
      throw new Error(
        'Configuracoes atuais indisponiveis.',
      );
    }

    const patch = {
      ...request.patch,
      defaultExportFolder:
        request.patch.defaultExportFolder === undefined
          ? current.defaultExportFolder
          : normalizeFolder(request.patch.defaultExportFolder),
    };
    const restartKeys = [
      'locale',
      'dateFormat',
      'currency',
      'logLevel',
    ];
    const changedKeys =
      Object.keys(patch).filter(
        (key) =>
          (patch as Record<string, unknown>)[key] !==
          (current as unknown as Record<string, unknown>)[key],
      );
    const restartRequired =
      changedKeys.some(
        (key) =>
          restartKeys.includes(key),
      );
    const now =
      new Date().toISOString();
    const nextSettings =
      saveSettingsRow(
        database,
        {
          ...current,
          ...patch,
          version:
            SETTINGS_VERSION,
          restartRequired,
          updatedAt:
            now,
        },
        'update',
        changedKeys,
      );

    return {
      settings:
        nextSettings,
      restartRequired,
    };
  } catch (error) {
    return {
      settings:
        null,
      restartRequired:
        false,
      error:
        `Nao foi possivel salvar configuracoes. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function restoreOperationalSettingsInDatabase(
  database:
    DatabaseSync,
  request:
    RestoreOperationalSettingsRequest,
): RestoreOperationalSettingsResponse {
  try {
    ensureSettingsSchema(database);
    requireProject(database, request.projectId);

    const now =
      new Date().toISOString();
    const settings =
      saveSettingsRow(
        database,
        createDefaultSettings(
          request.projectId,
          now,
        ),
        'restore_defaults',
        Object.keys(DEFAULT_SETTINGS),
      );

    return {
      settings,
      restartRequired:
        true,
    };
  } catch (error) {
    return {
      settings:
        null,
      restartRequired:
        false,
      error:
        `Nao foi possivel restaurar configuracoes. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function getOperationalSettings(
  request:
    { projectId: number },
): GetOperationalSettingsResponse {
  return getOperationalSettingsInDatabase(
    getDatabase(),
    request.projectId,
  );
}

export function saveOperationalSettings(
  request:
    SaveOperationalSettingsRequest,
): SaveOperationalSettingsResponse {
  return saveOperationalSettingsInDatabase(
    getDatabase(),
    request,
  );
}

export function restoreOperationalSettings(
  request:
    RestoreOperationalSettingsRequest,
): RestoreOperationalSettingsResponse {
  return restoreOperationalSettingsInDatabase(
    getDatabase(),
    request,
  );
}
