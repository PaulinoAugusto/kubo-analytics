import {
  existsSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import {
  tmpdir,
} from 'node:os';
import path from 'node:path';

import {
  DatabaseSync,
} from 'node:sqlite';
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  applyDatabaseMigrations,
  getSchemaVersionInDatabase,
} from './databaseMigrations';

let temporaryDirectory:
string | null = null;

function createTemporaryDirectory():
string {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-migration-test-',
      ),
    );

  return temporaryDirectory;
}

function openDatabase(
  directory:
    string,
  fileName =
    'kubo-test.db',
): {
  database:
    DatabaseSync;
  databaseFilePath:
    string;
  backupsDirectory:
    string;
} {
  const databaseFilePath =
    path.join(
      directory,
      fileName,
    );

  return {
    database:
      new DatabaseSync(
        databaseFilePath,
      ),
    databaseFilePath,
    backupsDirectory:
      path.join(
        directory,
        'backups',
      ),
  };
}

function countRows(
  database:
    DatabaseSync,
  tableName:
    string,
): number {
  const row =
    database
      .prepare(
        `SELECT COUNT(*) AS count FROM ${tableName};`,
      )
      .get() as
      | {
          count:
            number | bigint;
        }
      | undefined;

  return Number(
    row?.count ?? 0,
  );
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

afterEach(() => {
  if (temporaryDirectory) {
    rmSync(
      temporaryDirectory,
      {
        recursive:
          true,
        force:
          true,
      },
    );

    temporaryDirectory =
      null;
  }
});

describe('databaseMigrations', () => {
  it('inicializa banco novo sem criar backup desnecessario', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      const version =
        applyDatabaseMigrations({
          database,
          databaseFilePath,
          backupsDirectory,
          isNewDatabase:
            true,
        });

      expect(version).toBe(3);
      expect(
        getSchemaVersionInDatabase(
          database,
        ),
      ).toBe(3);
      expect(
        tableExists(
          database,
          'projects',
        ),
      ).toBe(true);
      expect(
        tableExists(
          database,
          'schema_migrations',
        ),
      ).toBe(true);
      expect(
        existsSync(
          backupsDirectory,
        ),
      ).toBe(false);
    } finally {
      database.close();
    }
  });

  it('nao cria backup para arquivo de banco existente e vazio', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      applyDatabaseMigrations({
        database,
        databaseFilePath,
        backupsDirectory,
        isNewDatabase:
          false,
      });

      expect(
        existsSync(
          backupsDirectory,
        ),
      ).toBe(false);
    } finally {
      database.close();
    }
  });

  it('converte banco existente sem metadado preservando dados e criando backup', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      database.exec(`
        CREATE TABLE projects (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          marketplace TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        INSERT INTO projects (
          name,
          marketplace,
          created_at,
          updated_at
        )
        VALUES (
          'Projeto Existente',
          'shopee',
          '2026-01-01T00:00:00',
          '2026-01-01T00:00:00'
        );
      `);

      applyDatabaseMigrations({
        database,
        databaseFilePath,
        backupsDirectory,
        isNewDatabase:
          false,
      });

      expect(
        getSchemaVersionInDatabase(
          database,
        ),
      ).toBe(3);
      expect(
        countRows(
          database,
          'projects',
        ),
      ).toBe(1);
      expect(
        existsSync(
          backupsDirectory,
        ),
      ).toBe(true);
    } finally {
      database.close();
    }
  });

  it('executa migracoes apenas uma vez', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      applyDatabaseMigrations({
        database,
        databaseFilePath,
        backupsDirectory,
        isNewDatabase:
          true,
      });
      applyDatabaseMigrations({
        database,
        databaseFilePath,
        backupsDirectory,
        isNewDatabase:
          false,
      });

      expect(
        countRows(
          database,
          'schema_migrations',
        ),
      ).toBe(3);
    } finally {
      database.close();
    }
  });

  it('faz rollback completo quando uma migracao falha', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      expect(() =>
        applyDatabaseMigrations({
          database,
          databaseFilePath,
          backupsDirectory,
          isNewDatabase:
            true,
          migrations: [
            {
              version:
                1,
              name:
                'falha_simulada',
              up:
                (migrationDatabase) => {
                  migrationDatabase.exec(
                    'CREATE TABLE rollback_marker (id INTEGER);',
                  );
                  throw new Error(
                    'falha simulada',
                  );
                },
            },
            {
              version:
                2,
              name:
                'nao_executa',
              up:
                () => undefined,
            },
            {
              version:
                3,
              name:
                'nao_executa_2',
              up:
                () => undefined,
            },
          ],
        }),
      ).toThrow(
        'falha simulada',
      );

      expect(
        tableExists(
          database,
          'rollback_marker',
        ),
      ).toBe(false);
      expect(
        getSchemaVersionInDatabase(
          database,
        ),
      ).toBe(0);
      expect(
        database
          .prepare(`
            SELECT status
            FROM operation_logs
            WHERE operation_type = 'database_migration'
            ORDER BY id DESC
            LIMIT 1;
          `)
          .get(),
      ).toMatchObject({
        status:
          'failed',
      });
    } finally {
      database.close();
    }
  });

  it('recusa schema mais novo que o aplicativo', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = openDatabase(
      directory,
    );

    try {
      database.exec(`
        CREATE TABLE app_metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        INSERT INTO app_metadata (
          key,
          value,
          updated_at
        )
        VALUES (
          'schema_version',
          '999',
          '2026-07-14T00:00:00'
        );
      `);

      expect(() =>
        applyDatabaseMigrations({
          database,
          databaseFilePath,
          backupsDirectory,
          isNewDatabase:
            false,
        }),
      ).toThrow(
        'mais novo que o aplicativo',
      );
    } finally {
      database.close();
    }
  });
});
