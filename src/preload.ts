import {
  contextBridge,
  ipcRenderer,
} from 'electron';
import {
  ABOUT_IPC_CHANNELS,
  type AboutElectronAPI,
} from './shared/aboutApi';
import type {
  GetAboutInfoResponse,
} from './shared/about';
import {
  BLING_IPC_CHANNELS,
  type BlingElectronAPI,
} from './shared/blingApi';
import {
  AUTO_UPDATE_IPC_CHANNELS,
  type AutoUpdateElectronAPI,
} from './shared/autoUpdateApi';
import type {
  CheckForUpdateRequest,
  CheckForUpdateResponse,
  GetAutoUpdateStatusRequest,
  GetAutoUpdateStatusResponse,
} from './shared/autoUpdate';
import type {
  EnqueueBlingSyncRequest,
  EnqueueBlingSyncResponse,
  GetBlingConfigRequest,
  GetBlingConfigResponse,
  GetBlingDiagnosticRequest,
  GetBlingDiagnosticResponse,
  RunBlingQueueRequest,
  RunBlingQueueResponse,
  SaveBlingConfigRequest,
  SaveBlingConfigResponse,
} from './shared/bling';

import {
  COSTS_IPC_CHANNELS,
  type CostsElectronAPI,
} from './shared/costsApi';

import type {
  CreateOperatingExpenseRequest,
  CreateOperatingExpenseResponse,
  CreateProductCostRequest,
  CreateProductCostResponse,
  CostsResponse,
  DeleteOperatingExpenseRequest,
  DeleteOperatingExpenseResponse,
  DeleteProductCostRequest,
  DeleteProductCostResponse,
  GetCostsRequest,
  UpdateOperatingExpenseRequest,
  UpdateOperatingExpenseResponse,
  UpdateProductCostRequest,
  UpdateProductCostResponse,
} from './shared/costs';

import type {
  DatabaseElectronAPI,
} from './shared/databaseApi';

import {
  DATABASE_IPC_CHANNELS,
} from './shared/databaseApi';
import {
  INVENTORY_IPC_CHANNELS,
  type InventoryElectronAPI,
} from './shared/inventoryApi';
import type {
  CreateInventoryLocationRequest,
  CreateInventoryLocationResponse,
  CreateInventoryMovementRequest,
  CreateInventoryMovementResponse,
  ListInventoryBalancesRequest,
  ListInventoryBalancesResponse,
  ListInventoryMovementsRequest,
  ListInventoryMovementsResponse,
} from './shared/inventory';

import type {
  GetSavedShopeeBalanceImportsResponse,
  SaveShopeeBalanceImportRequest,
  SaveShopeeBalanceImportResponse,
  SaveShopeeOrdersImportRequest,
  SaveShopeeOrdersImportResponse,
} from './shared/databaseImports';

import type {
  MarkDashboardAlertReviewedRequest,
  MarkDashboardAlertReviewedResponse,
  OverviewDashboardRequest,
  OverviewDashboardResponse,
} from './shared/dashboard';

import type {
  ProfitabilityPeriodRequest,
  ProfitabilityResponse,
} from './shared/profitability';

