import {
  app,
} from 'electron';
import path from 'node:path';

const DATABASE_FILE_NAME =
  'kubo-analytics.db';

const BACKUP_DIRECTORY_NAME =
  'database-backups';

export function resolveDatabaseFilePath():
string {
  return process.env.KUBO_ANALYTICS_DB_PATH
    ? path.resolve(
      process.env.KUBO_ANALYTICS_DB_PATH,
    )
    : path.join(
      app.getPath(
        'userData',
      ),
      DATABASE_FILE_NAME,
    );
}

export function resolveDatabaseBackupsDirectory(
  databaseFilePath:
    string,
): string {
  if (
    process.env.KUBO_ANALYTICS_BACKUP_DIR
  ) {
    return process.env
      .KUBO_ANALYTICS_BACKUP_DIR;
  }

  if (
    process.env.KUBO_ANALYTICS_DB_PATH
  ) {
    return path.join(
      path.dirname(
        databaseFilePath,
      ),
      BACKUP_DIRECTORY_NAME,
    );
  }

  return path.join(
    app.getPath('userData'),
    BACKUP_DIRECTORY_NAME,
  );
}
