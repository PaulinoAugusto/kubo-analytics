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
  enqueueBlingSyncInDatabase,
  getBlingConfigInDatabase,
  getBlingDiagnosticInDatabase,
  runBlingQueueInDatabase,
  saveBlingConfigInDatabase,
} from './blingIntegration';
import {
  ensureBlingSchema,
} from './blingSchema';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-bling-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'bling.db',
      ),
    );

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

  ensureBlingSchema(database);

  return database;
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
    temporaryDirectory = null;
  }
});

describe('blingIntegration', () => {
  it('cria configuracao padrao desabilitada e em dry-run', () => {
    const database =
      createTemporaryDatabase();

    try {
      const response =
        getBlingConfigInDatabase(
          database,
          1,
        );

      expect(response.config).toMatchObject({
        enabled:
          false,
        environment:
          'sandbox',
        authenticationState:
          'not_configured',
        dryRun:
          true,
      });
    } finally {
      database.close();
    }
  });

  it('salva configuracao sem armazenar token', () => {
    const database =
      createTemporaryDatabase();

    try {
      const response =
        saveBlingConfigInDatabase(
          database,
          {
            projectId:
              1,
            enabled:
              true,
            environment:
              'sandbox',
            accountId:
              'conta-1',
            stockAuthority:
              'kubo',
            productsAuthority:
              'kubo',
            costsAuthority:
              'manual',
            ordersAuthority:
              'kubo',
            dryRun:
              true,
          },
        );

      expect(response.config?.enabled).toBe(true);
      expect(response.config?.authenticationState).toBe('pending');

      const columns =
        database
          .prepare('PRAGMA table_info(bling_integration_config);')
          .all() as unknown as
          Array<{
            name:
              string;
          }>;

      expect(
        columns.some(
          (column) =>
            /token/i.test(column.name),
        ),
      ).toBe(false);
    } finally {
      database.close();
    }
  });

  it('enfileira com idempotencia', () => {
    const database =
      createTemporaryDatabase();

    try {
      const request = {
        projectId:
          1,
        entity:
          'products' as const,
        action:
          'dry-run-import',
        idempotencyKey:
          'products:1',
      };

      const first =
        enqueueBlingSyncInDatabase(
          database,
          request,
        );
      const second =
        enqueueBlingSyncInDatabase(
          database,
          request,
        );

      expect(first.duplicate).toBe(false);
      expect(second.duplicate).toBe(true);
      expect(second.item?.id).toBe(first.item?.id);
    } finally {
      database.close();
    }
  });

  it('nao executa fila quando integracao esta desabilitada', () => {
    const database =
      createTemporaryDatabase();

    try {
      enqueueBlingSyncInDatabase(
        database,
        {
          projectId:
            1,
          entity:
            'stock',
          action:
            'sync',
          idempotencyKey:
            'stock:1',
        },
      );

      const response =
        runBlingQueueInDatabase(
          database,
          {
            projectId:
              1,
          },
        );

      expect(response.processed).toBe(0);
      expect(response.error).toContain('desabilitada');
    } finally {
      database.close();
    }
  });

  it('executa dry-run com cliente falso e gera diagnostico', () => {
    const database =
      createTemporaryDatabase();

    try {
      saveBlingConfigInDatabase(
        database,
        {
          projectId:
            1,
          enabled:
            true,
          environment:
            'sandbox',
          accountId:
            'conta-1',
          stockAuthority:
            'kubo',
          productsAuthority:
            'kubo',
          costsAuthority:
            'manual',
          ordersAuthority:
            'kubo',
          dryRun:
            true,
        },
      );

      enqueueBlingSyncInDatabase(
        database,
        {
          projectId:
            1,
          entity:
            'stock',
          action:
            'sync',
          idempotencyKey:
            'stock:1',
        },
      );

      const run =
        runBlingQueueInDatabase(
          database,
          {
            projectId:
              1,
          },
        );

      expect(run.completed).toBe(1);
      expect(run.items[0].status).toBe('completed');

      const diagnostic =
        getBlingDiagnosticInDatabase(
          database,
          1,
        );

      expect(diagnostic.diagnostic?.pendingQueueItems).toBe(0);
      expect(diagnostic.diagnostic?.warnings).toContain(
        'OAuth real ainda nao configurado; tokens nao sao armazenados no banco.',
      );
    } finally {
      database.close();
    }
  });

  it('falha sem dry-run porque cliente real nao existe', () => {
    const database =
      createTemporaryDatabase();

    try {
      saveBlingConfigInDatabase(
        database,
        {
          projectId:
            1,
          enabled:
            true,
          environment:
            'sandbox',
          accountId:
            'conta-1',
          stockAuthority:
            'kubo',
          productsAuthority:
            'kubo',
          costsAuthority:
            'manual',
          ordersAuthority:
            'kubo',
          dryRun:
            false,
        },
      );

      enqueueBlingSyncInDatabase(
        database,
        {
          projectId:
            1,
          entity:
            'orders',
          action:
            'sync',
          idempotencyKey:
            'orders:1',
          dryRun:
            false,
        },
      );

      const run =
        runBlingQueueInDatabase(
          database,
          {
            projectId:
              1,
          },
        );

      expect(run.failed).toBe(1);
      expect(run.items[0].lastError).toContain('indisponivel');
    } finally {
      database.close();
    }
  });
});
