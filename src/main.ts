import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
} from 'electron';
import {
  registerTransactionBreakdownIpcHandler,
} from './services/transactionBreakdownIpc';
import {
  registerBlingIpcHandlers,
} from './services/blingIpc';
import {
  registerProfitabilityIpcHandler,
} from './services/profitabilityIpc';
import {
  registerOperationLogsIpcHandler,
} from './services/operationLogsIpc';
import {
  registerProductsIpcHandlers,
} from './services/productsIpc';
import {
  registerReplenishmentIpcHandlers,
} from './services/replenishmentIpc';
import {
  registerPurchasingIpcHandlers,
} from './services/purchasingIpc';
import {
  registerReportsIpcHandlers,
} from './services/reportsIpc';
import {
  registerSettingsIpcHandlers,
} from './services/settingsIpc';
import {
  registerAutoUpdateIpcHandlers,
} from './services/autoUpdateIpc';
import {
  registerAboutIpcHandlers,
} from './services/aboutIpc';
import {
  createOperationLog,
  finishOperationLog,
} from './services/operationLogs';
import {
  readFile,
  stat,
} from 'node:fs/promises';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import * as XLSX from 'xlsx';

import {
  registerCostsIpcHandlers,
} from './services/costsIpc';
import {
  registerInventoryIpcHandlers,
} from './services/inventoryIpc';
import {
  registerDatabaseImportIpcHandler,
} from './services/databaseImportIpc';
import {
  closeDatabase,
  getDatabaseHealthReport,
  initializeDatabase,
} from './services/database';
import { detectImportReport } from './services/reportDetection';
import { parseShopeeBalanceWorksheet } from './services/shopeeBalanceParser';
import { parseShopeeOrdersWorksheet } from './services/shopeeOrdersParser';

import type {
  DatabaseHealthResponse,
} from './shared/database';

import {
  DATABASE_IPC_CHANNELS,
} from './shared/databaseApi';

import type {
  AnalyzeImportFilesResult,
  ImportFileAnalysis,
  ImportReportType,
  ImportSheetSummary,
  ParseShopeeBalanceRequest,
  ParseShopeeBalanceResponse,
  ParseShopeeOrdersRequest,
  ParseShopeeOrdersResponse,
  SelectedImportFile,
  SelectImportFilesResult,
} from './shared/imports';

import {
  IPC_CHANNELS,
} from './shared/imports';
import type {
  OperationLogOperationType,
} from './shared/operationLogs';

const SUPPORTED_IMPORT_EXTENSIONS = new Set([
  'xlsx',
  'xls',
  'csv',
]);

const MAXIMUM_HEADER_SEARCH_ROWS = 30;

let areImportIpcHandlersRegistered =
  false;

if (started) {
  app.quit();
}

function getFileExtension(
  filePath: string,
): string {
  return path
    .extname(filePath)
    .replace('.', '')
    .toLowerCase();
}

