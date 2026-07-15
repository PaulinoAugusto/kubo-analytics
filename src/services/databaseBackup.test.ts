import {
  existsSync,
  mkdtempSync,
  rmSync,
  statSync,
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
  createDatabaseBackupInDatabase,
  listDatabaseBackupsInDirectory,
} from './databaseBackup';
import {
  applyDatabaseMigrations,
} from './databaseMigrations';

let temporaryDirectory:
string | null = null;

function createTemporaryDirectory():
string {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-backup-test-',
      ),
    );

  return temporaryDirectory;
}

function createDatabase(
  directory:
    string,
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
      'kubo-test.db',
    );

  const backupsDirectory =
    path.join(
      directory,
      'backups',
    );

  const database =
    new DatabaseSync(
      databaseFilePath,
    );

  applyDatabaseMigrations({
    database,
    databaseFilePath,
    backupsDirectory,
    isNewDatabase:
      true,
  });

  database
    .prepare(`
      INSERT INTO projects (
        name,
        marketplace,
        created_at,
        updated_at
      )
      VALUES (
        'Projeto Backup',
        'shopee',
        '2026-07-14T00:00:00',
        '2026-07-14T00:00:00'
      );
    `)
    .run();

  return {
    database,
    databaseFilePath,
    backupsDirectory,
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

describe('databaseBackup', () => {
  it('cria backup valido, integro e registra historico sem alterar o banco original', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = createDatabase(
      directory,
    );

    try {
      const originalProjectCount =
        countRows(
          database,
          'projects',
        );

      const response =
        createDatabaseBackupInDatabase({
          database,
          databaseFilePath,
          backupsDirectory,
          reason:
            'manual',
          now:
            new Date(
              '2026-07-14T10:00:00.000Z',
            ),
        });

      expect(response.error).toBeUndefined();
      expect(response.backup).toMatchObject({
        status:
          'valid',
        integrityMessage:
          'ok',
      });
      expect(response.backup?.fileName).toContain(
        '2026-07-14T10-00-00-000Z',
      );
      expect(
        existsSync(
          response.backup?.filePath ?? '',
        ),
      ).toBe(true);
      expect(
        countRows(
          database,
          'projects',
        ),
      ).toBe(
        originalProjectCount,
      );
      expect(
        existsSync(
          databaseFilePath,
        ),
      ).toBe(true);
      expect(
        statSync(
          databaseFilePath,
        ).size,
      ).toBeGreaterThan(0);

      const backupDatabase =
        new DatabaseSync(
          response.backup?.filePath ?? '',
          {
            readOnly:
              true,
          },
        );

      try {
        expect(
          countRows(
            backupDatabase,
            'projects',
          ),
        ).toBe(
          originalProjectCount,
        );
      } finally {
        backupDatabase.close();
      }

      const latestLog =
        database
          .prepare(`
            SELECT operation_type, status
            FROM operation_logs
            ORDER BY id DESC
            LIMIT 1;
          `)
          .get() as
          | {
              operation_type:
                string;
              status:
                string;
            }
          | undefined;

      expect(latestLog).toEqual({
        operation_type:
          'database_backup',
        status:
          'success',
      });
    } finally {
      database.close();
    }
  });

  it('mantem apenas a quantidade configurada de backups recentes', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
      backupsDirectory,
    } = createDatabase(
      directory,
    );

    try {
      for (
        let index = 0;
        index < 4;
        index += 1
      ) {
        createDatabaseBackupInDatabase({
          database,
          databaseFilePath,
          backupsDirectory,
          reason:
            'manual',
          retentionLimit:
            2,
          now:
            new Date(
              Date.UTC(
                2026,
                6,
                14,
                10,
                index,
                0,
              ),
            ),
        });
      }

      const list =
        listDatabaseBackupsInDirectory(
          backupsDirectory,
        );

      expect(list.backups).toHaveLength(2);
      expect(
        list.backups.map(
          (backup) =>
            backup.status,
        ),
      ).toEqual([
        'valid',
        'valid',
      ]);
    } finally {
      database.close();
    }
  });

  it('retorna falha compreensivel quando o banco nao existe', () => {
    const directory =
      createTemporaryDirectory();

    const databaseFilePath =
      path.join(
        directory,
        'missing.db',
      );

    const database =
      new DatabaseSync(
        path.join(
          directory,
          'logs.db',
        ),
      );

    try {
      applyDatabaseMigrations({
        database,
        databaseFilePath:
          path.join(
            directory,
            'logs.db',
          ),
        backupsDirectory:
          path.join(
            directory,
            'backups',
          ),
        isNewDatabase:
          true,
      });

      const response =
        createDatabaseBackupInDatabase({
          database,
          databaseFilePath,
          backupsDirectory:
            path.join(
              directory,
              'backups',
            ),
          reason:
            'manual',
        });

      expect(response.backup).toBeNull();
      expect(response.error).toContain(
        'nao foi encontrado',
      );
    } finally {
      database.close();
    }
  });

  it('retorna falha quando o destino nao pode ser criado', () => {
    const directory =
      createTemporaryDirectory();

    const {
      database,
      databaseFilePath,
    } = createDatabase(
      directory,
    );

    try {
      const response =
        createDatabaseBackupInDatabase({
          database,
          databaseFilePath,
          backupsDirectory:
            path.join(
              directory,
              'kubo-test.db',
              'backups',
            ),
          reason:
            'manual',
        });

      expect(response.backup).toBeNull();
      expect(response.error).toContain(
        'Nao foi possivel criar o backup',
      );
    } finally {
      database.close();
    }
  });
});
