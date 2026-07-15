import {
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
} from 'node:fs';
import path from 'node:path';

import {
  shell,
} from 'electron';
import {
  DatabaseSync,
} from 'node:sqlite';

import type {
  CreateDatabaseBackupResponse,
  DatabaseBackupInfo,
  ListDatabaseBackupsResponse,
  OpenDatabaseBackupsFolderResponse,
} from '../shared/databaseBackup';

import {
  getDatabase,
  getDatabaseFilePath,
} from './database';
import {
  resolveDatabaseBackupsDirectory,
} from './databasePaths';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';

const BACKUP_FILE_PREFIX =
  'kubo-analytics-backup';

const DEFAULT_RETENTION_LIMIT =
  10;

function getErrorMessage(
  error:
    unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function quoteSqlString(
  value:
    string,
): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function createTimestamp(
  now:
    Date = new Date(),
): string {
  return now
    .toISOString()
    .replace(/[:.]/g, '-');
}

function normalizeRetentionLimit(
  value:
    number | undefined,
): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1
  ) {
    return DEFAULT_RETENTION_LIMIT;
  }

  return value;
}

function ensureDirectory(
  directoryPath:
    string,
): void {
  mkdirSync(
    directoryPath,
    {
      recursive:
        true,
    },
  );
}

function validateBackupFile(
  backupFilePath:
    string,
): {
  status:
    DatabaseBackupInfo['status'];
  integrityMessage:
    string | null;
} {
  let validationDatabase:
    DatabaseSync | null = null;

  try {
    validationDatabase =
      new DatabaseSync(
        backupFilePath,
        {
          readOnly:
            true,
        },
      );

    const result =
      validationDatabase
        .prepare(
          'PRAGMA integrity_check;',
        )
        .get() as
        | {
            integrity_check:
              string;
          }
        | undefined;

    if (
      result?.integrity_check === 'ok'
    ) {
      return {
        status:
          'valid',
        integrityMessage:
          'ok',
      };
    }

    return {
      status:
        'invalid',
      integrityMessage:
        result?.integrity_check ??
        'Integridade nao confirmada.',
    };
  } catch (error) {
    return {
      status:
        'invalid',
      integrityMessage:
        getErrorMessage(error),
    };
  } finally {
    validationDatabase?.close();
  }
}

function createBackupInfo(
  backupFilePath:
    string,
): DatabaseBackupInfo {
  const fileStats =
    statSync(
      backupFilePath,
    );

  const validation =
    validateBackupFile(
      backupFilePath,
    );

  return {
    fileName:
      path.basename(
        backupFilePath,
      ),
    filePath:
      backupFilePath,
    createdAt:
      fileStats.birthtime.toISOString(),
    sizeBytes:
      fileStats.size,
    status:
      validation.status,
    integrityMessage:
      validation.integrityMessage,
  };
}

function listBackupFilePaths(
  backupsDirectory:
    string,
): string[] {
  if (
    !existsSync(
      backupsDirectory,
    )
  ) {
    return [];
  }

  return readdirSync(
    backupsDirectory,
  )
    .filter(
      (fileName) =>
        fileName.startsWith(
          BACKUP_FILE_PREFIX,
        ) &&
        fileName.endsWith(
          '.db',
        ),
    )
    .map(
      (fileName) =>
        path.join(
          backupsDirectory,
          fileName,
        ),
    );
}

function applyRetention(
  backupsDirectory:
    string,
  retentionLimit:
    number,
): void {
  const backupPaths =
    listBackupFilePaths(
      backupsDirectory,
    )
      .map(
        (filePath) => ({
          filePath,
          mtimeMs:
            statSync(
              filePath,
            ).mtimeMs,
        }),
      )
      .sort(
        (left, right) =>
          right.mtimeMs -
          left.mtimeMs,
      );

  backupPaths
    .slice(
      retentionLimit,
    )
    .forEach(
      (backup) => {
        unlinkSync(
          backup.filePath,
        );
      },
    );
}

