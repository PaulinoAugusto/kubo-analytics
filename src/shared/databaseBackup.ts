export type DatabaseBackupStatus =
  | 'valid'
  | 'invalid'
  | 'failed';

export interface DatabaseBackupInfo {
  fileName: string;
  filePath: string;
  createdAt: string;
  sizeBytes: number;
  status: DatabaseBackupStatus;
  integrityMessage: string | null;
}

export interface CreateDatabaseBackupRequest {
  retentionLimit?: number;
}

export interface CreateDatabaseBackupResponse {
  backup: DatabaseBackupInfo | null;
  error?: string;
}

export interface ListDatabaseBackupsResponse {
  backups: DatabaseBackupInfo[];
  error?: string;
}

export interface OpenDatabaseBackupsFolderResponse {
  folderPath: string | null;
  error?: string;
}
