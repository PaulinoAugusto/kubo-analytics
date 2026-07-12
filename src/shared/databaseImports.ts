import type {
  ImportSheetSummary,
  SelectedImportFile,
  ShopeeBalanceParseResult,
} from './imports';

export interface SaveShopeeBalanceImportRequest {
  projectId?: number;

  file:
    SelectedImportFile;

  sheet:
    ImportSheetSummary;

  result:
    ShopeeBalanceParseResult;
}

export type SaveShopeeBalanceImportStatus =
  | 'saved'
  | 'duplicate'
  | 'error';

export interface SaveShopeeBalanceImportResponse {
  status:
    SaveShopeeBalanceImportStatus;

  importBatchId:
    number | null;

  insertedTransactions:
    number;

  message:
    string;
}