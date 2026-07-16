export type AutoUpdateState =
  | 'disabled'
  | 'unavailable'
  | 'idle'
  | 'checking'
  | 'available'
  | 'not_available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface AutoUpdateStatus {
  enabled:
    boolean;
  state:
    AutoUpdateState;
  installedVersion:
    string;
  availableVersion:
    string | null;
  updateUrl:
    string | null;
  channel:
    string;
  progress:
    number | null;
  error:
    string | null;
  lastCheckedAt:
    string | null;
  history:
    AutoUpdateHistoryItem[];
}

export interface AutoUpdateHistoryItem {
  id:
    number;
  action:
    string;
  state:
    AutoUpdateState;
  message:
    string | null;
  createdAt:
    string;
}

export interface GetAutoUpdateStatusRequest {
  projectId:
    number;
}

export interface GetAutoUpdateStatusResponse {
  status:
    AutoUpdateStatus | null;
  error?:
    string;
}

export interface CheckForUpdateRequest {
  projectId:
    number;
  updateUrl?:
    string | null;
}

export interface CheckForUpdateResponse {
  status:
    AutoUpdateStatus | null;
  error?:
    string;
}
