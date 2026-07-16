import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureProductsSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      internal_sku TEXT NOT NULL,
      name TEXT NOT NULL,
      short_description TEXT,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      variant TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
      barcode TEXT,
      unit_of_measure TEXT NOT NULL,
      weight_grams REAL CHECK (
        weight_grams IS NULL OR weight_grams >= 0
      ),
      length_cm REAL CHECK (
        length_cm IS NULL OR length_cm >= 0
      ),
      width_cm REAL CHECK (
        width_cm IS NULL OR width_cm >= 0
      ),
      height_cm REAL CHECK (
        height_cm IS NULL OR height_cm >= 0
      ),
      primary_supplier TEXT,
      replenishment_lead_time_days INTEGER NOT NULL DEFAULT 0
        CHECK (replenishment_lead_time_days >= 0),
      minimum_stock REAL NOT NULL DEFAULT 0
        CHECK (minimum_stock >= 0),
      safety_stock REAL NOT NULL DEFAULT 0
        CHECK (safety_stock >= 0),
      units_per_box INTEGER NOT NULL DEFAULT 1
        CHECK (units_per_box >= 1),
      reference_standard_cost REAL CHECK (
        reference_standard_cost IS NULL OR reference_standard_cost >= 0
      ),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      UNIQUE (project_id, internal_sku)
    );

    CREATE TABLE IF NOT EXISTS product_external_mappings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      marketplace TEXT NOT NULL,
      store TEXT NOT NULL,
      external_product_id TEXT,
      external_variant_id TEXT,
      external_sku TEXT NOT NULL,
      external_name TEXT NOT NULL,
      product_id INTEGER,
      status TEXT NOT NULL
        CHECK (
          status IN (
            'linked',
            'suggested',
            'conflict',
            'unlinked',
            'inactive'
          )
        ),
      linked_at TEXT,
      origin TEXT NOT NULL
        CHECK (
          origin IN (
            'manual',
            'import',
            'suggestion'
          )
        ),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      FOREIGN KEY (product_id)
      REFERENCES products (id)
      ON DELETE SET NULL,

      UNIQUE (
        project_id,
        marketplace,
        store,
        external_sku
      )
    );

    CREATE TABLE IF NOT EXISTS product_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      product_id INTEGER,
      mapping_id INTEGER,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL,
      created_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_products_project_status
      ON products (project_id, status);
    CREATE INDEX IF NOT EXISTS idx_products_project_category
      ON products (project_id, category);
    CREATE INDEX IF NOT EXISTS idx_products_project_brand
      ON products (project_id, brand);
    CREATE INDEX IF NOT EXISTS idx_product_mappings_product_id
      ON product_external_mappings (product_id);
    CREATE INDEX IF NOT EXISTS idx_product_mappings_status
      ON product_external_mappings (project_id, status);
    CREATE INDEX IF NOT EXISTS idx_product_mappings_channel
      ON product_external_mappings (project_id, marketplace, store);
    CREATE INDEX IF NOT EXISTS idx_product_audit_logs_product
      ON product_audit_logs (project_id, product_id, created_at);
  `);
}
