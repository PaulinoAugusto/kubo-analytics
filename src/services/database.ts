import {
  app,
} from 'electron';
import {
  DatabaseSync,
} from 'node:sqlite';
import path from 'node:path';

import type {
  DatabaseHealthReport,
  DatabaseProjectSummary,
  DatabaseTableHealth,
} from '../shared/database';

import {
  ensureCostsSchema,
} from './costsSchema';
import {
  ensureAutoUpdateSchema,
} from './autoUpdateSchema';
import {
  ensureDashboardSchema,
} from './dashboardSchema';
import {
  ensureBlingSchema,
} from './blingSchema';
import {
  ensureInventorySchema,
} from './inventorySchema';
import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';
import {
  ensureOperationLogsSchema,
  markInterruptedOperationLogsInDatabase,
} from './operationLogs';
import {
  ensureProductsSchema,
} from './productsSchema';
import {
  ensurePurchasingSchema,
} from './purchasingSchema';
import {
  ensureSettingsSchema,
} from './settingsSchema';

interface DatabaseState {
  connection: DatabaseSync;
  filePath: string;
}

interface CountQueryResult {
  count: number | bigint | string;
}

interface MetadataQueryResult {
  value: string;
}

interface ProjectQueryResult {
  id: number | bigint;
  name: string;
  marketplace: string | null;
}

let databaseState:
DatabaseState | null = null;

const DATABASE_FILE_NAME =
  'kubo-analytics.db';

const DATABASE_SCHEMA_VERSION = 3;

const EXPECTED_DATABASE_TABLES = [
  'app_metadata',
  'projects',
  'import_batches',
  'import_sheets',
  'shopee_balance_transactions',
  'shopee_orders',
  'shopee_order_items',
  'product_costs',
  'operating_expenses',
  'operation_logs',
  'products',
  'product_external_mappings',
  'product_audit_logs',
  'inventory_locations',
  'inventory_movements',
  'suppliers',
  'purchase_orders',
  'purchase_order_items',
  'purchase_order_audit_logs',
  'bling_integration_config',
  'bling_sync_queue',
  'dashboard_alert_reviews',
  'dashboard_alert_review_history',
  'operational_settings',
  'operational_settings_audit_logs',
  'auto_update_history',
] as const;

function createDatabaseSchema(
  database: DatabaseSync,
) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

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

      FOREIGN KEY (
        project_id
      )
      REFERENCES projects (
        id
      )
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS import_sheets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      import_batch_id INTEGER NOT NULL,
      sheet_name TEXT NOT NULL,
      row_count INTEGER NOT NULL,
      column_count INTEGER NOT NULL,
      identification_confidence REAL NOT NULL,

      FOREIGN KEY (
        import_batch_id
      )
      REFERENCES import_batches (
        id
      )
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

      FOREIGN KEY (
        import_batch_id
      )
      REFERENCES import_batches (
        id
      )
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS
      idx_import_batches_project_id
    ON import_batches (
      project_id
    );

    CREATE INDEX IF NOT EXISTS
      idx_transactions_import_batch_id
    ON shopee_balance_transactions (
      import_batch_id
    );

    CREATE INDEX IF NOT EXISTS
      idx_transactions_date
    ON shopee_balance_transactions (
      transaction_date
    );

    CREATE INDEX IF NOT EXISTS
      idx_transactions_order_id
    ON shopee_balance_transactions (
      order_id
    );
  `);
}

function saveSchemaVersion(
  database: DatabaseSync,
) {
  const statement =
    database.prepare(`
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
      ON CONFLICT (
        key
      )
      DO UPDATE SET
        value = excluded.value,
        updated_at = excluded.updated_at;
    `);

  statement.run(
    String(
      DATABASE_SCHEMA_VERSION,
    ),
    new Date().toISOString(),
  );
}

function ensureDefaultProject(
  database: DatabaseSync,
) {
  const existingProject =
    database
      .prepare(`
        SELECT
          id,
          name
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

