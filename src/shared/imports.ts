export const IPC_CHANNELS = {
  selectImportFiles: 'imports:select-files',
  analyzeImportFiles: 'imports:analyze-files',
} as const;

export type MarketplaceId =
  | 'shopee'
  | 'tiktok_shop'
  | 'mercado_livre'
  | 'unknown';

export type ImportReportType =
  | 'shopee_balance_transactions'
  | 'unknown';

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

export interface ImportReportIdentification {
  marketplace: MarketplaceId;
  reportType: ImportReportType;
  label: string;
  confidence: number;
  matchedHeaders: string[];
}

export interface ImportSheetSummary {
  name: string;
  rowCount: number;
  dataRowCount: number;
  columnCount: number;
  headers: string[];
  identification: ImportReportIdentification;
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
  selectImportFiles:
    () => Promise<SelectImportFilesResult>;

  analyzeImportFiles: (
    filePaths: string[],
  ) => Promise<AnalyzeImportFilesResult>;
}