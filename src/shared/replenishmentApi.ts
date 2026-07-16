import type {
  GetReplenishmentPlanRequest,
  GetReplenishmentPlanResponse,
} from './replenishment';

export const REPLENISHMENT_IPC_CHANNELS = {
  getPlan:
    'replenishment:get-plan',
} as const;

export interface ReplenishmentElectronAPI {
  getReplenishmentPlan:
    (
      request:
        GetReplenishmentPlanRequest,
    ) => Promise<GetReplenishmentPlanResponse>;
}
