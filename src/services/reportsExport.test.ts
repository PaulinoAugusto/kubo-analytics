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
  ensureCostsSchema,
} from './costsSchema';
import {
  createCsvContent,
  exportManagementReportInDatabase,
} from './reportsExport';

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
        'kubo-reports-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'reports.db',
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

  ensureCostsSchema(database);

  database.exec(`
    INSERT INTO product_costs (
      project_id,
      sku,
      product_name,
      unit_cost,
      status,
      effective_from,
      created_at,
      updated_at
    )
    VALUES (
      1,
      'SKU-1',
      'Produto com acento e "aspas"',
      12.5,
      'active',
      '2026-01-01',
      '2026-05-01T00:00:00',
      '2026-05-01T00:00:00'
    );
  `);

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
  'reportsExport',
  () => {
    it(
      'gera CSV UTF-8 com BOM, separador e escape de aspas',
      () => {
        const csv =
          createCsvContent(
            'Relatorio de teste',
            [
              {
                nome:
                  'Produto "Especial"',
                valor:
                  12.5,
                vazio:
                  null,
              },
            ],
            {
              periodo:
                '2026-05',
            },
          );

        expect(csv.charCodeAt(0)).toBe(0xfeff);
        expect(csv).toContain('"Produto ""Especial"""');
        expect(csv).toContain(';');
        expect(csv).toContain('\r\n');
      },
    );

    it(
      'retorna cancelado quando o dialogo de salvamento e cancelado',
      async () => {
        const database =
          createTemporaryDatabase();

        const response =
          await exportManagementReportInDatabase(
            database,
            {
              projectId:
                1,
              reportType:
                'costs',
              format:
                'csv',
            },
            {
              showSaveDialog:
                async () => ({
                  canceled:
                    true,
                }),
              writeTextFile:
                () => {
                  throw new Error(
                    'nao deveria escrever',
                  );
                },
            },
          );

        expect(response.canceled).toBe(true);
        expect(response.rowCount).toBe(1);
        expect(response.filePath).toBeNull();
      },
    );

    it(
      'retorna erro previsivel quando a escrita falha',
      async () => {
        const database =
          createTemporaryDatabase();

        const response =
          await exportManagementReportInDatabase(
            database,
            {
              projectId:
                1,
              reportType:
                'costs',
              format:
                'json',
            },
            {
              showSaveDialog:
                async () => ({
                  canceled:
                    false,
                  filePath:
                    path.join(
                      temporaryDirectory ?? tmpdir(),
                      'relatorio.json',
                    ),
                }),
              writeTextFile:
                () => {
                  throw new Error(
                    'falha simulada',
                  );
                },
            },
          );

        expect(response.error).toContain('falha simulada');
        expect(response.filePath).toBeNull();
      },
    );

    it(
      'nao expoe caminho completo escolhido pelo dialogo ao renderer',
      async () => {
        const database =
          createTemporaryDatabase();
        const savedPath =
          path.join(
            temporaryDirectory ?? tmpdir(),
            'relatorio-seguro.csv',
          );
        let writtenContent =
          '';

        const response =
          await exportManagementReportInDatabase(
            database,
            {
              projectId:
                1,
              reportType:
                'costs',
              format:
                'csv',
            },
            {
              showSaveDialog:
                async () => ({
                  canceled:
                    false,
                  filePath:
                    savedPath,
                }),
              writeTextFile:
                (_filePath, content) => {
                  writtenContent =
                    content;
                },
            },
          );

        expect(response.error).toBeUndefined();
        expect(response.filePath).toBeNull();
        expect(response.fileName).toBe('relatorio-seguro.csv');
        expect(writtenContent).toContain('SKU-1');
      },
    );

    it(
      'bloqueia filtros de data invalidos antes de abrir dialogo',
      async () => {
        const database =
          createTemporaryDatabase();
        let dialogOpened =
          false;

        const response =
          await exportManagementReportInDatabase(
            database,
            {
              projectId:
                1,
              reportType:
                'costs',
              format:
                'csv',
              filters: {
                periodStart:
                  '../2026-01-01',
              },
            },
            {
              showSaveDialog:
                async () => {
                  dialogOpened =
                    true;

                  return {
                    canceled:
                      true,
                  };
                },
              writeTextFile:
                () => undefined,
            },
          );

        expect(response.error).toContain('Data inicial invalida');
        expect(dialogOpened).toBe(false);
      },
    );
  },
);