function convertToNumber(
  value: unknown,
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

function getSchemaVersion(
  database: DatabaseSync,
): number {
  const result =
    database
      .prepare(`
        SELECT
          value
        FROM app_metadata
        WHERE key = 'schema_version'
        LIMIT 1;
      `)
      .get() as
      | MetadataQueryResult
      | undefined;

  if (!result) {
    return 0;
  }

  return convertToNumber(
    result.value,
  );
}

function getProjectCount(
  database: DatabaseSync,
): number {
  const result =
    database
      .prepare(`
        SELECT
          COUNT(*) AS count
        FROM projects;
      `)
      .get() as
      | CountQueryResult
      | undefined;

  return convertToNumber(
    result?.count,
  );
}

function getDefaultProject(
  database: DatabaseSync,
): DatabaseProjectSummary | null {
  const result =
    database
      .prepare(`
        SELECT
          id,
          name,
          marketplace
        FROM projects
        ORDER BY id
        LIMIT 1;
      `)
      .get() as
      | ProjectQueryResult
      | undefined;

  if (!result) {
    return null;
  }

  return {
    id:
      convertToNumber(
        result.id,
      ),

    name:
      result.name,

    marketplace:
      result.marketplace,
  };
}

function getTableHealth(
  database: DatabaseSync,
  tableName:
    typeof EXPECTED_DATABASE_TABLES[number],
): DatabaseTableHealth {
  const existingTable =
    database
      .prepare(`
        SELECT
          name
        FROM sqlite_master
        WHERE
          type = 'table'
          AND name = ?
        LIMIT 1;
      `)
      .get(
        tableName,
      ) as
      | {
          name: string;
        }
      | undefined;

  if (!existingTable) {
    return {
      name: tableName,
      exists: false,
      rowCount: 0,
    };
  }

  const countResult =
    database
      .prepare(`
        SELECT
          COUNT(*) AS count
        FROM "${tableName}";
      `)
      .get() as
      | CountQueryResult
      | undefined;

  return {
    name: tableName,
    exists: true,
    rowCount:
      convertToNumber(
        countResult?.count,
      ),
  };
}

export function initializeDatabase():
DatabaseState {
  if (databaseState) {
    return databaseState;
  }

  const userDataPath =
    app.getPath(
      'userData',
    );

  const filePath =
    path.join(
      userDataPath,
      DATABASE_FILE_NAME,
    );

  const connection =
    new DatabaseSync(
      filePath,
    );

  try {
    createDatabaseSchema(
      connection,
    );

    ensureCostsSchema(
      connection,
    );

    ensureShopeeOrdersSchema(
      connection,
    );

    ensureOperationLogsSchema(
      connection,
    );

    ensureProductsSchema(
      connection,
    );

    ensureInventorySchema(
      connection,
    );

    ensurePurchasingSchema(
      connection,
    );

    ensureBlingSchema(
      connection,
    );

    ensureDashboardSchema(
      connection,
    );

    ensureSettingsSchema(
      connection,
    );

    ensureAutoUpdateSchema(
      connection,
    );

    markInterruptedOperationLogsInDatabase(
      connection,
    );

    saveSchemaVersion(
      connection,
    );

    ensureDefaultProject(
      connection,
    );

    databaseState = {
      connection,
      filePath,
    };

    console.log(
      `Banco de dados inicializado: ${filePath}`,
    );

    return databaseState;
  } catch (error) {
    connection.close();
    throw error;
  }
}

export function getDatabase():
DatabaseSync {
  if (!databaseState) {
    throw new Error(
      'O banco de dados ainda não foi inicializado.',
    );
  }

  return databaseState.connection;
}

export function getDatabaseFilePath():
string {
  if (!databaseState) {
    throw new Error(
      'O banco de dados ainda não foi inicializado.',
    );
  }

  return databaseState.filePath;
}

export function getDatabaseHealthReport():
DatabaseHealthReport {
  const database =
    getDatabase();

  const filePath =
    getDatabaseFilePath();

  const tables =
    EXPECTED_DATABASE_TABLES.map(
      (tableName) =>
        getTableHealth(
          database,
          tableName,
        ),
    );

  return {
    filePath,

    schemaVersion:
      getSchemaVersion(
        database,
      ),

    projectCount:
      getProjectCount(
        database,
      ),

    defaultProject:
      getDefaultProject(
        database,
      ),

    tables,
  };
}

export function closeDatabase() {
  if (!databaseState) {
    return;
  }

  databaseState.connection.close();
  databaseState = null;
}
