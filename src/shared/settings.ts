export type AppLogLevel =
  | 'error'
  | 'warn'
  | 'info'
  | 'debug';

export type AppUpdateChannel =
  | 'stable'
  | 'beta';

export type AppMarketplace =
  | 'shopee'
  | 'tiktok'
  | 'consolidated';

export interface OperationalSettings {
  projectId:
    number;
  version:
    number;
  currency:
    'BRL';
  locale:
    'pt-BR';
  dateFormat:
    'dd/MM/yyyy';
  lowMarginThreshold:
    number;
  criticalMarginThreshold:
    number;
  lowCoverageDays:
    number;
  excessiveCoverageDays:
    number;
  defaultSafetyStock:
    number;
  salesAveragePeriodDays:
    number;
  allowNegativeStock:
    boolean;
  backupRetentionCount:
    number;
  defaultExportFolder:
    string | null;
  defaultMarketplace:
    AppMarketplace;
  autoUpdateEnabled:
    boolean;
  updateChannel:
    AppUpdateChannel;
  logLevel:
    AppLogLevel;
  localDiagnosticsEnabled:
    boolean;
  restartRequired:
    boolean;
  updatedAt:
    string;
}

export interface GetOperationalSettingsRequest {
  projectId:
    number;
}

export interface GetOperationalSettingsResponse {
  settings:
    OperationalSettings | null;
  error?:
    string;
}

export interface SaveOperationalSettingsRequest {
  projectId:
    number;
  patch:
    Partial<
      Omit<
        OperationalSettings,
        'projectId' | 'version' | 'updatedAt' | 'restartRequired'
      >
    >;
}

export interface SaveOperationalSettingsResponse {
  settings:
    OperationalSettings | null;
  restartRequired:
    boolean;
  error?:
    string;
}

export interface RestoreOperationalSettingsRequest {
  projectId:
    number;
}

export interface RestoreOperationalSettingsResponse {
  settings:
    OperationalSettings | null;
  restartRequired:
    boolean;
  error?:
    string;
}
