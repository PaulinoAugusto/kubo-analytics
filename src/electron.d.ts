import type {
  KuboElectronAPI,
} from './shared/imports';

export {};

declare global {
  interface Window {
    kuboAPI: KuboElectronAPI;
  }
}