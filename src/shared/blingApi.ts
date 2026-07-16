import type {
  EnqueueBlingSyncRequest,
  EnqueueBlingSyncResponse,
  GetBlingConfigRequest,
  GetBlingConfigResponse,
  GetBlingDiagnosticRequest,
  GetBlingDiagnosticResponse,
  RunBlingQueueRequest,
  RunBlingQueueResponse,
  SaveBlingConfigRequest,
  SaveBlingConfigResponse,
} from './bling';

export const BLING_IPC_CHANNELS = {
  getConfig:
    'bling:get-config',
  saveConfig:
    'bling:save-config',
  enqueueSync:
    'bling:enqueue-sync',
  runQueue:
    'bling:run-queue',
  getDiagnostic:
    'bling:get-diagnostic',
} as const;

export interface BlingElectronAPI {
  getBlingConfig:
    (
      request:
        GetBlingConfigRequest,
    ) => Promise<GetBlingConfigResponse>;
  saveBlingConfig:
    (
      request:
        SaveBlingConfigRequest,
    ) => Promise<SaveBlingConfigResponse>;
  enqueueBlingSync:
    (
      request:
        EnqueueBlingSyncRequest,
    ) => Promise<EnqueueBlingSyncResponse>;
  runBlingQueue:
    (
      request:
        RunBlingQueueRequest,
    ) => Promise<RunBlingQueueResponse>;
  getBlingDiagnostic:
    (
      request:
        GetBlingDiagnosticRequest,
    ) => Promise<GetBlingDiagnosticResponse>;
}