function getErrorMessage(
  error: unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function createImportAttemptLog({
  filePath,
  fileName,
  operationType,
  reportType,
  sheetName,
}: {
  filePath?: string | null;
  fileName?: string | null;
  operationType:
    OperationLogOperationType;
  reportType?:
    ImportReportType;
  sheetName?: string | null;
}): string {
  return createOperationLog({
    operationType,
    marketplace:
      reportType === 'unknown' ||
      reportType === undefined
        ? null
        : 'shopee',
    reportType:
      reportType ?? null,
    fileName:
      fileName ??
      (
        filePath
          ? path.basename(filePath)
          : null
      ),
    friendlyMessage:
      'Tentativa de importacao iniciada.',
    summary: {
      sheetName:
        sheetName ?? null,
    },
  });
}

function failImportAttemptLog(
  operationId:
    string,

  {
    code,
    friendlyMessage,
    technicalMessage,
  }: {
    code:
      string;
    friendlyMessage:
      string;
    technicalMessage?:
      string | null;
  },
): void {
  finishOperationLog({
    operationId,
    status:
      'failed',
    failedRows:
      1,
    errorCode:
      code,
    friendlyMessage,
    technicalMessage:
      technicalMessage ?? friendlyMessage,
  });
}

async function createSelectedFileInformation(
  filePath: string,
): Promise<SelectedImportFile> {
  const fileInformation =
    await stat(filePath);

  return {
    name:
      path.basename(filePath),

    path:
      filePath,

    extension:
      getFileExtension(filePath),

    size:
      fileInformation.size,
  };
}

async function selectImportFiles():
Promise<SelectImportFilesResult> {
  try {
    const dialogResult =
      await dialog.showOpenDialog({
        title:
          'Selecionar relatórios para importação',

        buttonLabel:
          'Selecionar arquivos',

        properties: [
          'openFile',
          'multiSelections',
        ],

        filters: [
          {
            name:
              'Planilhas e relatórios',

            extensions: [
              'xlsx',
              'xls',
              'csv',
            ],
          },
          {
            name:
              'Todos os arquivos',

            extensions: ['*'],
          },
        ],
      });

    if (dialogResult.canceled) {
      return {
        canceled: true,
        files: [],
      };
    }

    const files =
      await Promise.all(
        dialogResult.filePaths.map(
          createSelectedFileInformation,
        ),
      );

    return {
      canceled: false,
      files,
    };
  } catch (error) {
    console.error(
      'Erro ao selecionar os arquivos de importação:',
      error,
    );

    return {
      canceled: false,
      files: [],
      error:
        'Não foi possível selecionar os arquivos. Tente novamente.',
    };
  }
}

function getCellValueAsText(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  columnIndex: number,
): string {
  const cellAddress =
    XLSX.utils.encode_cell({
      r: rowIndex,
      c: columnIndex,
    });

  const cell =
    worksheet[cellAddress];

  if (
    !cell ||
    cell.v === undefined ||
    cell.v === null
  ) {
    return '';
  }

  if (cell.v instanceof Date) {
    return cell.v.toLocaleDateString(
      'pt-BR',
    );
  }

  return String(cell.v).trim();
}

function countFilledCellsInRow(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  startColumn: number,
  endColumn: number,
): number {
  let filledCellCount = 0;

  for (
    let columnIndex = startColumn;
    columnIndex <= endColumn;
    columnIndex += 1
  ) {
    const cellValue =
      getCellValueAsText(
        worksheet,
        rowIndex,
        columnIndex,
      );

    if (cellValue.length > 0) {
      filledCellCount += 1;
    }
  }

  return filledCellCount;
}

function findHeaderRowIndex(
  worksheet: XLSX.WorkSheet,
  range: XLSX.Range,
): number {
  const lastSearchRow =
    Math.min(
      range.e.r,
      range.s.r +
        MAXIMUM_HEADER_SEARCH_ROWS -
        1,
    );

  let bestRowIndex =
    range.s.r;

  let bestFilledCellCount = 0;

  for (
    let rowIndex = range.s.r;
    rowIndex <= lastSearchRow;
    rowIndex += 1
  ) {
    const filledCellCount =
      countFilledCellsInRow(
        worksheet,
        rowIndex,
        range.s.c,
        range.e.c,
      );

    if (
      filledCellCount >
      bestFilledCellCount
    ) {
      bestFilledCellCount =
        filledCellCount;

      bestRowIndex =
        rowIndex;
    }
  }

  return bestRowIndex;
}

function createUniqueHeaders(
  worksheet: XLSX.WorkSheet,
  headerRowIndex: number,
  startColumn: number,
  endColumn: number,
): string[] {
  const headers: string[] = [];

  const usedHeaders =
    new Map<string, number>();

  for (
    let columnIndex = startColumn;
    columnIndex <= endColumn;
    columnIndex += 1
  ) {
    const originalHeader =
      getCellValueAsText(
        worksheet,
        headerRowIndex,
        columnIndex,
      );

    const baseHeader =
      originalHeader ||
      `Coluna ${
        columnIndex -
        startColumn +
        1
      }`;

    const normalizedHeader =
      baseHeader.toLowerCase();

    const occurrence =
      usedHeaders.get(
        normalizedHeader,
      ) ?? 0;

    usedHeaders.set(
      normalizedHeader,
      occurrence + 1,
    );

    if (occurrence === 0) {
      headers.push(
        baseHeader,
      );
    } else {
      headers.push(
        `${baseHeader} ${
          occurrence + 1
        }`,
      );
    }
  }

  return headers;
}

function analyzeWorksheet(
  fileName: string,
  sheetName: string,
  worksheet: XLSX.WorkSheet,
): ImportSheetSummary {
  const rangeReference =
    worksheet['!ref'];

  if (!rangeReference) {
    return {
      name:
        sheetName,

      rowCount:
        0,

      dataRowCount:
        0,

      columnCount:
        0,

      headers:
        [],

      identification:
        detectImportReport({
          fileName,
          sheetName,
          headers: [],
        }),
    };
  }

  const range =
    XLSX.utils.decode_range(
      rangeReference,
    );

  const headerRowIndex =
    findHeaderRowIndex(
      worksheet,
      range,
    );

  const rowCount =
    range.e.r -
    range.s.r +
    1;

  const columnCount =
    range.e.c -
    range.s.c +
    1;

  const headers =
    createUniqueHeaders(
      worksheet,
      headerRowIndex,
      range.s.c,
      range.e.c,
    );

  const dataRowCount =
    Math.max(
      range.e.r -
      headerRowIndex,
      0,
    );

  const identification =
    detectImportReport({
      fileName,
      sheetName,
      headers,
    });

  return {
    name:
      sheetName,

    rowCount,

    dataRowCount,

    columnCount,

    headers,

    identification,
  };
}

async function readWorkbookFromFile(
  filePath: string,
): Promise<XLSX.WorkBook> {
  const fileBuffer =
    await readFile(filePath);

  return XLSX.read(
    fileBuffer,
    {
      type:
        'buffer',

      cellDates:
        true,

      cellText:
        true,

      cellNF:
        false,

      cellStyles:
        false,
    },
  );
}

async function analyzeSingleImportFile(
  filePath: string,
): Promise<ImportFileAnalysis> {
  let selectedFile:
  SelectedImportFile;

  try {
    selectedFile =
      await createSelectedFileInformation(
        filePath,
      );
  } catch (error) {
    const operationId =
      createImportAttemptLog({
        filePath,
        operationType:
          'import_attempt',
        reportType:
          'unknown',
      });

    failImportAttemptLog(
      operationId,
      {
        code:
          'FILE_ACCESS_ERROR',
        friendlyMessage:
          'O arquivo nao foi encontrado ou nao pode ser acessado.',
        technicalMessage:
          getErrorMessage(error),
      },
    );

    console.error(
      `Não foi possível acessar o arquivo ${filePath}:`,
      error,
    );

    return {
      file: {
        name:
          path.basename(filePath),

        path:
          filePath,

        extension:
          getFileExtension(filePath),

        size:
          0,
      },

      status:
        'error',

      sheetCount:
        0,

      sheets:
        [],

      error:
        'O arquivo não foi encontrado ou não pode ser acessado.',
    };
  }

  if (
    !SUPPORTED_IMPORT_EXTENSIONS.has(
      selectedFile.extension,
    )
  ) {
    const operationId =
      createImportAttemptLog({
        fileName:
          selectedFile.name,
        operationType:
          'import_attempt',
        reportType:
          'unknown',
      });

    failImportAttemptLog(
      operationId,
      {
        code:
          'UNSUPPORTED_EXTENSION',
        friendlyMessage:
          'Formato nao suportado. Utilize XLSX, XLS ou CSV.',
        technicalMessage:
          `Extensao: ${selectedFile.extension}`,
      },
    );

    return {
      file:
        selectedFile,

      status:
        'error',

      sheetCount:
        0,

      sheets:
        [],

      error:
        'Formato não suportado. Utilize XLSX, XLS ou CSV.',
    };
  }

  try {
    const workbook =
      await readWorkbookFromFile(
        filePath,
      );

    const sheets =
      workbook.SheetNames.map(
        (sheetName) => {
          const worksheet =
            workbook.Sheets[
              sheetName
            ];

          return analyzeWorksheet(
            selectedFile.name,
            sheetName,
            worksheet,
          );
        },
      );

    const hasRecognizedReport =
      sheets.some(
        (sheet: ImportSheetSummary) =>
          sheet.identification.reportType !==
          'unknown',
      );

    if (!hasRecognizedReport) {
      const operationId =
        createImportAttemptLog({
          fileName:
            selectedFile.name,
          operationType:
            'import_attempt',
          reportType:
            'unknown',
        });

      failImportAttemptLog(
        operationId,
        {
          code:
            sheets.length === 0
              ? 'EMPTY_WORKBOOK'
              : 'REPORT_NOT_RECOGNIZED',
          friendlyMessage:
            sheets.length === 0
              ? 'A planilha esta vazia.'
              : 'Relatorio nao reconhecido.',
          technicalMessage:
            `Abas analisadas: ${sheets.length}`,
        },
      );
    }

    return {
      file:
        selectedFile,

      status:
        'ready',

      sheetCount:
        sheets.length,

      sheets,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(error);

    const operationId =
      createImportAttemptLog({
        fileName:
          selectedFile.name,
        operationType:
          'import_attempt',
        reportType:
          'unknown',
      });

    console.error(
      `Erro ao analisar a planilha ${selectedFile.name}:`,
      error,
    );

    const isPasswordProtected =
      /password|encrypted|encryption/i.test(
        technicalMessage,
      );

    failImportAttemptLog(
      operationId,
      {
        code:
          'WORKBOOK_READ_ERROR',
        friendlyMessage:
          isPasswordProtected
            ? 'A planilha parece estar protegida ou criptografada.'
            : 'Nao foi possivel ler a planilha.',
        technicalMessage,
      },
    );

    return {
      file:
        selectedFile,

      status:
        'error',

      sheetCount:
        0,

      sheets:
        [],

      error:
        isPasswordProtected
          ? 'A planilha parece estar protegida ou criptografada.'
          : `Não foi possível ler a planilha. Detalhe: ${technicalMessage}`,
    };
  }
}

async function analyzeImportFiles(
  filePaths: string[],
): Promise<AnalyzeImportFilesResult> {
  if (
    !Array.isArray(
      filePaths,
    ) ||
    filePaths.length === 0
  ) {
    return {
      files:
        [],

      error:
        'Nenhum arquivo foi informado para análise.',
    };
  }

  const validFilePaths =
    filePaths.filter(
      (
        filePath,
      ): filePath is string =>
        typeof filePath ===
          'string' &&
        filePath.trim().length >
          0,
    );

  if (
    validFilePaths.length === 0
  ) {
    return {
      files:
        [],

      error:
        'Os caminhos dos arquivos são inválidos.',
    };
  }

  const uniqueFilePaths =
    Array.from(
      new Set(
        validFilePaths,
      ),
    );

  const files =
    await Promise.all(
      uniqueFilePaths.map(
        analyzeSingleImportFile,
      ),
    );

  return {
    files,
  };
}

async function parseShopeeBalanceReport(
  request: ParseShopeeBalanceRequest,
): Promise<ParseShopeeBalanceResponse> {
  if (
    !request ||
    typeof request !==
      'object'
  ) {
    return {
      result:
        null,

      error:
        'A solicitação de processamento é inválida.',
    };
  }

  const filePath =
    typeof request.filePath ===
    'string'
      ? request.filePath.trim()
      : '';

  const sheetName =
    typeof request.sheetName ===
    'string'
      ? request.sheetName.trim()
      : '';

  if (!filePath) {
    return {
      result:
        null,

      error:
        'O caminho do arquivo não foi informado.',
    };
  }

  if (!sheetName) {
    return {
      result:
        null,

      error:
        'O nome da aba não foi informado.',
    };
  }

  const extension =
    getFileExtension(
      filePath,
    );

  const operationId =
    createImportAttemptLog({
      filePath,
      operationType:
        'shopee_balance_import',
      reportType:
        'shopee_balance_transactions',
      sheetName,
    });

  if (
    !SUPPORTED_IMPORT_EXTENSIONS.has(
      extension,
    )
  ) {
    failImportAttemptLog(
      operationId,
      {
        code:
          'UNSUPPORTED_EXTENSION',
        friendlyMessage:
          'Formato nao suportado. Utilize XLSX, XLS ou CSV.',
        technicalMessage:
          `Extensao: ${extension}`,
      },
    );

    return {
      result:
        null,

      operationId,

      error:
        'Formato não suportado. Utilize XLSX, XLS ou CSV.',
    };
  }

  try {
    const workbook =
      await readWorkbookFromFile(
        filePath,
      );

    const worksheet =
      workbook.Sheets[
        sheetName
      ];

    if (!worksheet) {
      failImportAttemptLog(
        operationId,
        {
          code:
            'SHEET_NOT_FOUND',
          friendlyMessage:
            `A aba "${sheetName}" nao foi encontrada no arquivo.`,
        },
      );

      return {
        result:
          null,

        operationId,

        error:
          `A aba "${sheetName}" não foi encontrada no arquivo.`,
      };
    }

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    return {
      result,
      operationId,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(error);

    console.error(
      'Erro ao processar o relatório de transações da Shopee:',
      error,
    );

    const isPasswordProtected =
      /password|encrypted|encryption/i.test(
        technicalMessage,
      );

    failImportAttemptLog(
      operationId,
      {
        code:
          'PARSE_ERROR',
        friendlyMessage:
          isPasswordProtected
            ? 'A planilha parece estar protegida ou criptografada.'
            : 'Nao foi possivel processar o relatorio.',
        technicalMessage,
      },
    );

    return {
      result:
        null,

      operationId,

      error:
        isPasswordProtected
          ? 'A planilha parece estar protegida ou criptografada.'
          : `Não foi possível processar o relatório. Detalhe: ${technicalMessage}`,
    };
  }
}

async function parseShopeeOrdersReport(
  request:
    ParseShopeeOrdersRequest,
): Promise<ParseShopeeOrdersResponse> {
  if (
    !request ||
    typeof request !==
      'object'
  ) {
    return {
      result:
        null,

      error:
        'A solicitação de processamento é inválida.',
    };
  }

  const filePath =
    typeof request.filePath ===
    'string'
      ? request.filePath.trim()
      : '';

  const sheetName =
    typeof request.sheetName ===
    'string'
      ? request.sheetName.trim()
      : '';

  if (!filePath) {
    return {
      result:
        null,

      error:
        'O caminho do arquivo não foi informado.',
    };
  }

  if (!sheetName) {
    return {
      result:
        null,

      error:
        'O nome da aba não foi informado.',
    };
  }

  const extension =
    getFileExtension(
      filePath,
    );

  const operationId =
    createImportAttemptLog({
      filePath,
      operationType:
        'shopee_orders_import',
      reportType:
        'shopee_orders',
      sheetName,
    });

  if (
    !SUPPORTED_IMPORT_EXTENSIONS.has(
      extension,
    )
  ) {
    failImportAttemptLog(
      operationId,
      {
        code:
          'UNSUPPORTED_EXTENSION',
        friendlyMessage:
          'Formato nao suportado. Utilize XLSX, XLS ou CSV.',
        technicalMessage:
          `Extensao: ${extension}`,
      },
    );

    return {
      result:
        null,

      operationId,

      error:
        'Formato não suportado. Utilize XLSX, XLS ou CSV.',
    };
  }

  try {
    const workbook =
      await readWorkbookFromFile(
        filePath,
      );

    const worksheet =
      workbook.Sheets[
        sheetName
      ];

    if (!worksheet) {
      failImportAttemptLog(
        operationId,
        {
          code:
            'SHEET_NOT_FOUND',
          friendlyMessage:
            `A aba "${sheetName}" nao foi encontrada no arquivo.`,
        },
      );

      return {
        result:
          null,

        operationId,

        error:
          `A aba "${sheetName}" não foi encontrada no arquivo.`,
      };
    }

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    return {
      result,
      operationId,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao processar o relatório de pedidos da Shopee:',
      error,
    );

    const isPasswordProtected =
      /password|encrypted|encryption/i.test(
        technicalMessage,
      );

    failImportAttemptLog(
      operationId,
      {
        code:
          'PARSE_ERROR',
        friendlyMessage:
          isPasswordProtected
            ? 'A planilha parece estar protegida ou criptografada.'
            : 'Nao foi possivel processar o relatorio.',
        technicalMessage,
      },
    );

    return {
      result:
        null,

      operationId,

      error:
        isPasswordProtected
          ? 'A planilha parece estar protegida ou criptografada.'
          : `Não foi possível processar o relatório. Detalhe: ${technicalMessage}`,
    };
  }
}

function getDatabaseHealth():
DatabaseHealthResponse {
  try {
    return {
      report:
        getDatabaseHealthReport(),
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(error);

    console.error(
      'Erro ao consultar o diagnóstico do banco:',
      error,
    );

    return {
      report:
        null,

      error:
        `Não foi possível consultar o banco de dados. Detalhe: ${technicalMessage}`,
    };
  }
}

function registerIpcHandlers() {
  if (
    areImportIpcHandlersRegistered
  ) {
    return;
  }

  ipcMain.handle(
    IPC_CHANNELS.selectImportFiles,
    selectImportFiles,
  );

  ipcMain.handle(
    IPC_CHANNELS.analyzeImportFiles,
    (
      _event,
      filePaths: string[],
    ) =>
      analyzeImportFiles(
        filePaths,
      ),
  );

  ipcMain.handle(
    IPC_CHANNELS.parseShopeeBalanceReport,
    (
      _event,
      request:
        ParseShopeeBalanceRequest,
    ) =>
      parseShopeeBalanceReport(
        request,
      ),
  );

  ipcMain.handle(
    IPC_CHANNELS.parseShopeeOrdersReport,
    (
      _event,
      request:
        ParseShopeeOrdersRequest,
    ) =>
      parseShopeeOrdersReport(
        request,
      ),
  );

  ipcMain.handle(
    DATABASE_IPC_CHANNELS.getHealth,
    () =>
      getDatabaseHealth(),
  );

  areImportIpcHandlersRegistered =
    true;
}

function createWindow() {
  const mainWindow =
    new BrowserWindow({
      width:
        1440,

      height:
        900,

      minWidth:
        1050,

      minHeight:
        700,

      autoHideMenuBar:
        true,

      backgroundColor:
        '#070a0f',

      title:
        'Kubo Analytics',

      show:
        false,

      webPreferences: {
        preload:
          path.join(
            __dirname,
            'preload.js',
          ),

        contextIsolation:
          true,

        nodeIntegration:
          false,
      },
    });

  mainWindow.once(
    'ready-to-show',
    () => {
      mainWindow.show();
    },
  );

  mainWindow.webContents.setWindowOpenHandler(
    () => ({
      action:
        'deny',
    }),
  );

  mainWindow.webContents.on(
    'will-navigate',
    (
      event,
      navigationUrl,
    ) => {
      if (
        navigationUrl.startsWith('file://') ||
        (
          MAIN_WINDOW_VITE_DEV_SERVER_URL &&
          navigationUrl.startsWith(
            MAIN_WINDOW_VITE_DEV_SERVER_URL,
          )
        )
      ) {
        return;
      }

      event.preventDefault();
    },
  );

  if (
    MAIN_WINDOW_VITE_DEV_SERVER_URL
  ) {
    void mainWindow.loadURL(
      MAIN_WINDOW_VITE_DEV_SERVER_URL,
    );
  } else {
    void mainWindow.loadFile(
      path.join(
        __dirname,
        `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`,
      ),
    );
  }
}

registerIpcHandlers();
registerDatabaseImportIpcHandler();
registerTransactionBreakdownIpcHandler();
registerProfitabilityIpcHandler();
registerOperationLogsIpcHandler();
registerCostsIpcHandlers();
registerProductsIpcHandlers();
registerInventoryIpcHandlers();
registerReplenishmentIpcHandlers();
registerPurchasingIpcHandlers();
registerBlingIpcHandlers();
registerReportsIpcHandlers();
registerSettingsIpcHandlers();
registerAutoUpdateIpcHandlers();
registerAboutIpcHandlers();

void app
  .whenReady()
  .then(() => {
    initializeDatabase();

    createWindow();

    app.on(
      'activate',
      () => {
        if (
          BrowserWindow
            .getAllWindows()
            .length === 0
        ) {
          createWindow();
        }
      },
    );
  })
  .catch((error) => {
    console.error(
      'Não foi possível iniciar o aplicativo:',
      error,
    );

    app.quit();
  });

app.on(
  'window-all-closed',
  () => {
    if (
      process.platform !==
      'darwin'
    ) {
      app.quit();
    }
  },
);

app.on(
  'before-quit',
  () => {
    closeDatabase();
  },
);
