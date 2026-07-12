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
  return String(
    value ?? '',
  )
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .trim()
    .toLowerCase();
}

function classifyStatus(
  statusLabel,
) {
  const normalizedStatus =
    normalizeText(
      statusLabel,
    );

  if (
    normalizedStatus.includes(
      'complet',
    ) ||
    normalizedStatus.includes(
      'concluid',
    ) ||
    normalizedStatus.includes(
      'completed',
    ) ||
    normalizedStatus.includes(
      'sucesso',
    ) ||
    normalizedStatus.includes(
      'aprovad',
    )
  ) {
    return 'completed';
  }

  if (
    normalizedStatus.includes(
      'pendent',
    ) ||
    normalizedStatus.includes(
      'processando',
    ) ||
    normalizedStatus.includes(
      'em processamento',
    ) ||
    normalizedStatus.includes(
      'aguardando',
    )
  ) {
    return 'pending';
  }

  if (
    normalizedStatus.includes(
      'cancelad',
    ) ||
    normalizedStatus.includes(
      'cancelled',
    ) ||
    normalizedStatus.includes(
      'canceled',
    ) ||
    normalizedStatus.includes(
      'estornad',
    ) ||
    normalizedStatus.includes(
      'revertid',
    )
  ) {
    return 'cancelled';
  }

  if (
    normalizedStatus.includes(
      'falhou',
    ) ||
    normalizedStatus.includes(
      'failed',
    ) ||
    normalizedStatus.includes(
      'erro',
    ) ||
    normalizedStatus.includes(
      'recusad',
    )
  ) {
    return 'failed';
  }

  return 'unknown';
}

function createBackupPath(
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
    `${databasePath}.before-status-fix-${timestamp}.bak`
  );
}

function convertToNumber(
  value,
) {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (
    typeof value === 'bigint'
  ) {
    return Number(value);
  }

  const parsedValue =
    Number(value);

  return Number.isFinite(
    parsedValue,
  )
    ? parsedValue
    : 0;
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

    const backupPath =
      createBackupPath(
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

    try {
      const rows =
        database
          .prepare(`
            SELECT
              id,
              status,
              status_label

            FROM
              shopee_balance_transactions

            ORDER BY
              id ASC;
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
            status = ?

          WHERE
            id = ?;
        `);

      let updatedCount = 0;
      let unchangedCount = 0;

      database.exec(
        'BEGIN IMMEDIATE;',
      );

      try {
        rows.forEach(
          (row) => {
            const currentStatus =
              String(
                row.status ??
                'unknown',
              );

            const correctedStatus =
              classifyStatus(
                row.status_label,
              );

            if (
              currentStatus ===
              correctedStatus
            ) {
              unchangedCount += 1;
              return;
            }

            updateStatement.run(
              correctedStatus,
              row.id,
            );

            updatedCount += 1;
          },
        );

        database.exec(
          'COMMIT;',
        );
      } catch (error) {
        database.exec(
          'ROLLBACK;',
        );

        throw error;
      }

      console.log(
        `Atualizados: ${updatedCount}`,
      );

      console.log(
        `Inalterados: ${unchangedCount}`,
      );

      const statusRows =
        database
          .prepare(`
            SELECT
              status,
              status_label,
              COUNT(*)
                AS transaction_count

            FROM
              shopee_balance_transactions

            GROUP BY
              status,
              status_label

            ORDER BY
              transaction_count DESC,
              status ASC,
              status_label ASC;
          `)
          .all();

      console.log(
        '\nStatus após a correção:',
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
          }),
        ),
      );
    } finally {
      database.close();
    }
  })
  .catch((error) => {
    console.error(
      'Falha ao corrigir os status armazenados:',
      error,
    );

    process.exitCode = 1;
  })
  .finally(() => {
    app.quit();
  });
