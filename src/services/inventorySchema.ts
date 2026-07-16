import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureInventorySchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS inventory_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      UNIQUE (project_id, name)
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      location_id INTEGER NOT NULL,
      movement_type TEXT NOT NULL
        CHECK (
          movement_type IN (
            'initial_stock',
            'purchase_in',
            'return_in',
            'sale_out',
            'loss_out',
            'damage_out',
            'adjustment_in',
            'adjustment_out',
            'transfer_out',
            'transfer_in',
            'reserve',
            'release_reserve',
            'cancel'
          )
        ),
      quantity REAL NOT NULL CHECK (quantity > 0),
      physical_delta REAL NOT NULL,
      reserved_delta REAL NOT NULL,
      occurred_at TEXT NOT NULL,
      source_document TEXT,
      channel TEXT,
      related_order_id TEXT,
      related_batch_id INTEGER,
      note TEXT,
      technical_origin TEXT NOT NULL,
      audit_operation TEXT NOT NULL,
      source_key TEXT,
      created_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      FOREIGN KEY (product_id)
      REFERENCES products (id)
      ON DELETE RESTRICT,

      FOREIGN KEY (location_id)
      REFERENCES inventory_locations (id)
      ON DELETE RESTRICT,

      UNIQUE (project_id, source_key)
    );

    CREATE INDEX IF NOT EXISTS idx_inventory_movements_product
      ON inventory_movements (project_id, product_id, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_project_occurred
      ON inventory_movements (project_id, occurred_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_location
      ON inventory_movements (project_id, location_id, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_type
      ON inventory_movements (project_id, movement_type);
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_order
      ON inventory_movements (project_id, related_order_id);
  `);
}
