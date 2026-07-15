import type {
  ImportReportType,
  ImportSheetSummary,
  MarketplaceId,
  SelectedImportFile,
  ShopeeBalanceParseResult,
  ShopeeOrdersParseResult,
} from './imports';

export interface SaveShopeeBalanceImportRequest {
  projectId?: number;

  operationId?:
    string;

  file:
    SelectedImportFile;

  sheet:
    ImportSheetSummary;

  result:
    ShopeeBalanceParseResult;
}

export interface SaveShopeeOrdersImportRequest {
  projectId?: number;

  operationId?:
    string;

  file:
    SelectedImportFile;

  sheet:
    ImportSheetSummary;

  result:
    ShopeeOrdersParseResult;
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

export type SaveShopeeOrdersImportStatus =
  | 'saved'
  | 'duplicate'
  | 'error';

export interface SaveShopeeOrdersImportResponse {
  status:
    SaveShopeeOrdersImportStatus;

  importBatchId:
    number | null;

  insertedOrders:
    number;

  insertedItems:
    number;

  message:
    string;
}

export interface SavedShopeeBalanceImportSummary {
  importBatchId:
    number;

  projectId:
    number;

  projectName:
    string;

  fileName:
    string;

  originalFilePath:
    string;

  fileExtension:
    string;

  fileSize:
    number;

  marketplace:
    MarketplaceId;

  reportType:
    ImportReportType;

  status:
    string;

  importedAt:
    string;

  sheetName:
    string;

  rowCount:
    number;

  columnCount:
    number;

  identificationConfidence:
    number;

  transactionCount:
    number;

  inflow:
    number;

  outflow:
    number;

  netMovement:
    number;

  endingBalance:
    number | null;
}

export interface GetSavedShopeeBalanceImportsResponse {
  imports:
    SavedShopeeBalanceImportSummary[];

  error?: string;
}
