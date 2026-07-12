const { app } = require('electron');

app
  .whenReady()
  .then(() => {
    const {
      DatabaseSync,
    } = require('node:sqlite');

    const database =
      new DatabaseSync(':memory:');

    try {
      database.exec(`
        CREATE TABLE health_check (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          message TEXT NOT NULL
        );
      `);

      const insertStatement =
        database.prepare(`
          INSERT INTO health_check (
            message
          )
          VALUES (?);
        `);

      insertStatement.run(
        'SQLite funcionando',
      );

      const result =
        database
          .prepare(`
            SELECT
              id,
              message
            FROM health_check
            LIMIT 1;
          `)
          .get();

      console.log(
        `SQLite OK | Electron ${process.versions.electron} | Node ${process.versions.node}`,
      );

      console.log(
        `Registro: ${result.id} - ${result.message}`,
      );
    } finally {
      database.close();
    }
  })
  .catch((error) => {
    console.error(
      'Falha no teste do SQLite:',
      error,
    );

    process.exitCode = 1;
  })
  .finally(() => {
    app.quit();
  });