export const IPC_CHANNELS = {
  selectImportFiles: 'imports:select-files',
  analyzeImportFiles: 'imports:analyze-files',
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

export interface ImportSheetSummary {
  name: string;
  rowCount: number;
  dataRowCount: number;
  columnCount: number;
  headers: string[];
}

export interface ImportFileAnalysis {
  file: SelectedImportFile;
  status: 'ready' | 'error';
  sheetCount: number;
  sheets: ImportSheetSummary[];
  error?: string;
}

export interface AnalyzeImportFilesResult {
  files: ImportFileAnalysis[];
  error?: string;
}

export interface KuboElectronAPI {
  selectImportFiles: () => Promise<SelectImportFilesResult>;

  analyzeImportFiles: (
    filePaths: string[],
  ) => Promise<AnalyzeImportFilesResult>;
}