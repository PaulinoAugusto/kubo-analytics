const {
  app,
} = require('electron');

const {
  existsSync,
} = require('node:fs');

const path =
  require('node:path');

function convertToNumber(
  value,
) {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  const convertedValue =
    Number(value);

  return Number.isFinite(
    convertedValue,
  )
    ? convertedValue
    : 0;
}

function formatCurrency(
  value,
) {
  return new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  ).format(
    convertToNumber(value),
  );
}

app
  .whenReady()
  .then(() => {
    const {
      DatabaseSync,
    } = require('node:sqlite');

    const appDataPath =
      process.env.APPDATA;

    if (!appDataPath) {
      throw new Error(
        'A variável APPDATA não está disponível.',
      );
    }

    const databasePath =
      path.join(
        appDataPath,
        'kubo-analytics',
        'kubo-analytics.db',
      );

    if (
      !existsSync(
        databasePath,
      )
    ) {
      throw new Error(
        `O banco não foi encontrado: ${databasePath}`,
      );
    }

    const database =
      new DatabaseSync(
        databasePath,
        {
          readOnly: true,
        },
      );

    try {
      console.log(
        `Banco analisado: ${databasePath}`,
      );

      const typeRows =
        database
          .prepare(`
            SELECT
              CASE
                WHEN
                  TRIM(
                    transaction_type
                  ) = ''
                THEN
                  'Não informado'
                ELSE
                  transaction_type
              END
                AS transaction_type,

              direction,

              status,

              COUNT(*)
                AS transaction_count,

              COALESCE(
                SUM(
                  ABS(
                    COALESCE(
                      amount,
                      0
                    )
                  )
                ),
                0
              )
                AS total_amount

            FROM
              shopee_balance_transactions

            GROUP BY
              transaction_type,
              direction,
              status

            ORDER BY
              total_amount DESC,
              transaction_count DESC,
              transaction_type ASC;
          `)
          .all();

      console.log(
        '\nTipos de transação:',
      );

      console.table(
        typeRows.map(
          (row) => ({
            tipo:
              row.transaction_type,

            direcao:
              row.direction,

            status:
              row.status,

            quantidade:
              convertToNumber(
                row.transaction_count,
              ),

            valor_total:
              formatCurrency(
                row.total_amount,
              ),
          }),
        ),
      );

      const directionRows =
        database
          .prepare(`
            SELECT
              direction,

              COUNT(*)
                AS transaction_count,

              COALESCE(
                SUM(
                  ABS(
                    COALESCE(
                      amount,
                      0
                    )
                  )
                ),
                0
              )
                AS total_amount

            FROM
              shopee_balance_transactions

            GROUP BY
              direction

            ORDER BY
              total_amount DESC;
          `)
          .all();

      console.log(
        '\nResumo por direção:',
      );

      console.table(
        directionRows.map(
          (row) => ({
            direcao:
              row.direction,

            quantidade:
              convertToNumber(
                row.transaction_count,
              ),

            valor_total:
              formatCurrency(
                row.total_amount,
              ),
          }),
        ),
      );

      const statusRows =
        database
          .prepare(`
            SELECT
              status,

              CASE
                WHEN
                  TRIM(
                    status_label
                  ) = ''
                THEN
                  'Não informado'
                ELSE
                  status_label
              END
                AS status_label,

              COUNT(*)
                AS transaction_count,

              COALESCE(
                SUM(
                  ABS(
                    COALESCE(
                      amount,
                      0
                    )
                  )
                ),
                0
              )
                AS total_amount

            FROM
              shopee_balance_transactions

            GROUP BY
              status,
              status_label

            ORDER BY
              transaction_count DESC,
              total_amount DESC;
          `)
          .all();

      console.log(
        '\nStatus encontrados:',
      );

      console.table(
        statusRows.map(
          (row) => ({
            status_interno:
              row.status,

            status_original:
              row.status_label,

            quantidade:
              convertToNumber(
                row.transaction_count,
              ),

            valor_total:
              formatCurrency(
                row.total_amount,
              ),
          }),
        ),
      );

      const descriptionRows =
        database
          .prepare(`
            SELECT
              description,

              direction,

              COUNT(*)
                AS transaction_count,

              COALESCE(
                SUM(
                  ABS(
                    COALESCE(
                      amount,
                      0
                    )
                  )
                ),
                0
              )
                AS total_amount

            FROM
              shopee_balance_transactions

            WHERE
              TRIM(
                description
              ) <> ''

            GROUP BY
              description,
              direction

            ORDER BY
              total_amount DESC,
              transaction_count DESC

            LIMIT 30;
          `)
          .all();

      console.log(
        '\n30 descrições com maior movimentação:',
      );

      console.table(
        descriptionRows.map(
          (row) => ({
            descricao:
              row.description,

            direcao:
              row.direction,

            quantidade:
              convertToNumber(
                row.transaction_count,
              ),

            valor_total:
              formatCurrency(
                row.total_amount,
              ),
          }),
        ),
      );
    } finally {
      database.close();
    }
  })
  .catch((error) => {
    console.error(
      'Falha ao analisar os tipos de transação:',
      error,
    );

    process.exitCode = 1;
  })
  .finally(() => {
    app.quit();
  });