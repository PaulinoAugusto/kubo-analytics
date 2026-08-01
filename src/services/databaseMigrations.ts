import type {
  DatabaseSync,
} from 'node:sqlite';

import {
  createDatabaseBackupInDatabase,
} from './databaseBackup';
import {
  ensureCostsSchema,
} from './costsSchema';
import {
  ensureOperationLogsSchema,
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';

export const CURRENT_DATABASE_SCHEMA_VERSION =
  3;

export class NewerDatabaseSchemaError
  extends Error {
  constructor(
    schemaVersion:
      number,
  ) {
    super(
      `Este banco usa schema ${schemaVersion}, mais novo que o aplicativo suporta (${CURRENT_DATABASE_SCHEMA_VERSION}). Abra com uma versao mais recente do Kubo Analytics.`,
    );
    this.name =
      'NewerDatabaseSchemaError';
  }
}

interface CountRow {
  count:
    number | bigint | string;
}

interface MetadataRow {
  value:
    string;
}

export interface DatabaseMigration {
  version:
    number;
  name:
    string;
  up: (
    database:
      DatabaseSync,
  ) => void;
}

export interface ApplyDatabaseMigrationsOptions {
  database:
    DatabaseSync;
  databaseFilePath:
    string;
  backupsDirectory:
    string;
  isNewDatabase:
    boolean;
  migrations?:
    DatabaseMigration[];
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

    if (
      Number.isFinite(
        parsedValue,
      )
    ) {
      return parsedValue;
    }
  }

  return 0;
}

function tableExists(
  database:
    DatabaseSync,
  tableName:
    string,
): boolean {
  const row =
    database
      .prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
          AND name = ?
        LIMIT 1;
      `)
      .get(
        tableName,
      );

  return Boolean(
    row,
  );
}

function databaseHasUserData(
  database:
    DatabaseSync,
): boolean {
  const row =
    database
      .prepare(`
        SELECT COUNT(*) AS count
        FROM sqlite_master
        WHERE type = 'table'
          AND name NOT LIKE 'sqlite_%';
      `)
      .get() as
      | CountRow
      | undefined;

  return convertToNumber(
    row?.count,
  ) > 0;
}

function ensureAppMetadataTable(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function ensureMigrationTable(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);
}

export function getSchemaVersionInDatabase(
  database:
    DatabaseSync,
): number {
  if (
    !tableExists(
      database,
      'app_metadata',
    )
  ) {
    return 0;
  }

  const row =
    database
      .prepare(`
        SELECT value
        FROM app_metadata
        WHERE key = 'schema_version'
        LIMIT 1;
      `)
      .get() as
      | MetadataRow
      | undefined;

  return convertToNumber(
    row?.value,
  );
}

function saveSchemaVersion(
  database:
    DatabaseSync,
  version:
    number,
): void {
  database
    .prepare(`
      INSERT INTO app_metadata (
        key,
        value,
        updated_at
      )
      VALUES (
        'schema_version',
        ?,
        ?
      )
      ON CONFLICT (key)
      DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at;
    `)
    .run(
      String(version),
      new Date().toISOString(),
    );
}

function recordMigration(
  database:
    DatabaseSync,
  migration:
    DatabaseMigration,
): void {
  database
    .prepare(`
      INSERT INTO schema_migrations (
        version,
        name,
        applied_at
      )
      VALUES (
        ?,
        ?,
        ?
      )
      ON CONFLICT (version)
      DO NOTHING;
    `)
    .run(
      migration.version,
      migration.name,
      new Date().toISOString(),
    );
}

function createCoreSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      marketplace TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS import_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      original_file_path TEXT NOT NULL,
      file_extension TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      marketplace TEXT NOT NULL,
      report_type TEXT NOT NULL,
      status TEXT NOT NULL,
      imported_at TEXT NOT NULL,
      source_content_hash TEXT,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS import_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      sheet_name TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      column_count INTEGER NOT NULL,
      identification_confidence REAL NOT NULL,

      FOREIGN KEY (import_batch_id)
      REFERENCES import_batches (id)
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS shopee_balance_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      source_row_number INTEGER NOT NULL,
      transaction_date TEXT,
      transaction_type TEXT NOT NULL,
      description TEXT NOT NULL,
      order_id TEXT,
      direction TEXT NOT NULL,
      amount REAL,
      status TEXT NOT NULL,
      status_label TEXT NOT NULL,
      balance_after REAL,
      raw_json TEXT NOT NULL,
      created_at TEXT NOT NULL,

      FOREIGN KEY (import_batch_id)
      REFERENCES import_batches (id)
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_import_batches_project_id
      ON import_batches (project_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_import_batch_id
      ON shopee_balance_transactions (import_batch_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_date
      ON shopee_balance_transactions (transaction_date);
    CREATE INDEX IF NOT EXISTS idx_transactions_order_id
      ON shopee_balance_transactions (order_id);
  `);
}