export function listDatabaseBackupsInDirectory(
  backupsDirectory:
    string,
): ListDatabaseBackupsResponse {
  try {
    const backups =
      listBackupFilePaths(
        backupsDirectory,
      )
        .map(
          createBackupInfo,
        )
        .sort(
          (left, right) =>
            Date.parse(
              right.createdAt,
            ) -
            Date.parse(
              left.createdAt,
            ),
        );

    return {
      backups,
    };
  } catch (error) {
    return {
      backups: [],
      error:
        `Nao foi possivel listar os backups. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function createDatabaseBackupInDatabase({
  database,
  databaseFilePath,
  backupsDirectory,
  reason,
  retentionLimit,
  now = new Date(),
}: {
  database:
    DatabaseSync;
  databaseFilePath:
    string;
  backupsDirectory:
    string;
  reason:
    'manual' | 'migration';
  retentionLimit?:
    number;
  now?:
    Date;
}): CreateDatabaseBackupResponse {
  const operationId =
    createOperationLogInDatabase(
      database,
      {
        operationType:
          'database_backup',
        friendlyMessage:
          reason === 'manual'
            ? 'Backup manual iniciado.'
            : 'Backup automatico antes da migracao iniciado.',
        summary: {
          reason,
        },
      },
    );

  try {
    if (
      !existsSync(
        databaseFilePath,
      )
    ) {
      throw new Error(
        'O arquivo do banco de dados nao foi encontrado.',
      );
    }

    ensureDirectory(
      backupsDirectory,
    );

    const backupFilePath =
      path.join(
        backupsDirectory,
        `${BACKUP_FILE_PREFIX}-${createTimestamp(now)}.db`,
      );

    database.exec(
      'PRAGMA wal_checkpoint(TRUNCATE);',
    );

    database.exec(
      `VACUUM INTO ${quoteSqlString(backupFilePath)};`,
    );

    const backup =
      createBackupInfo(
        backupFilePath,
      );

    if (
      backup.status !== 'valid'
    ) {
      throw new Error(
        backup.integrityMessage ??
        'O backup criado nao passou na validacao de integridade.',
      );
    }

    applyRetention(
      backupsDirectory,
      normalizeRetentionLimit(
        retentionLimit,
      ),
    );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'success',
        friendlyMessage:
          'Backup do banco criado com sucesso.',
        summary: {
          reason,
          backupPath:
            backup.filePath,
          sizeBytes:
            backup.sizeBytes,
          status:
            backup.status,
        },
      },
    );

    return {
      backup,
    };
  } catch (error) {
    const message =
      getErrorMessage(
        error,
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'DATABASE_BACKUP_FAILED',
        friendlyMessage:
          'Nao foi possivel criar o backup do banco.',
        technicalMessage:
          message,
      },
    );

    return {
      backup:
        null,
      error:
        `Nao foi possivel criar o backup do banco. Detalhe: ${message}`,
    };
  }
}

export function createDatabaseBackup(
  retentionLimit?:
    number,
): CreateDatabaseBackupResponse {
  const database =
    getDatabase();

  const databaseFilePath =
    getDatabaseFilePath();

  return createDatabaseBackupInDatabase({
    database,
    databaseFilePath,
    backupsDirectory:
      resolveDatabaseBackupsDirectory(
        databaseFilePath,
      ),
    reason:
      'manual',
    retentionLimit,
  });
}

export function listDatabaseBackups():
ListDatabaseBackupsResponse {
  const databaseFilePath =
    getDatabaseFilePath();

  return listDatabaseBackupsInDirectory(
    resolveDatabaseBackupsDirectory(
      databaseFilePath,
    ),
  );
}

export async function openDatabaseBackupsFolder():
Promise<OpenDatabaseBackupsFolderResponse> {
  try {
    const databaseFilePath =
      getDatabaseFilePath();

    const folderPath =
      resolveDatabaseBackupsDirectory(
        databaseFilePath,
      );

    ensureDirectory(
      folderPath,
    );

    const error =
      await shell.openPath(
        folderPath,
      );

    if (error) {
      return {
        folderPath,
        error,
      };
    }

    return {
      folderPath,
    };
  } catch (error) {
    return {
      folderPath:
        null,
      error:
        `Nao foi possivel abrir a pasta de backups. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}
