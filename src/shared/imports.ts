export const IPC_CHANNELS = {
  selectImportFiles: 'imports:select-files',
} as const;

export interface SelectedImportFile {
  name: string;
  path: string;
  extension: string;
  size: number;
}

export interface SelectImportFilesResult {
  canceled: boolean;
  files: SelectedImportFile[];
  error?: string;
}

export interface KuboElectronAPI {
  selectImportFiles: () => Promise<SelectImportFilesResult>;
}