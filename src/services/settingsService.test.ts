import {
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
  getOperationalSettingsInDatabase,
  restoreOperationalSettingsInDatabase,
  saveOperationalSettingsInDatabase,
} from './settingsService';
import {
  ensureSettingsSchema,
} from './settingsSchema';

let temporaryDirectory:
string | null = null;

let activeDatabase:
DatabaseSync | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-settings-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'settings.db',
      ),
    );

  activeDatabase =
    database;

  database.exec(`
    PRAGMA foreign_keys = ON;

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
      'Projeto Teste',
      'shopee',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );
  `);

  ensureSettingsSchema(database);

  return database;
}

function countAuditRows(
  database:
    DatabaseSync,
): number {
  const row =
    database
      .prepare(`
        SELECT COUNT(*) AS count
        FROM operational_settings_audit_logs;
      `)
      .get() as {
      count:
        number;
    };

  return row.count;
}

afterEach(
  () => {
    if (activeDatabase) {
      activeDatabase.close();
      activeDatabase =
        null;
    }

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
  },
);

describe(
  'settingsService',
  () => {
    it(
      'cria configuracoes padrao versionadas',
      () => {
        const database =
          createTemporaryDatabase();

        const response =
          getOperationalSettingsInDatabase(
            database,
            1,
          );

        expect(response.error).toBeUndefined();
        expect(response.settings?.currency).toBe('BRL');
        expect(response.settings?.allowNegativeStock).toBe(false);
        expect(response.settings?.version).toBe(1);
        expect(countAuditRows(database)).toBe(1);
      },
    );

    it(
      'salva alteracoes validas e registra auditoria',
      () => {
        const database =
          createTemporaryDatabase();

        const response =
          saveOperationalSettingsInDatabase(
            database,
            {
              projectId:
                1,
              patch: {
                allowNegativeStock:
                  true,
                backupRetentionCount:
                  5,
                logLevel:
                  'debug',
              },
            },
          );

        expect(response.error).toBeUndefined();
        expect(response.settings?.allowNegativeStock).toBe(true);
        expect(response.settings?.backupRetentionCount).toBe(5);
        expect(response.restartRequired).toBe(true);
        expect(countAuditRows(database)).toBe(2);
      },
    );

    it(
      'rejeita valores invalidos sem sobrescrever configuracoes',
      () => {
        const database =
          createTemporaryDatabase();

        const response =
          saveOperationalSettingsInDatabase(
            database,
            {
              projectId:
                1,
              patch: {
                salesAveragePeriodDays:
                  0,
              },
            },
          );

        expect(response.error).toContain('Periodo de media de vendas');
        expect(
          getOperationalSettingsInDatabase(
            database,
            1,
          ).settings?.salesAveragePeriodDays,
        ).toBe(30);
      },
    );

    it(
      'restaura padroes',
      () => {
        const database =
          createTemporaryDatabase();

        saveOperationalSettingsInDatabase(
          database,
          {
            projectId:
              1,
            patch: {
              allowNegativeStock:
                true,
            },
          },
        );

        const response =
          restoreOperationalSettingsInDatabase(
            database,
            {
              projectId:
                1,
            },
          );

        expect(response.settings?.allowNegativeStock).toBe(false);
        expect(response.restartRequired).toBe(true);
      },
    );
  },
);