function ensureDefaultProject(
  database:
    DatabaseSync,
): void {
  const existingProject =
    database
      .prepare(`
        SELECT id
        FROM projects
        ORDER BY id
        LIMIT 1;
      `)
      .get();

  if (existingProject) {
    return;
  }

  const now =
    new Date().toISOString();

  database
    .prepare(`
      INSERT INTO projects (
        name,
        marketplace,
        created_at,
        updated_at
      )
      VALUES (
        ?,
        ?,
        ?,
        ?
      );
    `)
    .run(
      'Kubo Store',
      'shopee',
      now,
      now,
    );
}

export const DEFAULT_DATABASE_MIGRATIONS:
DatabaseMigration[] = [
  {
    version:
      1,
    name:
      'core_schema',
    up:
      createCoreSchema,
  },
  {
    version:
      2,
    name:
      'costs_schema',
    up:
      ensureCostsSchema,
  },
  {
    version:
      3,
    name:
      'orders_and_operation_logs_schema',
    up:
      (database) => {
        ensureShopeeOrdersSchema(
          database,
        );
        ensureOperationLogsSchema(
          database,
        );
      },
  },
];

function getPendingMigrations(
  schemaVersion:
    number,
  migrations:
    DatabaseMigration[],
): DatabaseMigration[] {
  const pending:
    DatabaseMigration[] = [];

  for (
    let version =
      schemaVersion + 1;
    version <=
      CURRENT_DATABASE_SCHEMA_VERSION;
    version += 1
  ) {
    const migration =
      migrations.find(
        (candidate) =>
          candidate.version ===
          version,
      );

    if (!migration) {
      throw new Error(
        `Migracao ${version} nao foi encontrada.`,
      );
    }

    pending.push(
      migration,
    );
  }

  return pending;
}

export function applyDatabaseMigrations(
  options:
    ApplyDatabaseMigrationsOptions,
): number {
  const {
    database,
    databaseFilePath,
    backupsDirectory,
    isNewDatabase,
    migrations =
      DEFAULT_DATABASE_MIGRATIONS,
  } = options;

  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
  `);

  const hadUserDataBeforeMigration =
    databaseHasUserData(
      database,
    );

  ensureAppMetadataTable(
    database,
  );
  ensureMigrationTable(
    database,
  );
  ensureOperationLogsSchema(
    database,
  );

  const initialSchemaVersion =
    getSchemaVersionInDatabase(
      database,
    );

  if (
    initialSchemaVersion >
    CURRENT_DATABASE_SCHEMA_VERSION
  ) {
    throw new NewerDatabaseSchemaError(
      initialSchemaVersion,
    );
  }

  const pendingMigrations =
    getPendingMigrations(
      initialSchemaVersion,
      migrations,
    );

  if (
    pendingMigrations.length === 0
  ) {
    return initialSchemaVersion;
  }

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        operationType:
          'database_migration',
        friendlyMessage:
          'Migracao do banco iniciada.',
        summary: {
          fromVersion:
            initialSchemaVersion,
          toVersion:
            CURRENT_DATABASE_SCHEMA_VERSION,
        },
      },
    );

  const shouldBackup =
    !isNewDatabase &&
    hadUserDataBeforeMigration;

  if (shouldBackup) {
    const backupResponse =
      createDatabaseBackupInDatabase({
        database,
        databaseFilePath,
        backupsDirectory,
        reason:
          'migration',
      });

    if (backupResponse.error) {
      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'failed',
          errorCode:
            'MIGRATION_BACKUP_FAILED',
          friendlyMessage:
            'A migracao foi cancelada porque o backup automatico falhou.',
          technicalMessage:
            backupResponse.error,
        },
      );

      throw new Error(
        backupResponse.error,
      );
    }
  }

  try {
    database.exec(
      'BEGIN IMMEDIATE;',
    );

    for (
      const migration
      of pendingMigrations
    ) {
      migration.up(
        database,
      );
      recordMigration(
        database,
        migration,
      );
      saveSchemaVersion(
        database,
        migration.version,
      );
    }

    ensureDefaultProject(
      database,
    );

    database.exec(
      'COMMIT;',
    );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'success',
        friendlyMessage:
          'Migracao do banco concluida.',
        summary: {
          fromVersion:
            initialSchemaVersion,
          toVersion:
            CURRENT_DATABASE_SCHEMA_VERSION,
          backupCreated:
            shouldBackup,
        },
      },
    );

    return CURRENT_DATABASE_SCHEMA_VERSION;
  } catch (error) {
    try {
      database.exec(
        'ROLLBACK;',
      );
    } catch {
      // A rollback may fail if SQLite already aborted the transaction.
    }

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'DATABASE_MIGRATION_FAILED',
        friendlyMessage:
          'Nao foi possivel migrar o banco de dados.',
        technicalMessage:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );

    throw error;
  }
}
