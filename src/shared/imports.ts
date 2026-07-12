export const IPC_CHANNELS = {
  selectImportFiles: 'imports:select-files',
  analyzeImportFiles: 'imports:analyze-files',
  parseShopeeBalanceReport:
    'imports:parse-shopee-balance-report',
} as const;

export type MarketplaceId =
  | 'shopee'
  | 'tiktok_shop'
  | 'mercado_livre'
  | 'unknown';

export type ImportReportType =
  | 'shopee_balance_transactions'
  | 'unknown';

export type TransactionDirection =
  | 'inflow'
  | 'outflow'
  | 'unknown';

export type TransactionStatus =
  | 'completed'
  | 'pending'
  | 'cancelled'
  | 'failed'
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

export interface ShopeeBalanceTransaction {
  sourceRowNumber: number;
  date: string | null;
  transactionType: string;
  description: string;
  orderId: string | null;
  direction: TransactionDirection;
  amount: number | null;
  status: TransactionStatus;
  statusLabel: string;
  balanceAfter: number | null;
  raw: Record<string, string>;
}

export interface ShopeeBalanceParseSummary {
  totalRows: number;
  parsedRows: number;
  invalidRows: number;
  inflow: number;
  outflow: number;
  netMovement: number;
  endingBalance: number | null;
}

export interface ShopeeBalanceParseResult {
  transactions: ShopeeBalanceTransaction[];
  summary: ShopeeBalanceParseSummary;
  errors: string[];
}

export interface ParseShopeeBalanceRequest {
  filePath: string;
  sheetName: string;
}

export interface ParseShopeeBalanceResponse {
  result: ShopeeBalanceParseResult | null;
  error?: string;
}

export interface KuboElectronAPI {
  selectImportFiles:
    () => Promise<SelectImportFilesResult>;

  analyzeImportFiles: (
    filePaths: string[],
  ) => Promise<AnalyzeImportFilesResult>;

  parseShopeeBalanceReport: (
    request: ParseShopeeBalanceRequest,
  ) => Promise<ParseShopeeBalanceResponse>;
}