import type {
  ProfitabilityPeriodRequest,
  ProfitabilityResponse,
} from './profitability';

export const PROFITABILITY_IPC_CHANNELS = {
  getShopeeProfitability:
    'database:get-shopee-profitability',
} as const;

export interface ProfitabilityElectronAPI {
  getShopeeProfitability: (
    request:
      ProfitabilityPeriodRequest,
  ) => Promise<ProfitabilityResponse>;
}
