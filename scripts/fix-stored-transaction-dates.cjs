const {
  app,
} = require('electron');

const {
  copyFileSync,
  existsSync,
} = require('node:fs');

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

function padNumber(
  value,
) {
  return String(value)
    .padStart(2, '0');
}

function createLocalIsoDate(
  year,
  month,
  day,
  hour = 0,
  minute = 0,
  second = 0,
) {
  return (
    `${year}-` +
    `${padNumber(month)}-` +
    `${padNumber(day)}T` +
    `${padNumber(hour)}:` +
    `${padNumber(minute)}:` +
    `${padNumber(second)}`
  );
}

function parseOriginalDate(
  value,
) {
  const text =
    String(value ?? '').trim();

  if (!text) {
    return null;
  }

  const databaseDateMatch =
    text.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
    );

  if (databaseDateMatch) {
    return createLocalIsoDate(
      Number(databaseDateMatch[1]),
      Number(databaseDateMatch[2]),
      Number(databaseDateMatch[3]),
      Number(databaseDateMatch[4] ?? 0),
      Number(databaseDateMatch[5] ?? 0),
      Number(databaseDateMatch[6] ?? 0),
    );
  }

  const brazilianDateMatch =
    text.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
    );

  if (brazilianDateMatch) {
    return createLocalIsoDate(
      Number(brazilianDateMatch[3]),
      Number(brazilianDateMatch[2]),
      Number(brazilianDateMatch[1]),
      Number(brazilianDateMatch[4] ?? 0),
      Number(brazilianDateMatch[5] ?? 0),
      Number(brazilianDateMatch[6] ?? 0),
    );
  }

  return null;
}

function getOriginalDateFromRawJson(
  rawJson,
) {
  try {
    const raw =
      JSON.parse(rawJson);

    const dateEntry =
      Object.entries(raw).find(
        ([key]) => {
          const normalizedKey =
            normalizeText(key);

          return (
            normalizedKey === 'data' ||
            normalizedKey === 'date'
          );
        },
      );

    if (!dateEntry) {
      return null;
    }

    return parseOriginalDate(
      dateEntry[1],
    );
  } catch {
    return null;
  }
}

function createBackupFilePath(
  databasePath,
) {
  const timestamp =
    new Date()
      .toISOString()
      .replace(
        /[:.]/g,
        '-',
      );

  return (
    `${databasePath}.` +
    `before-date-fix-${timestamp}.bak`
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

    /*
     * Primeiro força a gravação de qualquer
     * conteúdo pendente do arquivo WAL.
     */
    const checkpointDatabase =
      new DatabaseSync(
        databasePath,
      );

    try {
      checkpointDatabase.exec(
        'PRAGMA wal_checkpoint(FULL);',
      );
    } finally {
      checkpointDatabase.close();
    }

    const backupPath =
      createBackupFilePath(
        databasePath,
      );

    copyFileSync(
      databasePath,
      backupPath,
    );

    console.log(
      `Backup criado: ${backupPath}`,
    );

    const database =
      new DatabaseSync(
        databasePath,
      );

    let transactionStarted =
      false;

    try {
      const rows =
        database
          .prepare(`
            SELECT
              id,
              transaction_date,
              raw_json

            FROM
              shopee_balance_transactions

            ORDER BY
              id;
          `)
          .all();

      console.log(
        `Registros encontrados: ${rows.length}`,
      );

      const updateStatement =
        database.prepare(`
          UPDATE
            shopee_balance_transactions

          SET
            transaction_date = ?

          WHERE
            id = ?;
        `);

      let updatedCount = 0;
      let unchangedCount = 0;
      let invalidCount = 0;

      database.exec(
        'BEGIN IMMEDIATE;',
      );

      transactionStarted = true;

      for (const row of rows) {
        const correctedDate =
          getOriginalDateFromRawJson(
            row.raw_json,
          );

        if (!correctedDate) {
          invalidCount += 1;
          continue;
        }

        if (
          correctedDate ===
          row.transaction_date
        ) {
          unchangedCount += 1;
          continue;
        }

        updateStatement.run(
          correctedDate,
          row.id,
        );

        updatedCount += 1;
      }

      database.exec(
        'COMMIT;',
      );

      transactionStarted = false;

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

      const latestTransaction =
        database
          .prepare(`
            SELECT
              source_row_number,
              transaction_date,
              balance_after

            FROM
              shopee_balance_transactions

            WHERE
              transaction_date
              IS NOT NULL

            ORDER BY
              transaction_date
              DESC,

              id
              DESC

            LIMIT 1;
          `)
          .get();

      console.log(
        '\nCorreção concluída:',
      );

      console.table([
        {
          atualizados:
            updatedCount,

          inalterados:
            unchangedCount,

          invalidos:
            invalidCount,

          total:
            rows.length,
        },
      ]);

      console.log(
        '\nPeríodo após a correção:',
      );

      console.table([
        period,
      ]);

      console.log(
        '\nTransação cronologicamente mais recente:',
      );

      console.table([
        latestTransaction,
      ]);
    } catch (error) {
      if (transactionStarted) {
        try {
          database.exec(
            'ROLLBACK;',
          );
        } catch (
          rollbackError
        ) {
          console.error(
            'Não foi possível desfazer a alteração:',
            rollbackError,
          );
        }
      }

      throw error;
    } finally {
      database.close();
    }
  })
  .catch((error) => {
    console.error(
      'Falha ao corrigir as datas:',
      error,
    );

    process.exitCode = 1;
  })
  .finally(() => {
    app.quit();
  });