import {
  PROFITABILITY_IPC_CHANNELS,
  type ProfitabilityElectronAPI,
} from './shared/profitabilityApi';
import {
  REPLENISHMENT_IPC_CHANNELS,
  type ReplenishmentElectronAPI,
} from './shared/replenishmentApi';
import {
  REPORTS_IPC_CHANNELS,
  type ReportsElectronAPI,
} from './shared/reportsApi';
import {
  SETTINGS_IPC_CHANNELS,
  type SettingsElectronAPI,
} from './shared/settingsApi';
import type {
  ExportManagementReportRequest,
  ExportManagementReportResponse,
} from './shared/reports';
import type {
  GetOperationalSettingsRequest,
  GetOperationalSettingsResponse,
  RestoreOperationalSettingsRequest,
  RestoreOperationalSettingsResponse,
  SaveOperationalSettingsRequest,
  SaveOperationalSettingsResponse,
} from './shared/settings';
import {
  PURCHASING_IPC_CHANNELS,
  type PurchasingElectronAPI,
} from './shared/purchasingApi';
import type {
  CreatePurchaseOrderRequest,
  CreateSupplierRequest,
  ListPurchaseOrdersRequest,
  ListPurchaseOrdersResponse,
  ListSuppliersRequest,
  ListSuppliersResponse,
  PurchaseOrderMutationResponse,
  ReceivePurchaseOrderRequest,
  ReceivePurchaseOrderResponse,
  SupplierMutationResponse,
} from './shared/purchasing';
import type {
  GetReplenishmentPlanRequest,
  GetReplenishmentPlanResponse,
} from './shared/replenishment';

import type {
  OperationLogComparisonRequest,
  OperationLogComparisonResponse,
  OperationLogDetailsRequest,
  OperationLogDetailsResponse,
  OperationLogDiagnosticRequest,
  OperationLogDiagnosticResponse,
  OperationLogsListRequest,
  OperationLogsListResponse,
} from './shared/operationLogs';

import {
  OPERATION_LOGS_IPC_CHANNELS,
  type OperationLogsElectronAPI,
} from './shared/operationLogsApi';
import {
  PRODUCTS_IPC_CHANNELS,
  type ProductsElectronAPI,
} from './shared/productsApi';
import type {
  ChangeProductStatusRequest,
  CreateProductRequest,
  ListProductLinkIssuesRequest,
  ListProductLinkIssuesResponse,
  ListProductMappingsRequest,
  ListProductMappingsResponse,
  ListProductsRequest,
  ListProductsResponse,
  ProductDetailsResponse,
  ProductMappingMutationResponse,
  ProductMutationResponse,
  UpdateProductRequest,
  UpsertProductMappingRequest,
} from './shared/products';

import type {
  AnalyzeImportFilesResult,
  KuboElectronAPI,
  ParseShopeeBalanceRequest,
  ParseShopeeBalanceResponse,
  ParseShopeeOrdersRequest,
  ParseShopeeOrdersResponse,
  SelectImportFilesResult,
} from './shared/imports';

import {
  IPC_CHANNELS,
} from './shared/imports';

import {
  TRANSACTION_BREAKDOWN_CHANNELS,
  type TransactionBreakdownElectronAPI,
} from './shared/transactionBreakdownApi';

