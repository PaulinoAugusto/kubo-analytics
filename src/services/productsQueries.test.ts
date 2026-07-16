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

import type {
  CreateProductRequest,
} from '../shared/products';

import {
  changeProductStatusInDatabase,
  createProductInDatabase,
  listProductLinkIssuesInDatabase,
  listProductMappingsInDatabase,
  listProductsInDatabase,
  updateProductInDatabase,
  upsertProductMappingInDatabase,
} from './productsQueries';
import {
  ensureProductsSchema,
} from './productsSchema';

let temporaryDirectory:
string | null = null;

function createTemporaryDatabase():
DatabaseSync {
  temporaryDirectory =
    mkdtempSync(
      path.join(
        tmpdir(),
        'kubo-products-test-',
      ),
    );

  const database =
    new DatabaseSync(
      path.join(
        temporaryDirectory,
        'products.db',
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

  ensureProductsSchema(
    database,
  );

  return database;
}

function createProductRequest(
  internalSku = 'SKU-001',
): CreateProductRequest {
  return {
    projectId:
      1,
    internalSku,
    name:
      `Produto ${internalSku}`,
    shortDescription:
      'Descricao curta',
    brand:
      'Kubo',
    category:
      'Acessorios',
    variant:
      'Azul',
    barcode:
      null,
    unitOfMeasure:
      'un',
    weightGrams:
      120,
    lengthCm:
      10,
    widthCm:
      8,
    heightCm:
      4,
    primarySupplier:
      'Fornecedor A',
    replenishmentLeadTimeDays:
      15,
    minimumStock:
      5,
    safetyStock:
      3,
    unitsPerBox:
      12,
    referenceStandardCost:
      19.9,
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
  if (
    temporaryDirectory
  ) {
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

describe('productsQueries', () => {
  it('cria, lista e filtra produtos com paginacao', () => {
    const database =
      createTemporaryDatabase();

    try {
      createProductInDatabase(
        database,
        createProductRequest('SKU-001'),
      );
      createProductInDatabase(
        database,
        {
          ...createProductRequest('SKU-002'),
          brand:
            'Outra Marca',
          category:
            'Casa',
        },
      );

      const firstPage =
        listProductsInDatabase(
          database,
          {
            projectId:
              1,
            page:
              1,
            pageSize:
              1,
          },
        );

      expect(firstPage.total).toBe(2);
      expect(firstPage.products).toHaveLength(1);

      const filtered =
        listProductsInDatabase(
          database,
          {
            projectId:
              1,
            search:
              'SKU-002',
            category:
              'Casa',
          },
        );

      expect(filtered.products).toHaveLength(1);
      expect(filtered.products[0].internalSku).toBe('SKU-002');
    } finally {
      database.close();
    }
  });

  it('edita produto sem permitir substituicao silenciosa do SKU interno', () => {
    const database =
      createTemporaryDatabase();

    try {
      const created =
        createProductInDatabase(
          database,
          createProductRequest(),
        ).product;

      expect(created).not.toBeNull();

      const renamed =
        updateProductInDatabase(
          database,
          {
            ...createProductRequest(),
            id:
              created?.id ?? 0,
            name:
              'Produto atualizado',
            status:
              'active',
          },
        );

      expect(renamed.product?.name).toBe('Produto atualizado');

      const blocked =
        updateProductInDatabase(
          database,
          {
            ...createProductRequest('SKU-ALTERADO'),
            id:
              created?.id ?? 0,
            status:
              'active',
          },
        );

      expect(blocked.product).toBeNull();
      expect(blocked.error).toContain('SKU interno');
    } finally {
      database.close();
    }
  });

  it('impede SKU interno duplicado no mesmo projeto', () => {
    const database =
      createTemporaryDatabase();

    try {
      const first =
        createProductInDatabase(
          database,
          createProductRequest(),
        );
      const second =
        createProductInDatabase(
          database,
          createProductRequest(),
        );

      expect(first.product).not.toBeNull();
      expect(second.product).toBeNull();
      expect(countRows(database, 'products')).toBe(1);
    } finally {
      database.close();
    }
  });

  it('inativa produto preservando auditoria', () => {
    const database =
      createTemporaryDatabase();

    try {
      const product =
        createProductInDatabase(
          database,
          createProductRequest(),
        ).product;

      const changed =
        changeProductStatusInDatabase(
          database,
          {
            projectId:
              1,
            id:
              product?.id ?? 0,
            status:
              'inactive',
          },
        );

      expect(changed.product?.status).toBe('inactive');
      expect(countRows(database, 'product_audit_logs')).toBe(2);
    } finally {
      database.close();
    }
  });

  it('cria vinculos externos para multiplos canais e detecta SKU sem produto', () => {
    const database =
      createTemporaryDatabase();

    try {
      const product =
        createProductInDatabase(
          database,
          createProductRequest(),
        ).product;

      const shopee =
        upsertProductMappingInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'shopee',
            store:
              'Loja A',
            externalSku:
              'EXT-1',
            externalName:
              'Produto externo',
            productId:
              product?.id ?? null,
            status:
              'linked',
            origin:
              'manual',
          },
        );

      const tiktok =
        upsertProductMappingInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'tiktok',
            store:
              'Loja A',
            externalSku:
              'EXT-1',
            externalName:
              'Produto TikTok',
            productId:
              product?.id ?? null,
            status:
              'linked',
            origin:
              'manual',
          },
        );

      const unlinked =
        upsertProductMappingInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'shopee',
            store:
              'Loja A',
            externalSku:
              'SEM-MAPA',
            externalName:
              'Sem mapeamento',
            productId:
              null,
            status:
              'unlinked',
            origin:
              'import',
          },
        );

      expect(shopee.mapping?.marketplace).toBe('shopee');
      expect(tiktok.mapping?.marketplace).toBe('tiktok');
      expect(unlinked.mapping?.productId).toBeNull();

      const issues =
        listProductLinkIssuesInDatabase(
          database,
          1,
        );

      expect(
        issues.issues.some(
          (issue) =>
            issue.code ===
            'EXTERNAL_SKU_WITHOUT_PRODUCT',
        ),
      ).toBe(true);
    } finally {
      database.close();
    }
  });

  it('atualiza vinculo externo duplicado de forma idempotente', () => {
    const database =
      createTemporaryDatabase();

    try {
      const product =
        createProductInDatabase(
          database,
          createProductRequest(),
        ).product;

      const first =
        upsertProductMappingInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'shopee',
            store:
              'Loja A',
            externalSku:
              'EXT-1',
            externalName:
              'Produto externo',
            productId:
              product?.id ?? null,
            status:
              'linked',
            origin:
              'manual',
          },
        );

      const second =
        upsertProductMappingInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'shopee',
            store:
              'Loja A',
            externalSku:
              'EXT-1',
            externalName:
              'Produto externo atualizado',
            productId:
              product?.id ?? null,
            status:
              'linked',
            origin:
              'manual',
          },
        );

      expect(first.duplicate).toBe(false);
      expect(second.duplicate).toBe(true);
      expect(countRows(database, 'product_external_mappings')).toBe(1);
      expect(second.mapping?.externalName).toBe(
        'Produto externo atualizado',
      );
    } finally {
      database.close();
    }
  });

  it('lista vinculos com filtros e paginacao', () => {
    const database =
      createTemporaryDatabase();

    try {
      const product =
        createProductInDatabase(
          database,
          createProductRequest(),
        ).product;

      ['A', 'B', 'C'].forEach(
        (suffix) => {
          upsertProductMappingInDatabase(
            database,
            {
              projectId:
                1,
              marketplace:
                'shopee',
              store:
                'Loja A',
              externalSku:
                `EXT-${suffix}`,
              externalName:
                `Produto ${suffix}`,
              productId:
                product?.id ?? null,
              status:
                'linked',
              origin:
                'manual',
            },
          );
        },
      );

      const page =
        listProductMappingsInDatabase(
          database,
          {
            projectId:
              1,
            marketplace:
              'shopee',
            page:
              1,
            pageSize:
              2,
          },
        );

      expect(page.total).toBe(3);
      expect(page.mappings).toHaveLength(2);
    } finally {
      database.close();
    }
  });

  it('faz rollback quando auditoria falha durante criacao de produto', () => {
    const database =
      createTemporaryDatabase();

    try {
      database.exec(`
        CREATE TRIGGER fail_product_audit
        BEFORE INSERT ON product_audit_logs
        BEGIN
          SELECT RAISE(ABORT, 'falha simulada');
        END;
      `);

      const response =
        createProductInDatabase(
          database,
          createProductRequest(),
        );

      expect(response.product).toBeNull();
      expect(countRows(database, 'products')).toBe(0);
      expect(countRows(database, 'operation_logs')).toBe(1);
    } finally {
      database.close();
    }
  });
});
