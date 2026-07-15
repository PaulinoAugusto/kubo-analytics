import type {
  DatabaseSync,
} from 'node:sqlite';

function getExistingColumns(
  database: DatabaseSync,
  tableName: string,
): Set<string> {
  const rows =
    database
      .prepare(
        `PRAGMA table_info(${tableName});`,
      )
      .all() as Array<{
      name:
        string;
    }>;

  return new Set(
    rows.map(
      (row) =>
        row.name,
    ),
  );
}

function addColumnIfMissing(
  database: DatabaseSync,
  tableName: string,
  columnName: string,
  columnDefinition: string,
): void {
  const existingColumns =
    getExistingColumns(
      database,
      tableName,
    );

  if (
    existingColumns.has(
      columnName,
    )
  ) {
    return;
  }

  database.exec(`
    ALTER TABLE
      ${tableName}
    ADD COLUMN
      ${columnDefinition};
  `);
}

export function ensureCostsSchema(
  database: DatabaseSync,
): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS
      product_costs (
        id
          INTEGER
          PRIMARY KEY
          AUTOINCREMENT,

        project_id
          INTEGER
          NOT NULL,

        sku
          TEXT
          NOT NULL,

        product_name
          TEXT
          NOT NULL,

        unit_cost
          REAL
          NOT NULL
          CHECK (
            unit_cost >= 0
          ),

        status
          TEXT
          NOT NULL
          DEFAULT 'active'
          CHECK (
            status IN (
              'active',
              'inactive'
            )
          ),

        effective_from
          TEXT
          NOT NULL,

        created_at
          TEXT
          NOT NULL
          DEFAULT CURRENT_TIMESTAMP,

        updated_at
          TEXT
          NOT NULL
          DEFAULT CURRENT_TIMESTAMP,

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

    CREATE INDEX IF NOT EXISTS
      idx_product_costs_project_id
    ON
      product_costs (
        project_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_product_costs_sku
    ON
      product_costs (
        sku
      );

    CREATE INDEX IF NOT EXISTS
      idx_product_costs_effective_from
    ON
      product_costs (
        effective_from
      );

    CREATE TABLE IF NOT EXISTS
      operating_expenses (
        id
          INTEGER
          PRIMARY KEY
          AUTOINCREMENT,

        project_id
          INTEGER
          NOT NULL,

        expense_date
          TEXT
          NOT NULL,

        category
          TEXT
          NOT NULL
          CHECK (
            category IN (
              'advertising',
              'tax',
              'accounting',
              'software',
              'packaging',
              'freight',
              'payroll',
              'inventory',
              'other'
            )
          ),

        description
          TEXT
          NOT NULL,

        amount
          REAL
          NOT NULL
          CHECK (
            amount >= 0
          ),

        recurrence
          TEXT
          NOT NULL
          DEFAULT 'one_time'
          CHECK (
            recurrence IN (
              'one_time',
              'monthly',
              'weekly',
              'annual'
            )
          ),

        created_at
          TEXT
          NOT NULL
          DEFAULT CURRENT_TIMESTAMP,

        updated_at
          TEXT
          NOT NULL
          DEFAULT CURRENT_TIMESTAMP,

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

    CREATE INDEX IF NOT EXISTS
      idx_operating_expenses_project_id
    ON
      operating_expenses (
        project_id
      );

    CREATE INDEX IF NOT EXISTS
      idx_operating_expenses_expense_date
    ON
      operating_expenses (
        expense_date
      );

    CREATE INDEX IF NOT EXISTS
      idx_operating_expenses_category
    ON
      operating_expenses (
        category
      );
  `);

  addColumnIfMissing(
    database,
    'product_costs',
    'effective_to',
    'effective_to TEXT',
  );

  database.exec(`
    CREATE INDEX IF NOT EXISTS
      idx_product_costs_effective_to
    ON
      product_costs (
        effective_to
      );
  `);
}
