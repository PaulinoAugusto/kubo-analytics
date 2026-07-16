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
  checkForUpdateInDatabase,
  getAutoUpdateStatusInDatabase,
} from './autoUpdateService';
import {
  ensureAutoUpdateSchema,
} from './autoUpdateSchema';
import {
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
        'kubo-update-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'updates.db',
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
  ensureAutoUpdateSchema(database);

  return database;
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
  'autoUpdateService',
  () => {
    it(
      'retorna desabilitado por padrao',
      () => {
        const database =
          createTemporaryDatabase();

        const response =
          getAutoUpdateStatusInDatabase(
            database,
            1,
          );

        expect(response.status?.enabled).toBe(false);
        expect(response.status?.state).toBe('disabled');
      },
    );

    it(
      'registra indisponivel quando habilitado sem URL',
      () => {
        const database =
          createTemporaryDatabase();

        saveOperationalSettingsInDatabase(
          database,
          {
            projectId:
              1,
            patch: {
              autoUpdateEnabled:
                true,
            },
          },
        );

        const response =
          checkForUpdateInDatabase(
            database,
            {
              projectId:
                1,
              updateUrl:
                null,
            },
          );

        expect(response.status?.state).toBe('unavailable');
        expect(response.status?.history[0]?.message).toContain('URL');
      },
    );

    it(
      'bloqueia URL sem HTTPS',
      () => {
        const database =
          createTemporaryDatabase();

        saveOperationalSettingsInDatabase(
          database,
          {
            projectId:
              1,
            patch: {
              autoUpdateEnabled:
                true,
            },
          },
        );

        const response =
          checkForUpdateInDatabase(
            database,
            {
              projectId:
                1,
              updateUrl:
                'http://updates.local',
            },
          );

        expect(response.status).toBeNull();
        expect(response.error).toContain('HTTPS');
      },
    );
  },
);
