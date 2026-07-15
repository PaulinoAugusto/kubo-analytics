import {
  DatabaseSync,
} from 'node:sqlite';
import {
  existsSync,
} from 'node:fs';

import type {
  DatabaseHealthReport,
  DatabaseProjectSummary,
  DatabaseTableHealth,
} from '../shared/database';

import {
  markInterruptedOperationLogsInDatabase,
} from './operationLogs';
import {
  CURRENT_DATABASE_SCHEMA_VERSION,
  applyDatabaseMigrations,
  getSchemaVersionInDatabase,
} from './databaseMigrations';
import {
  resolveDatabaseBackupsDirectory,
  resolveDatabaseFilePath,
} from './databasePaths';

interface DatabaseState {
  connection: DatabaseSync;
  filePath: string;
}

interface CountQueryResult {
  count: number | bigint | string;
}

interface ProjectQueryResult {
  id: number | bigint;
  name: string;
  marketplace: string | null;
}

let databaseState:
DatabaseState | null = null;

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
] as const;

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

  const filePath =
    resolveDatabaseFilePath();

  const isNewDatabase =
    !existsSync(
      filePath,
    );

  const connection =
    new DatabaseSync(
      filePath,
    );

  try {
    applyDatabaseMigrations({
      database:
        connection,
      databaseFilePath:
        filePath,
      backupsDirectory:
        resolveDatabaseBackupsDirectory(
          filePath,
        ),
      isNewDatabase,
    });

    markInterruptedOperationLogsInDatabase(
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
      getSchemaVersionInDatabase(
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

export function getCurrentApplicationSchemaVersion():
number {
  return CURRENT_DATABASE_SCHEMA_VERSION;
}

export function closeDatabase() {
  if (!databaseState) {
    return;
  }

  databaseState.connection.close();
  databaseState = null;
}
