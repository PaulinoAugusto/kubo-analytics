const {
  app,
} = require('electron');

const path =
  require('node:path');

function normalizeText(
  value,
) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .toLowerCase()
    .replace(
      /[^a-z0-9]+/g,
      ' ',
    )
    .trim();
}

function getRawDate(
  rawJson,
) {
  try {
    const raw =
      JSON.parse(rawJson);

    const dateEntry =
      Object.entries(raw).find(
        ([key]) =>
          normalizeText(key) ===
          'data',
      );

    return dateEntry
      ? String(dateEntry[1])
      : 'Não encontrada';
  } catch {
    return 'JSON inválido';
  }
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

      const period =
        database
          .prepare(`
            SELECT
              MIN(transaction_date)
                AS first_date,

              MAX(transaction_date)
                AS last_date,

              COUNT(*)
                AS transaction_count

            FROM
              shopee_balance_transactions;
          `)
          .get();

      console.log(
        '\nResumo do período:',
      );

      console.table([
        period,
      ]);

      const aprilRows =
        database
          .prepare(`
            SELECT
              source_row_number,
              transaction_date,
              transaction_type,
              description,
              direction,
              amount,
              balance_after,
              raw_json

            FROM
              shopee_balance_transactions

            WHERE
              SUBSTR(
                transaction_date,
                1,
                10
              ) = '2026-04-01'

            ORDER BY
              transaction_date,
              id;
          `)
          .all();

      console.log(
        '\nTransações classificadas como 01/04/2026:',
      );

      console.table(
        aprilRows.map(
          (row) => ({
            linha:
              row.source_row_number,

            data_convertida:
              row.transaction_date,

            data_original:
              getRawDate(
                row.raw_json,
              ),

            tipo:
              row.transaction_type,

            descricao:
              row.description,

            direcao:
              row.direction,

            valor:
              row.amount,

            saldo:
              row.balance_after,
          }),
        ),
      );

      const latestByDate =
        database
          .prepare(`
            SELECT
              source_row_number,
              transaction_date,
              balance_after,
              raw_json

            FROM
              shopee_balance_transactions

            WHERE
              balance_after
              IS NOT NULL

            ORDER BY
              transaction_date
              DESC,

              id
              DESC

            LIMIT 5;
          `)
          .all();

      console.log(
        '\nÚltimos registros por data:',
      );

      console.table(
        latestByDate.map(
          (row) => ({
            linha:
              row.source_row_number,

            data_convertida:
              row.transaction_date,

            data_original:
              getRawDate(
                row.raw_json,
              ),

            saldo:
              row.balance_after,
          }),
        ),
      );

      const latestBySourceRow =
        database
          .prepare(`
            SELECT
              source_row_number,
              transaction_date,
              balance_after,
              raw_json

            FROM
              shopee_balance_transactions

            WHERE
              balance_after
              IS NOT NULL

            ORDER BY
              source_row_number
              DESC,

              id
              DESC

            LIMIT 5;
          `)
          .all();

      console.log(
        '\nÚltimos registros pela posição na planilha:',
      );

      console.table(
        latestBySourceRow.map(
          (row) => ({
            linha:
              row.source_row_number,

            data_convertida:
              row.transaction_date,

            data_original:
              getRawDate(
                row.raw_json,
              ),

            saldo:
              row.balance_after,
          }),
        ),
      );
    } finally {
      database.close();
    }
  })
  .catch((error) => {
    console.error(
      'Falha ao diagnosticar o banco:',
      error,
    );

    process.exitCode = 1;
  })
  .finally(() => {
    app.quit();
  });