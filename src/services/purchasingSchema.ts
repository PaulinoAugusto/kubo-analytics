import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensurePurchasingSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      legal_name TEXT,
      country TEXT NOT NULL,
      currency TEXT NOT NULL,
      contact TEXT,
      average_lead_time_days INTEGER NOT NULL DEFAULT 0
        CHECK (average_lead_time_days >= 0),
      minimum_order_quantity REAL NOT NULL DEFAULT 0
        CHECK (minimum_order_quantity >= 0),
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      internal_number TEXT NOT NULL,
      supplier_id INTEGER NOT NULL,
      currency TEXT NOT NULL,
      exchange_rate REAL NOT NULL CHECK (exchange_rate > 0),
      order_date TEXT NOT NULL,
      expected_date TEXT,
      status TEXT NOT NULL
        CHECK (
          status IN (
            'draft',
            'approved',
            'sent',
            'in_production',
            'in_transit',
            'partially_received',
            'received',
            'cancelled'
          )
        ),
      allocation_method TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      FOREIGN KEY (supplier_id)
      REFERENCES suppliers (id)
      ON DELETE RESTRICT,

      UNIQUE (project_id, internal_number)
    );

    CREATE TABLE IF NOT EXISTS purchase_order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
      freight REAL NOT NULL DEFAULT 0 CHECK (freight >= 0),
      taxes REAL NOT NULL DEFAULT 0 CHECK (taxes >= 0),
      insurance REAL NOT NULL DEFAULT 0 CHECK (insurance >= 0),
      expenses REAL NOT NULL DEFAULT 0 CHECK (expenses >= 0),
      discounts REAL NOT NULL DEFAULT 0 CHECK (discounts >= 0),
      total_cost REAL NOT NULL CHECK (total_cost >= 0),
      estimated_unit_cost REAL NOT NULL CHECK (estimated_unit_cost >= 0),
      received_quantity REAL NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
      divergence_quantity REAL NOT NULL DEFAULT 0,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (purchase_order_id)
      REFERENCES purchase_orders (id)
      ON DELETE CASCADE,

      FOREIGN KEY (product_id)
      REFERENCES products (id)
      ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS purchase_order_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      purchase_order_id INTEGER,
      action TEXT NOT NULL,
      details_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_suppliers_project
      ON suppliers (project_id, status);
    CREATE INDEX IF NOT EXISTS idx_purchase_orders_project
      ON purchase_orders (project_id, status, order_date);
    CREATE INDEX IF NOT EXISTS idx_purchase_order_items_order
      ON purchase_order_items (purchase_order_id);
  `);
}
