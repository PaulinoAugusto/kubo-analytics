import type {
  DatabaseSync,
} from 'node:sqlite';

interface TableInfoRow {
  name:
    string;
}

function columnExists(
  database:
    DatabaseSync,

  tableName:
    string,

  columnName:
    string,
): boolean {
  const columns =
    database
      .prepare(
        `PRAGMA table_info(${tableName});`,
      )
      .all() as unknown as
      TableInfoRow[];

  return columns.some(
    (column) =>
      column.name === columnName,
  );
}

function addColumnIfMissing(
  database:
    DatabaseSync,

  tableName:
    string,

  columnName:
    string,

  definition:
    string,
): void {
  if (
    columnExists(
      database,
      tableName,
      columnName,
    )
  ) {
    return;
  }

  database.exec(
    `ALTER TABLE ${tableName} ADD COLUMN ${definition};`,
  );
}

export function ensureShopeeOrdersSchema(
  database:
    DatabaseSync,
): void {
  addColumnIfMissing(
    database,
    'import_batches',
    'source_content_hash',
    'source_content_hash TEXT',
  );

  database.exec(`
    CREATE TABLE IF NOT EXISTS
      shopee_orders (
        id
          INTEGER
          PRIMARY KEY
          AUTOINCREMENT,

        import_batch_id
          INTEGER
          NOT NULL,

        project_id
          INTEGER
          NOT NULL,

        order_id
          TEXT
          NOT NULL,

        stable_order_key
          TEXT
          NOT NULL
          UNIQUE,

        status
          TEXT
          NOT NULL,

        status_label
          TEXT
          NOT NULL,

        return_refund_status
          TEXT,

        created_at
          TEXT,

        paid_at
          TEXT,

        completed_at
          TEXT,

        order_total
          REAL,

        global_total
          REAL,

        transaction_fee
          REAL,

        net_commission_fee
          REAL,

        net_service_fee
          REAL,

        raw_json
          TEXT
          NOT NULL,

        created_at_database
          TEXT
          NOT NULL,

        updated_at_database
          TEXT
          NOT NULL,

        FOREIGN KEY (
          import_batch_id
        )
        REFERENCES
          import_batches (
            id
          )
        ON DELETE
          CASCADE,

        FOREIGN KEY (
          project_id
        )
        REFERENCES
          projects (
            id
          )
        ON DELETE
          CASCADE
      );

    CREATE TABLE IF NOT EXISTS
      shopee_order_items (
        id
          INTEGER
          PRIMARY KEY
          AUTOINCREMENT,

        shopee_order_id
          INTEGER
          NOT NULL,

        import_batch_id
          INTEGER
          NOT NULL,

        source_row_number
          INTEGER
          NOT NULL,

        stable_item_key
          TEXT
          NOT NULL
          UNIQUE,

        marketplace_order_id
          TEXT
          NOT NULL,

        parent_sku
          TEXT,

        sku
          TEXT,

        product_name
          TEXT
          NOT NULL,

        variation_name
          TEXT,

        original_price
          REAL,

        agreed_price
          REAL,

        quantity
          INTEGER
          NOT NULL,

        returned_quantity
          INTEGER
          NOT NULL,

        product_subtotal
          REAL,

        estimated_shipping_fee
          REAL,

        raw_json
          TEXT
          NOT NULL,

        created_at_database
          TEXT
          NOT NULL,

        updated_at_database
          TEXT
          NOT NULL,

        FOREIGN KEY (
          shopee_order_id
        )
        REFERENCES
          shopee_orders (
            id
          )
        ON DELETE
          CASCADE,

        FOREIGN KEY (
          import_batch_id
        )
        REFERENCES
          import_batches (
            id
          )
        ON DELETE
          CASCADE
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_orders_project_order
    ON
      shopee_orders (
        project_id,
        order_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_orders_import_batch
    ON
      shopee_orders (
        import_batch_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_order_items_order
    ON
      shopee_order_items (
        shopee_order_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_order_items_import_batch
    ON
      shopee_order_items (
        import_batch_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_order_items_sku
    ON
      shopee_order_items (
        sku
      );

    CREATE INDEX IF NOT EXISTS
      idx_shopee_order_items_parent_sku
    ON
      shopee_order_items (
        parent_sku
      );
  `);
}
