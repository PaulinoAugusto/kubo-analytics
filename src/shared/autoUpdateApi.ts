import type {
  CheckForUpdateRequest,
  CheckForUpdateResponse,
  GetAutoUpdateStatusRequest,
  GetAutoUpdateStatusResponse,
} from './autoUpdate';

export const AUTO_UPDATE_IPC_CHANNELS = {
  getStatus:
    'auto-update:get-status',
  checkForUpdate:
    'auto-update:check-for-update',
} as const;

export interface AutoUpdateElectronAPI {
  getAutoUpdateStatus: (
    request:
      GetAutoUpdateStatusRequest,
  ) => Promise<GetAutoUpdateStatusResponse>;

  checkForUpdate: (
    request:
      CheckForUpdateRequest,
  ) => Promise<CheckForUpdateResponse>;
}
