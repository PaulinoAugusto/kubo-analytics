import type {
  GetOperationalSettingsRequest,
  GetOperationalSettingsResponse,
  RestoreOperationalSettingsRequest,
  RestoreOperationalSettingsResponse,
  SaveOperationalSettingsRequest,
  SaveOperationalSettingsResponse,
} from './settings';

export const SETTINGS_IPC_CHANNELS = {
  getOperationalSettings:
    'settings:get-operational-settings',
  saveOperationalSettings:
    'settings:save-operational-settings',
  restoreOperationalSettings:
    'settings:restore-operational-settings',
} as const;

export interface SettingsElectronAPI {
  getOperationalSettings: (
    request:
      GetOperationalSettingsRequest,
  ) => Promise<GetOperationalSettingsResponse>;

  saveOperationalSettings: (
    request:
      SaveOperationalSettingsRequest,
  ) => Promise<SaveOperationalSettingsResponse>;

  restoreOperationalSettings: (
    request:
      RestoreOperationalSettingsRequest,
  ) => Promise<RestoreOperationalSettingsResponse>;
}
