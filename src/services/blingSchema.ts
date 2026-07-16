import type {
  DatabaseSync,
} from 'node:sqlite';

export function ensureBlingSchema(
  database:
    DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS bling_integration_config (
      project_id INTEGER PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
      environment TEXT NOT NULL DEFAULT 'sandbox'
        CHECK (environment IN ('sandbox', 'production')),
      account_id TEXT,
      authentication_state TEXT NOT NULL DEFAULT 'not_configured'
        CHECK (
          authentication_state IN (
            'not_configured',
            'pending',
            'authenticated',
            'expired',
            'error'
          )
        ),
      last_sync_at TEXT,
      stock_authority TEXT NOT NULL DEFAULT 'kubo'
        CHECK (stock_authority IN ('kubo', 'bling', 'manual')),
      products_authority TEXT NOT NULL DEFAULT 'kubo'
        CHECK (products_authority IN ('kubo', 'bling', 'manual')),
      costs_authority TEXT NOT NULL DEFAULT 'kubo'
        CHECK (costs_authority IN ('kubo', 'bling', 'manual')),
      orders_authority TEXT NOT NULL DEFAULT 'kubo'
        CHECK (orders_authority IN ('kubo', 'bling', 'manual')),
      dry_run INTEGER NOT NULL DEFAULT 1 CHECK (dry_run IN (0, 1)),
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bling_sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      entity TEXT NOT NULL
        CHECK (
          entity IN (
            'products',
            'stock',
            'orders',
            'costs',
            'suppliers',
            'documents'
          )
        ),
      action TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (
          status IN (
            'pending',
            'running',
            'completed',
            'failed',
            'cancelled'
          )
        ),
      attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts > 0),
      dry_run INTEGER NOT NULL DEFAULT 1 CHECK (dry_run IN (0, 1)),
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (project_id)
      REFERENCES projects (id)
      ON DELETE CASCADE,

      UNIQUE (project_id, idempotency_key)
    );

    CREATE INDEX IF NOT EXISTS idx_bling_sync_queue_project_status
      ON bling_sync_queue (project_id, status, created_at);
  `);
}
