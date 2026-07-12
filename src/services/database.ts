import {
  DatabaseSync,
} from 'node:sqlite';
import path from 'node:path';

import {
  app,
} from 'electron';

interface DatabaseState {
  connection: DatabaseSync;
  filePath: string;
}

let databaseState:
DatabaseState | null = null;

const DATABASE_FILE_NAME =
  'kubo-analytics.db';

const DATABASE_SCHEMA_VERSION = 1;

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
      .get() as
      | {
          id: number;
          name: string;
        }
      | undefined;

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

export function closeDatabase() {
  if (!databaseState) {
    return;
  }

  databaseState.connection.close();
  databaseState = null;
}