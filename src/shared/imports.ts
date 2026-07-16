export const IPC_CHANNELS = {
  selectImportFiles:
    'imports:select-files',

  analyzeImportFiles:
    'imports:analyze-files',

  parseShopeeBalanceReport:
    'imports:parse-shopee-balance-report',

  parseShopeeOrdersReport:
    'imports:parse-shopee-orders-report',
} as const;

export type MarketplaceId =
  | 'shopee'
  | 'tiktok_shop'
  | 'mercado_livre'
  | 'unknown';

export type ImportReportType =
  | 'shopee_balance_transactions'
  | 'shopee_orders'
  | 'tiktok_shop_orders'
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

export type ShopeeOrderStatus =
  | 'completed'
  | 'cancelled'
  | 'shipping'
  | 'pending'
  | 'return_refund'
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
  result:
    ShopeeBalanceParseResult | null;

  operationId?:
    string;

  error?:
    string;
}

export interface ShopeeOrderLine {
  sourceRowNumber: number;

  orderId: string;

  status:
    ShopeeOrderStatus;

  statusLabel:
    string;

  returnRefundStatus:
    string | null;

  createdAt:
    string | null;

  paidAt:
    string | null;

  completedAt:
    string | null;

  parentSku:
    string | null;

  sku:
    string | null;

  productName:
    string;

  variationName:
    string | null;

  originalPrice:
    number | null;

  agreedPrice:
    number | null;

  quantity:
    number;

  returnedQuantity:
    number;

  productSubtotal:
    number | null;

  transactionFee:
    number | null;

  grossCommissionFee:
    number | null;

  netCommissionFee:
    number | null;

  grossServiceFee:
    number | null;

  netServiceFee:
    number | null;

  orderTotal:
    number | null;

  globalTotal:
    number | null;

  estimatedShippingFee:
    number | null;

  raw:
    Record<string, string>;
}

export interface ShopeeOrdersParseSummary {
  totalRows:
    number;

  parsedRows:
    number;

  invalidRows:
    number;

  uniqueOrders:
    number;

  uniqueSkus:
    number;

  quantitySold:
    number;

  quantityReturned:
    number;

  productSubtotal:
    number;

  transactionFees:
    number;

  netCommissionFees:
    number;

  netServiceFees:
    number;
}

export interface ShopeeOrdersParseResult {
  orderLines:
    ShopeeOrderLine[];

  summary:
    ShopeeOrdersParseSummary;

  errors:
    string[];
}

export interface TiktokShopOrderLine {
  sourceRowNumber:
    number;
  orderId:
    string;
  itemId:
    string | null;
  shopName:
    string | null;
  status:
    string;
  createdAt:
    string | null;
  paidAt:
    string | null;
  cancelledAt:
    string | null;
  sku:
    string | null;
  productName:
    string;
  variationName:
    string | null;
  quantity:
    number;
  currency:
    string | null;
  itemPrice:
    number | null;
  discount:
    number | null;
  fees:
    number | null;
  shipping:
    number | null;
  refund:
    number | null;
  raw:
    Record<string, string>;
}

export interface TiktokShopOrdersParseResult {
  orderLines:
    TiktokShopOrderLine[];
  summary: {
    totalRows:
      number;
    parsedRows:
      number;
    invalidRows:
      number;
    uniqueOrders:
      number;
    quantitySold:
      number;
    grossSales:
      number;
    discounts:
      number;
    fees:
      number;
    refunds:
      number;
    experimental:
      true;
  };
  errors:
    string[];
}

export interface ParseShopeeOrdersRequest {
  filePath:
    string;

  sheetName:
    string;
}

export interface ParseShopeeOrdersResponse {
  result:
    ShopeeOrdersParseResult | null;

  operationId?:
    string;

  error?:
    string;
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

  parseShopeeOrdersReport: (
    request: ParseShopeeOrdersRequest,
  ) => Promise<ParseShopeeOrdersResponse>;
}
