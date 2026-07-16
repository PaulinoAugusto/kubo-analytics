import type {
  GetAboutInfoResponse,
} from './about';

export const ABOUT_IPC_CHANNELS = {
  getAboutInfo:
    'about:get-info',
} as const;

export interface AboutElectronAPI {
  getAboutInfo: (
  ) => Promise<GetAboutInfoResponse>;
}