const kuboElectronAPI:
KuboElectronAPI &
DatabaseElectronAPI &
TransactionBreakdownElectronAPI &
ProfitabilityElectronAPI &
OperationLogsElectronAPI &
CostsElectronAPI &
ProductsElectronAPI &
InventoryElectronAPI &
ReplenishmentElectronAPI &
PurchasingElectronAPI &
BlingElectronAPI &
ReportsElectronAPI &
SettingsElectronAPI &
AutoUpdateElectronAPI &
AboutElectronAPI = {
  selectImportFiles:
    (): Promise<SelectImportFilesResult> =>
      ipcRenderer.invoke(
        IPC_CHANNELS.selectImportFiles,
      ),

  analyzeImportFiles: (
    filePaths: string[],
  ): Promise<AnalyzeImportFilesResult> =>
    ipcRenderer.invoke(
      IPC_CHANNELS.analyzeImportFiles,
      filePaths,
    ),

  parseShopeeBalanceReport: (
    request: ParseShopeeBalanceRequest,
  ): Promise<ParseShopeeBalanceResponse> =>
    ipcRenderer.invoke(
      IPC_CHANNELS.parseShopeeBalanceReport,
      request,
    ),

  parseShopeeOrdersReport: (
    request: ParseShopeeOrdersRequest,
  ): Promise<ParseShopeeOrdersResponse> =>
    ipcRenderer.invoke(
      IPC_CHANNELS.parseShopeeOrdersReport,
      request,
    ),

  getDatabaseHealth:
    () =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS.getHealth,
      ),

  saveShopeeBalanceImport: (
    request:
      SaveShopeeBalanceImportRequest,
  ): Promise<SaveShopeeBalanceImportResponse> =>
    ipcRenderer.invoke(
      DATABASE_IPC_CHANNELS
        .saveShopeeBalanceImport,
      request,
    ),

  saveShopeeOrdersImport: (
    request:
      SaveShopeeOrdersImportRequest,
  ): Promise<SaveShopeeOrdersImportResponse> =>
    ipcRenderer.invoke(
      DATABASE_IPC_CHANNELS
        .saveShopeeOrdersImport,
      request,
    ),

  getSavedShopeeBalanceImports:
    (): Promise<GetSavedShopeeBalanceImportsResponse> =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS
          .getSavedShopeeBalanceImports,
      ),

  getOverviewDashboard:
    (
      request?:
        OverviewDashboardRequest,
    ): Promise<OverviewDashboardResponse> =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS
          .getOverviewDashboard,
        request,
      ),

  markDashboardAlertReviewed:
    (
      request:
        MarkDashboardAlertReviewedRequest,
    ): Promise<MarkDashboardAlertReviewedResponse> =>
      ipcRenderer.invoke(
        DATABASE_IPC_CHANNELS
          .markDashboardAlertReviewed,
        request,
      ),

  getShopeeTransactionBreakdown:
    () =>
      ipcRenderer.invoke(
        TRANSACTION_BREAKDOWN_CHANNELS
          .getShopeeTransactionBreakdown,
      ),

  getShopeeProfitability:
    (
      request:
        ProfitabilityPeriodRequest,
    ): Promise<ProfitabilityResponse> =>
      ipcRenderer.invoke(
        PROFITABILITY_IPC_CHANNELS
          .getShopeeProfitability,
        request,
      ),

  listOperationLogs:
    (
      request:
        OperationLogsListRequest,
    ): Promise<OperationLogsListResponse> =>
      ipcRenderer.invoke(
        OPERATION_LOGS_IPC_CHANNELS
          .listOperationLogs,
        request,
      ),

  getOperationLogDetails:
    (
      request:
        OperationLogDetailsRequest,
    ): Promise<OperationLogDetailsResponse> =>
      ipcRenderer.invoke(
        OPERATION_LOGS_IPC_CHANNELS
          .getOperationLogDetails,
        request,
      ),

  compareOperationLogs:
    (
      request:
        OperationLogComparisonRequest,
    ): Promise<OperationLogComparisonResponse> =>
      ipcRenderer.invoke(
        OPERATION_LOGS_IPC_CHANNELS
          .compareOperationLogs,
        request,
      ),

  createOperationDiagnostic:
    (
      request:
        OperationLogDiagnosticRequest,
    ): Promise<OperationLogDiagnosticResponse> =>
      ipcRenderer.invoke(
        OPERATION_LOGS_IPC_CHANNELS
          .createOperationDiagnostic,
        request,
      ),

  getCosts:
    (
      request:
        GetCostsRequest,
    ): Promise<CostsResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .getCosts,
        request,
      ),

  createProductCost:
    (
      request:
        CreateProductCostRequest,
    ): Promise<CreateProductCostResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .createProductCost,
        request,
      ),

  updateProductCost:
    (
      request:
        UpdateProductCostRequest,
    ): Promise<UpdateProductCostResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .updateProductCost,
        request,
      ),

  deleteProductCost:
    (
      request:
        DeleteProductCostRequest,
    ): Promise<DeleteProductCostResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .deleteProductCost,
        request,
      ),

  createOperatingExpense:
    (
      request:
        CreateOperatingExpenseRequest,
    ): Promise<CreateOperatingExpenseResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .createOperatingExpense,
        request,
      ),

  updateOperatingExpense:
    (
      request:
        UpdateOperatingExpenseRequest,
    ): Promise<UpdateOperatingExpenseResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .updateOperatingExpense,
        request,
      ),

  deleteOperatingExpense:
    (
      request:
        DeleteOperatingExpenseRequest,
    ): Promise<DeleteOperatingExpenseResponse> =>
      ipcRenderer.invoke(
        COSTS_IPC_CHANNELS
          .deleteOperatingExpense,
        request,
      ),

  listProducts:
    (
      request:
        ListProductsRequest,
    ): Promise<ListProductsResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .listProducts,
        request,
      ),

  getProductDetails:
    (
      request:
        { projectId: number; id: number },
    ): Promise<ProductDetailsResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .getProductDetails,
        request,
      ),

  createProduct:
    (
      request:
        CreateProductRequest,
    ): Promise<ProductMutationResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .createProduct,
        request,
      ),

  updateProduct:
    (
      request:
        UpdateProductRequest,
    ): Promise<ProductMutationResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .updateProduct,
        request,
      ),

  changeProductStatus:
    (
      request:
        ChangeProductStatusRequest,
    ): Promise<ProductMutationResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .changeProductStatus,
        request,
      ),

  upsertProductMapping:
    (
      request:
        UpsertProductMappingRequest,
    ): Promise<ProductMappingMutationResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .upsertProductMapping,
        request,
      ),

  listProductMappings:
    (
      request:
        ListProductMappingsRequest,
    ): Promise<ListProductMappingsResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .listProductMappings,
        request,
      ),

  listProductLinkIssues:
    (
      request:
        ListProductLinkIssuesRequest,
    ): Promise<ListProductLinkIssuesResponse> =>
      ipcRenderer.invoke(
        PRODUCTS_IPC_CHANNELS
          .listProductLinkIssues,
        request,
      ),

  createInventoryLocation:
    (
      request:
        CreateInventoryLocationRequest,
    ): Promise<CreateInventoryLocationResponse> =>
      ipcRenderer.invoke(
        INVENTORY_IPC_CHANNELS
          .createLocation,
        request,
      ),

  createInventoryMovement:
    (
      request:
        CreateInventoryMovementRequest,
    ): Promise<CreateInventoryMovementResponse> =>
      ipcRenderer.invoke(
        INVENTORY_IPC_CHANNELS
          .createMovement,
        request,
      ),

  listInventoryMovements:
    (
      request:
        ListInventoryMovementsRequest,
    ): Promise<ListInventoryMovementsResponse> =>
      ipcRenderer.invoke(
        INVENTORY_IPC_CHANNELS
          .listMovements,
        request,
      ),

  listInventoryBalances:
    (
      request:
        ListInventoryBalancesRequest,
    ): Promise<ListInventoryBalancesResponse> =>
      ipcRenderer.invoke(
        INVENTORY_IPC_CHANNELS
          .listBalances,
        request,
      ),

  getReplenishmentPlan:
    (
      request:
        GetReplenishmentPlanRequest,
    ): Promise<GetReplenishmentPlanResponse> =>
      ipcRenderer.invoke(
        REPLENISHMENT_IPC_CHANNELS
          .getPlan,
        request,
      ),

  createSupplier:
    (
      request:
        CreateSupplierRequest,
    ): Promise<SupplierMutationResponse> =>
      ipcRenderer.invoke(
        PURCHASING_IPC_CHANNELS
          .createSupplier,
        request,
      ),

  listSuppliers:
    (
      request:
        ListSuppliersRequest,
    ): Promise<ListSuppliersResponse> =>
      ipcRenderer.invoke(
        PURCHASING_IPC_CHANNELS
          .listSuppliers,
        request,
      ),

  createPurchaseOrder:
    (
      request:
        CreatePurchaseOrderRequest,
    ): Promise<PurchaseOrderMutationResponse> =>
      ipcRenderer.invoke(
        PURCHASING_IPC_CHANNELS
          .createPurchaseOrder,
        request,
      ),

  listPurchaseOrders:
    (
      request:
        ListPurchaseOrdersRequest,
    ): Promise<ListPurchaseOrdersResponse> =>
      ipcRenderer.invoke(
        PURCHASING_IPC_CHANNELS
          .listPurchaseOrders,
        request,
      ),

  receivePurchaseOrder:
    (
      request:
        ReceivePurchaseOrderRequest,
    ): Promise<ReceivePurchaseOrderResponse> =>
      ipcRenderer.invoke(
        PURCHASING_IPC_CHANNELS
          .receivePurchaseOrder,
        request,
      ),

  getBlingConfig:
    (
      request:
        GetBlingConfigRequest,
    ): Promise<GetBlingConfigResponse> =>
      ipcRenderer.invoke(
        BLING_IPC_CHANNELS
          .getConfig,
        request,
      ),

  saveBlingConfig:
    (
      request:
        SaveBlingConfigRequest,
    ): Promise<SaveBlingConfigResponse> =>
      ipcRenderer.invoke(
        BLING_IPC_CHANNELS
          .saveConfig,
        request,
      ),

  enqueueBlingSync:
    (
      request:
        EnqueueBlingSyncRequest,
    ): Promise<EnqueueBlingSyncResponse> =>
      ipcRenderer.invoke(
        BLING_IPC_CHANNELS
          .enqueueSync,
        request,
      ),

  runBlingQueue:
    (
      request:
        RunBlingQueueRequest,
    ): Promise<RunBlingQueueResponse> =>
      ipcRenderer.invoke(
        BLING_IPC_CHANNELS
          .runQueue,
        request,
      ),

  getBlingDiagnostic:
    (
      request:
        GetBlingDiagnosticRequest,
    ): Promise<GetBlingDiagnosticResponse> =>
      ipcRenderer.invoke(
        BLING_IPC_CHANNELS
          .getDiagnostic,
        request,
      ),

  exportManagementReport:
    (
      request:
        ExportManagementReportRequest,
    ): Promise<ExportManagementReportResponse> =>
      ipcRenderer.invoke(
        REPORTS_IPC_CHANNELS
          .exportManagementReport,
        request,
      ),

  getOperationalSettings:
    (
      request:
        GetOperationalSettingsRequest,
    ): Promise<GetOperationalSettingsResponse> =>
      ipcRenderer.invoke(
        SETTINGS_IPC_CHANNELS
          .getOperationalSettings,
        request,
      ),

  saveOperationalSettings:
    (
      request:
        SaveOperationalSettingsRequest,
    ): Promise<SaveOperationalSettingsResponse> =>
      ipcRenderer.invoke(
        SETTINGS_IPC_CHANNELS
          .saveOperationalSettings,
        request,
      ),

  restoreOperationalSettings:
    (
      request:
        RestoreOperationalSettingsRequest,
    ): Promise<RestoreOperationalSettingsResponse> =>
      ipcRenderer.invoke(
        SETTINGS_IPC_CHANNELS
          .restoreOperationalSettings,
        request,
      ),

  getAutoUpdateStatus:
    (
      request:
        GetAutoUpdateStatusRequest,
    ): Promise<GetAutoUpdateStatusResponse> =>
      ipcRenderer.invoke(
        AUTO_UPDATE_IPC_CHANNELS
          .getStatus,
        request,
      ),

  checkForUpdate:
    (
      request:
        CheckForUpdateRequest,
    ): Promise<CheckForUpdateResponse> =>
      ipcRenderer.invoke(
        AUTO_UPDATE_IPC_CHANNELS
          .checkForUpdate,
        request,
      ),

  getAboutInfo:
    (): Promise<GetAboutInfoResponse> =>
      ipcRenderer.invoke(
        ABOUT_IPC_CHANNELS
          .getAboutInfo,
      ),
};

contextBridge.exposeInMainWorld(
  'kuboAPI',
  kuboElectronAPI,
);
