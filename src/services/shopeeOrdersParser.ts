import * as XLSX from 'xlsx';

import type {
  ImportProblem,
  ShopeeOrderLine,
  ShopeeOrdersParseResult,
  ShopeeOrderStatus,
} from '../shared/imports';
import {
  summarizeImportProblems,
} from '../shared/importProblems';

const MAXIMUM_HEADER_SEARCH_ROWS = 30;
const MAXIMUM_REPORTED_ERRORS = 20;

interface CanonicalHeaders {
  orderId:
    number | null;

  status:
    number | null;

  returnRefundStatus:
    number | null;

  createdAt:
    number | null;

  paidAt:
    number | null;

  completedAt:
    number | null;

  parentSku:
    number | null;

  productName:
    number | null;

  sku:
    number | null;

  variationName:
    number | null;

  originalPrice:
    number | null;

  agreedPrice:
    number | null;

  quantity:
    number | null;

  returnedQuantity:
    number | null;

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
}

interface OrderFinancialValues {
  transactionFee:
    number | null;

  netCommissionFee:
    number | null;

  netServiceFee:
    number | null;
}

const HEADER_ALIASES = {
  orderId: [
    'id do pedido',
    'order id',
    'order number',
  ],

  status: [
    'status do pedido',
    'order status',
  ],

  returnRefundStatus: [
    'status da devolucao reembolso',
    'return refund status',
  ],

  createdAt: [
    'data de criacao do pedido',
    'order creation date',
    'created at',
  ],

  paidAt: [
    'hora do pagamento do pedido',
    'data do pagamento do pedido',
    'order payment time',
    'paid at',
  ],

  completedAt: [
    'hora completa do pedido',
    'data de conclusao do pedido',
    'order completed time',
    'completed at',
  ],

  parentSku: [
    'n de referencia do sku principal',
    'numero de referencia do sku principal',
    'parent sku reference number',
    'parent sku',
  ],

  productName: [
    'nome do produto',
    'product name',
  ],

  sku: [
    'numero de referencia sku',
    'n de referencia sku',
    'sku reference number',
    'variation sku',
    'sku',
  ],

  variationName: [
    'nome da variacao',
    'variation name',
  ],

  originalPrice: [
    'preco original',
    'original price',
  ],

  agreedPrice: [
    'preco acordado',
    'deal price',
    'agreed price',
  ],

  quantity: [
    'quantidade',
    'quantity',
  ],

  returnedQuantity: [
    'returned quantity',
    'quantidade devolvida',
  ],

  productSubtotal: [
    'subtotal do produto',
    'product subtotal',
  ],

  transactionFee: [
    'taxa de transacao',
    'transaction fee',
  ],

  grossCommissionFee: [
    'taxa de comissao bruta',
    'gross commission fee',
  ],

  netCommissionFee: [
    'taxa de comissao liquida',
    'net commission fee',
  ],

  grossServiceFee: [
    'taxa de servico bruta',
    'gross service fee',
  ],

  netServiceFee: [
    'taxa de servico liquida',
    'net service fee',
  ],

  orderTotal: [
    'valor total',
    'order total',
  ],

  globalTotal: [
    'total global',
    'grand total',
  ],

  estimatedShippingFee: [
    'valor estimado do frete',
    'estimated shipping fee',
  ],
} as const;

function normalizeText(
  value: string,
): string {
  return value
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .toLowerCase()
    .replace(
      /[^a-z0-9]+/g,
      ' ',
    )
    .trim();
}

function getCellRawValue(
  worksheet:
    XLSX.WorkSheet,

  rowIndex:
    number,

  columnIndex:
    number,
): unknown {
  const address =
    XLSX.utils.encode_cell({
      r: rowIndex,
      c: columnIndex,
    });

  return (
    worksheet[address]?.v ??
    null
  );
}

function getCellText(
  worksheet:
    XLSX.WorkSheet,

  rowIndex:
    number,

  columnIndex:
    number,
): string {
  const value =
    getCellRawValue(
      worksheet,
      rowIndex,
      columnIndex,
    );

  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  if (
    value instanceof Date
  ) {
    return createIsoDate(
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
    );
  }

  return String(
    value,
  ).trim();
}

function countFilledCells(
  worksheet:
    XLSX.WorkSheet,

  rowIndex:
    number,

  startColumn:
    number,

  endColumn:
    number,
): number {
  let count = 0;

  for (
    let columnIndex =
      startColumn;

    columnIndex <=
      endColumn;

    columnIndex += 1
  ) {
    if (
      getCellText(
        worksheet,
        rowIndex,
        columnIndex,
      ).length > 0
    ) {
      count += 1;
    }
  }

  return count;
}

function findHeaderRowIndex(
  worksheet:
    XLSX.WorkSheet,

  range:
    XLSX.Range,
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

  let bestFilledCellCount =
    0;

  for (
    let rowIndex =
      range.s.r;

    rowIndex <=
      lastSearchRow;

    rowIndex += 1
  ) {
    const filledCellCount =
      countFilledCells(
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

function createHeaders(
  worksheet:
    XLSX.WorkSheet,

  headerRowIndex:
    number,

  startColumn:
    number,

  endColumn:
    number,
): string[] {
  const headers:
  string[] = [];

  const usedHeaders =
    new Map<
      string,
      number
    >();

  for (
    let columnIndex =
      startColumn;

    columnIndex <=
      endColumn;

    columnIndex += 1
  ) {
    const originalHeader =
      getCellText(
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
      normalizeText(
        baseHeader,
      );

    const occurrence =
      usedHeaders.get(
        normalizedHeader,
      ) ?? 0;

    usedHeaders.set(
      normalizedHeader,
      occurrence + 1,
    );

    headers.push(
      occurrence === 0
        ? baseHeader
        : `${baseHeader} ${
          occurrence + 1
        }`,
    );
  }

  return headers;
}

function findHeaderColumn(
  headers:
    string[],

  aliases:
    readonly string[],
): number | null {
  const normalizedAliases =
    aliases.map(
      normalizeText,
    );

  const index =
    headers.findIndex(
      (header) =>
        normalizedAliases.includes(
          normalizeText(
            header,
          ),
        ),
    );

  return index >= 0
    ? index
    : null;
}

function mapCanonicalHeaders(
  headers:
    string[],
): CanonicalHeaders {
  return {
    orderId:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.orderId,
      ),

    status:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.status,
      ),

    returnRefundStatus:
      findHeaderColumn(
        headers,
        HEADER_ALIASES
          .returnRefundStatus,
      ),

    createdAt:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.createdAt,
      ),

    paidAt:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.paidAt,
      ),

    completedAt:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.completedAt,
      ),

    parentSku:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.parentSku,
      ),

    productName:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.productName,
      ),

    sku:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.sku,
      ),

    variationName:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.variationName,
      ),

    originalPrice:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.originalPrice,
      ),

    agreedPrice:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.agreedPrice,
      ),

    quantity:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.quantity,
      ),

    returnedQuantity:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.returnedQuantity,
      ),

    productSubtotal:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.productSubtotal,
      ),

    transactionFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.transactionFee,
      ),

    grossCommissionFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.grossCommissionFee,
      ),

    netCommissionFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.netCommissionFee,
      ),

    grossServiceFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.grossServiceFee,
      ),

    netServiceFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.netServiceFee,
      ),

    orderTotal:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.orderTotal,
      ),

    globalTotal:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.globalTotal,
      ),

    estimatedShippingFee:
      findHeaderColumn(
        headers,
        HEADER_ALIASES.estimatedShippingFee,
      ),
  };
}

function getRowValue(
  worksheet:
    XLSX.WorkSheet,

  rowIndex:
    number,

  startColumn:
    number,

  relativeColumnIndex:
    number | null,
): unknown {
  if (
    relativeColumnIndex ===
    null
  ) {
    return null;
  }

  return getCellRawValue(
    worksheet,
    rowIndex,
    startColumn +
      relativeColumnIndex,
  );
}

function parseNumber(
  value:
    unknown,
): number | null {
  if (
    typeof value ===
      'number' &&
    Number.isFinite(
      value,
    )
  ) {
    return value;
  }

  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const originalText =
    String(
      value,
    ).trim();

  if (!originalText) {
    return null;
  }

  const isParenthesizedNegative =
    originalText.startsWith(
      '(',
    ) &&
    originalText.endsWith(
      ')',
    );

  let numericText =
    originalText
      .replace(
        /\s/g,
        '',
      )
      .replace(
        /[^\d,.-]/g,
        '',
      );

  if (!numericText) {
    return null;
  }

  const lastComma =
    numericText.lastIndexOf(
      ',',
    );

  const lastDot =
    numericText.lastIndexOf(
      '.',
    );

  if (
    lastComma >= 0 &&
    lastDot >= 0
  ) {
    if (
      lastComma >
      lastDot
    ) {
      numericText =
        numericText
          .replace(
            /\./g,
            '',
          )
          .replace(
            ',',
            '.',
          );
    } else {
      numericText =
        numericText.replace(
          /,/g,
          '',
        );
    }
  } else if (
    lastComma >= 0
  ) {
    const digitsAfterComma =
      numericText.length -
      lastComma -
      1;

    numericText =
      digitsAfterComma === 3
        ? numericText.replace(
          /,/g,
          '',
        )
        : numericText.replace(
          ',',
          '.',
        );
  } else if (
    lastDot >= 0
  ) {
    const digitsAfterDot =
      numericText.length -
      lastDot -
      1;

    if (
      digitsAfterDot === 3
    ) {
      numericText =
        numericText.replace(
          /\./g,
          '',
        );
    }
  }

  const parsedValue =
    Number(
      numericText,
    );

  if (
    !Number.isFinite(
      parsedValue,
    )
  ) {
    return null;
  }

  return isParenthesizedNegative
    ? -Math.abs(
      parsedValue,
    )
    : parsedValue;
}

function parseQuantity(
  value:
    unknown,

  defaultValue:
    number,
): number {
  const parsedValue =
    parseNumber(
      value,
    );

  if (
    parsedValue ===
      null ||
    parsedValue < 0
  ) {
    return defaultValue;
  }

  return Math.trunc(
    parsedValue,
  );
}

function createIsoDate(
  year:
    number,

  month:
    number,

  day:
    number,

  hour = 0,
  minute = 0,
  second = 0,
): string {
  const pad =
    (
      value:
        number,
    ) =>
      String(
        value,
      ).padStart(
        2,
        '0',
      );

  return (
    `${year}-${pad(month)}-${pad(day)}` +
    `T${pad(hour)}:${pad(minute)}:` +
    `${pad(second)}`
  );
}

function isValidDateParts(
  year:
    number,

  month:
    number,

  day:
    number,
): boolean {
  if (
    !Number.isInteger(
      year,
    ) ||
    !Number.isInteger(
      month,
    ) ||
    !Number.isInteger(
      day,
    ) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }

  const date =
    new Date(
      year,
      month - 1,
      day,
    );

  return (
    date.getFullYear() ===
      year &&
    date.getMonth() ===
      month - 1 &&
    date.getDate() ===
      day
  );
}

function parseDate(
  value:
    unknown,
): string | null {
  if (
    value instanceof Date
  ) {
    return createIsoDate(
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
    );
  }

  if (
    typeof value ===
      'number' &&
    Number.isFinite(
      value,
    )
  ) {
    const parsedDate =
      XLSX.SSF.parse_date_code(
        value,
      );

    if (parsedDate) {
      return createIsoDate(
        parsedDate.y,
        parsedDate.m,
        parsedDate.d,
        parsedDate.H,
        parsedDate.M,
        Math.floor(
          parsedDate.S,
        ),
      );
    }
  }

  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const text =
    String(
      value,
    ).trim();

  if (!text) {
    return null;
  }

  const databaseDateMatch =
    text.match(
      /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
    );

  if (
    databaseDateMatch
  ) {
    const year =
      Number(
        databaseDateMatch[1],
      );

    const month =
      Number(
        databaseDateMatch[2],
      );

    const day =
      Number(
        databaseDateMatch[3],
      );

    if (
      !isValidDateParts(
        year,
        month,
        day,
      )
    ) {
      return null;
    }

    return createIsoDate(
      year,
      month,
      day,
      Number(
        databaseDateMatch[4] ??
        0,
      ),
      Number(
        databaseDateMatch[5] ??
        0,
      ),
      Number(
        databaseDateMatch[6] ??
        0,
      ),
    );
  }

  const brazilianDateMatch =
    text.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
    );

  if (
    brazilianDateMatch
  ) {
    const year =
      Number(
        brazilianDateMatch[3],
      );

    const month =
      Number(
        brazilianDateMatch[2],
      );

    const day =
      Number(
        brazilianDateMatch[1],
      );

    if (
      !isValidDateParts(
        year,
        month,
        day,
      )
    ) {
      return null;
    }

    return createIsoDate(
      year,
      month,
      day,
      Number(
        brazilianDateMatch[4] ??
        0,
      ),
      Number(
        brazilianDateMatch[5] ??
        0,
      ),
      Number(
        brazilianDateMatch[6] ??
        0,
      ),
    );
  }

  const parsedTimestamp =
    Date.parse(
      text,
    );

  if (
    !Number.isNaN(
      parsedTimestamp,
    )
  ) {
    const parsedDate =
      new Date(
        parsedTimestamp,
      );

    return createIsoDate(
      parsedDate.getFullYear(),
      parsedDate.getMonth() + 1,
      parsedDate.getDate(),
      parsedDate.getHours(),
      parsedDate.getMinutes(),
      parsedDate.getSeconds(),
    );
  }

  return null;
}

function parseOrderStatus(
  statusValue:
    unknown,

  returnRefundValue:
    unknown,
): ShopeeOrderStatus {
  const normalizedReturnRefund =
    normalizeText(
      String(
        returnRefundValue ??
        '',
      ),
    );

  if (
    normalizedReturnRefund &&
    ![
      'nao',
      'nenhum',
      'none',
      'sem solicitacao',
    ].includes(
      normalizedReturnRefund,
    )
  ) {
    return 'return_refund';
  }

  const normalizedStatus =
    normalizeText(
      String(
        statusValue ??
        '',
      ),
    );

  if (
    [
      'concluido',
      'completed',
      'complete',
    ].some(
      (term) =>
        normalizedStatus.includes(
          term,
        ),
    )
  ) {
    return 'completed';
  }

  if (
    [
      'cancelado',
      'cancelada',
      'cancelled',
      'canceled',
    ].some(
      (term) =>
        normalizedStatus.includes(
          term,
        ),
    )
  ) {
    return 'cancelled';
  }

  if (
    [
      'enviado',
      'enviando',
      'a caminho',
      'shipping',
      'shipped',
      'pronto para envio',
    ].some(
      (term) =>
        normalizedStatus.includes(
          term,
        ),
    )
  ) {
    return 'shipping';
  }

  if (
    [
      'pendente',
      'a pagar',
      'a enviar',
      'processando',
      'pending',
      'unpaid',
      'to ship',
    ].some(
      (term) =>
        normalizedStatus.includes(
          term,
        ),
    )
  ) {
    return 'pending';
  }

  return 'unknown';
}

function createRawRecord(
  worksheet:
    XLSX.WorkSheet,

  rowIndex:
    number,

  startColumn:
    number,

  headers:
    string[],
): Record<
  string,
  string
> {
  const raw:
  Record<
    string,
    string
  > = {};

  headers.forEach(
    (
      header,
      relativeColumnIndex,
    ) => {
      raw[header] =
        getCellText(
          worksheet,
          rowIndex,
          startColumn +
            relativeColumnIndex,
        );
    },
  );

  return raw;
}

function isEmptyRow(
  raw:
    Record<
      string,
      string
    >,
): boolean {
  return Object
    .values(
      raw,
    )
    .every(
      (value) =>
        value.length ===
      0,
    );
}

function createProblem({
  rowNumber,
  columnName,
  receivedValue,
  code,
  level,
  technicalMessage,
  friendlyMessage,
  suggestion,
}: {
  rowNumber:
    number | null;
  columnName:
    string | null;
  receivedValue:
    unknown;
  code:
    string;
  level:
    ImportProblem['level'];
  technicalMessage:
    string;
  friendlyMessage:
    string;
  suggestion:
    string;
}): ImportProblem {
  return {
    reportType:
      'shopee_orders',
    fileName:
      null,
    sheetName:
      null,
    rowNumber,
    columnName,
    receivedValue:
      receivedValue === null ||
      receivedValue === undefined
        ? null
        : String(receivedValue).slice(0, 120),
    code,
    level,
    technicalMessage,
    friendlyMessage,
    suggestion,
    occurredAt:
      new Date().toISOString(),
    context: {},
  };
}

function isKnownHeader(
  header:
    string,
): boolean {
  const normalizedHeader =
    normalizeText(
      header,
    );

  return Object
    .values(
      HEADER_ALIASES,
    )
    .some(
      (aliases) =>
        aliases
          .map(
            normalizeText,
          )
          .includes(
            normalizedHeader,
          ),
    );
}

function hasText(
  value:
    unknown,
): boolean {
  return (
    value !== null &&
    value !== undefined &&
    String(value).trim() !== ''
  );
}

function roundCurrency(
  value:
    number,
): number {
  return (
    Math.round(
      (
        value +
        Number.EPSILON
      ) * 100,
    ) / 100
  );
}

function createEmptyResult(
  errors:
    string[],
): ShopeeOrdersParseResult {
  const problems =
    errors.map(
      (error) =>
        createProblem({
          rowNumber:
            null,
          columnName:
            null,
          receivedValue:
            null,
          code:
            error.includes('Cabe')
              ? 'REQUIRED_COLUMN_MISSING'
              : 'FILE_INCOMPATIBLE',
          level:
            'error',
          technicalMessage:
            error,
          friendlyMessage:
            error,
          suggestion:
            error.includes('Cabe')
              ? 'Exporte novamente o relatorio de pedidos da Shopee sem remover colunas.'
              : 'Exporte novamente o relatorio da Shopee em XLSX ou CSV.',
        }),
    );

  return {
    orderLines:
      [],

    summary: {
      totalRows:
        0,

      parsedRows:
        0,

      invalidRows:
        0,

      uniqueOrders:
        0,

      uniqueSkus:
        0,

      quantitySold:
        0,

      quantityReturned:
        0,

      productSubtotal:
        0,

      transactionFees:
        0,

      netCommissionFees:
        0,

      netServiceFees:
        0,
    },

    errors,
    problems,
    problemSummary:
      summarizeImportProblems({
        validRows:
          0,
        rejectedRows:
          0,
        problems,
      }),
  };
}

function getMissingRequiredHeaders(
  canonicalHeaders:
    CanonicalHeaders,
): string[] {
  const missingHeaders:
  string[] = [];

  if (
    canonicalHeaders.orderId ===
    null
  ) {
    missingHeaders.push(
      'ID do pedido',
    );
  }

  if (
    canonicalHeaders.status ===
    null
  ) {
    missingHeaders.push(
      'Status do pedido',
    );
  }

  if (
    canonicalHeaders.productName ===
    null
  ) {
    missingHeaders.push(
      'Nome do Produto',
    );
  }

  if (
    canonicalHeaders.quantity ===
    null
  ) {
    missingHeaders.push(
      'Quantidade',
    );
  }

  if (
    canonicalHeaders.sku ===
      null &&
    canonicalHeaders.parentSku ===
      null
  ) {
    missingHeaders.push(
      'SKU',
    );
  }

  return missingHeaders;
}

export function parseShopeeOrdersWorksheet(
  worksheet:
    XLSX.WorkSheet,
): ShopeeOrdersParseResult {
  const rangeReference =
    worksheet['!ref'];

  if (!rangeReference) {
    return createEmptyResult([
      'A aba não possui células preenchidas.',
    ]);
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

  const headers =
    createHeaders(
      worksheet,
      headerRowIndex,
      range.s.c,
      range.e.c,
    );

  const canonicalHeaders =
    mapCanonicalHeaders(
      headers,
    );

  const missingHeaders =
    getMissingRequiredHeaders(
      canonicalHeaders,
    );

  if (
    missingHeaders.length >
    0
  ) {
    return createEmptyResult([
      'Cabeçalhos obrigatórios não encontrados: ' +
      missingHeaders.join(
        ', ',
      ) +
      '.',
    ]);
  }

  const orderLines:
  ShopeeOrderLine[] = [];

  const errors:
  string[] = [];

  const problems:
  ImportProblem[] = [];

  const uniqueOrderIds =
    new Set<
      string
    >();

  const uniqueSkus =
    new Set<
      string
    >();

  const orderFinancialValues =
    new Map<
      string,
      OrderFinancialValues
    >();

  let totalRows = 0;
  let invalidRows = 0;
  let quantitySold = 0;
  let quantityReturned = 0;
  let productSubtotal = 0;

  headers.forEach(
    (header) => {
      if (
        !isKnownHeader(header) &&
        !/^Coluna \d+$/.test(header)
      ) {
        problems.push(
          createProblem({
            rowNumber: headerRowIndex + 1,
            columnName: header,
            receivedValue: header,
            code: 'UNKNOWN_HEADER',
            level: 'warning',
            technicalMessage:
              `Header not mapped: ${header}`,
            friendlyMessage:
              'A planilha possui um cabecalho nao reconhecido.',
            suggestion:
              'Confira se o arquivo exportado e um relatorio de pedidos da Shopee.',
          }),
        );
      }
    },
  );

  for (
    let rowIndex =
      headerRowIndex + 1;

    rowIndex <=
      range.e.r;

    rowIndex += 1
  ) {
    const raw =
      createRawRecord(
        worksheet,
        rowIndex,
        range.s.c,
        headers,
      );

    if (
      isEmptyRow(
        raw,
      )
    ) {
      problems.push(
        createProblem({
          rowNumber: rowIndex + 1,
          columnName: null,
          receivedValue: null,
          code: 'EMPTY_ROW',
          level: 'warning',
          technicalMessage: 'Empty row ignored.',
          friendlyMessage:
            'Uma linha vazia foi ignorada.',
          suggestion:
            'Remova linhas vazias do relatorio se quiser reduzir avisos.',
        }),
      );
      continue;
    }

    totalRows += 1;

    const orderId =
      String(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.orderId,
        ) ??
        '',
      ).trim();

    const productName =
      String(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.productName,
        ) ??
        '',
      ).trim();

    const parentSku =
      String(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.parentSku,
        ) ??
        '',
      ).trim() ||
      null;

    const sku =
      String(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.sku,
        ) ??
        '',
      ).trim() ||
      null;

    const quantity =
      parseQuantity(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.quantity,
        ),
        0,
      );

    if (
      !orderId ||
      !productName ||
      (
        !sku &&
        !parentSku
      ) ||
      quantity <= 0
    ) {
      invalidRows += 1;

      if (
        errors.length <
        MAXIMUM_REPORTED_ERRORS
      ) {
        errors.push(
          `Linha ${rowIndex + 1}: ` +
          'pedido, produto, SKU ou quantidade inválidos.',
        );
      }

      problems.push(
        createProblem({
          rowNumber: rowIndex + 1,
          columnName: null,
          receivedValue: JSON.stringify(raw),
          code: 'ROW_REJECTED',
          level: 'error',
          technicalMessage:
            'Required row values are missing or invalid.',
          friendlyMessage:
            'A linha foi rejeitada por pedido, produto, SKU ou quantidade invalidos.',
          suggestion:
            'Preencha pedido, produto, SKU e quantidade maior que zero.',
        }),
      );

      continue;
    }

    const statusValue =
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.status,
      );

    const returnRefundValue =
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.returnRefundStatus,
      );

    const returnedQuantity =
      parseQuantity(
        getRowValue(
          worksheet,
          rowIndex,
          range.s.c,
          canonicalHeaders.returnedQuantity,
        ),
        0,
      );

    const line:
    ShopeeOrderLine = {
      sourceRowNumber:
        rowIndex + 1,

      orderId,

      status:
        parseOrderStatus(
          statusValue,
          returnRefundValue,
        ),

      statusLabel:
        String(
          statusValue ??
          '',
        ).trim(),

      returnRefundStatus:
        String(
          returnRefundValue ??
          '',
        ).trim() ||
        null,

      createdAt:
        parseDate(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.createdAt,
          ),
        ),

      paidAt:
        parseDate(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.paidAt,
          ),
        ),

      completedAt:
        parseDate(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.completedAt,
          ),
        ),

      parentSku,

      sku,

      productName,

      variationName:
        String(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.variationName,
          ) ??
          '',
        ).trim() ||
        null,

      originalPrice:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.originalPrice,
          ),
        ),

      agreedPrice:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.agreedPrice,
          ),
        ),

      quantity,

      returnedQuantity,

      productSubtotal:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.productSubtotal,
          ),
        ),

      transactionFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.transactionFee,
          ),
        ),

      grossCommissionFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.grossCommissionFee,
          ),
        ),

      netCommissionFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.netCommissionFee,
          ),
        ),

      grossServiceFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.grossServiceFee,
          ),
        ),

      netServiceFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.netServiceFee,
          ),
        ),

      orderTotal:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.orderTotal,
          ),
        ),

      globalTotal:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.globalTotal,
          ),
        ),

      estimatedShippingFee:
        parseNumber(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.estimatedShippingFee,
          ),
        ),

      raw,
    };

    [
      {
        key:
          'createdAt',
        header:
          canonicalHeaders.createdAt,
        value:
          line.createdAt,
      },
      {
        key:
          'paidAt',
        header:
          canonicalHeaders.paidAt,
        value:
          line.paidAt,
      },
      {
        key:
          'completedAt',
        header:
          canonicalHeaders.completedAt,
        value:
          line.completedAt,
      },
    ].forEach(
      (field) => {
        const rawValue =
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            field.header,
          );

        if (
          hasText(rawValue) &&
          field.value === null
        ) {
          problems.push(
            createProblem({
              rowNumber:
                rowIndex + 1,
              columnName:
                field.header === null
                  ? field.key
                  : headers[field.header],
              receivedValue:
                rawValue,
              code:
                'INVALID_DATE',
              level:
                'warning',
              technicalMessage:
                'Date value could not be parsed.',
              friendlyMessage:
                'A data da linha nao pode ser interpretada.',
              suggestion:
                'Use uma data valida, por exemplo 31/07/2026.',
            }),
          );
        }
      },
    );

    [
      {
        key:
          'originalPrice',
        header:
          canonicalHeaders.originalPrice,
        value:
          line.originalPrice,
      },
      {
        key:
          'agreedPrice',
        header:
          canonicalHeaders.agreedPrice,
        value:
          line.agreedPrice,
      },
      {
        key:
          'productSubtotal',
        header:
          canonicalHeaders.productSubtotal,
        value:
          line.productSubtotal,
      },
      {
        key:
          'transactionFee',
        header:
          canonicalHeaders.transactionFee,
        value:
          line.transactionFee,
      },
      {
        key:
          'netCommissionFee',
        header:
          canonicalHeaders.netCommissionFee,
        value:
          line.netCommissionFee,
      },
      {
        key:
          'netServiceFee',
        header:
          canonicalHeaders.netServiceFee,
        value:
          line.netServiceFee,
      },
    ].forEach(
      (field) => {
        const rawValue =
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            field.header,
          );

        if (
          hasText(rawValue) &&
          field.value === null
        ) {
          problems.push(
            createProblem({
              rowNumber:
                rowIndex + 1,
              columnName:
                field.header === null
                  ? field.key
                  : headers[field.header],
              receivedValue:
                rawValue,
              code:
                'INVALID_MONEY',
              level:
                'warning',
              technicalMessage:
                'Money value could not be parsed.',
              friendlyMessage:
                'O valor monetario da linha nao pode ser interpretado.',
              suggestion:
                'Use valores como 1234,56 ou 1.234,56.',
            }),
          );
        }
      },
    );

    orderLines.push(
      line,
    );

    uniqueOrderIds.add(
      line.orderId,
    );

    uniqueSkus.add(
      line.sku ??
      line.parentSku ??
      '',
    );

    if (
      line.status !==
      'cancelled'
    ) {
      quantitySold +=
        line.quantity;

      quantityReturned +=
        line.returnedQuantity;

      productSubtotal +=
        line.productSubtotal ??
        0;

      if (
        !orderFinancialValues.has(
          line.orderId,
        )
      ) {
        orderFinancialValues.set(
          line.orderId,
          {
            transactionFee:
              line.transactionFee,

            netCommissionFee:
              line.netCommissionFee,

            netServiceFee:
              line.netServiceFee,
          },
        );
      } else {
        const existingFinancialValues =
          orderFinancialValues.get(
            line.orderId,
          );

        if (
          existingFinancialValues
        ) {
          if (
            existingFinancialValues
              .transactionFee ===
              null &&
            line.transactionFee !==
              null
          ) {
            existingFinancialValues
              .transactionFee =
                line.transactionFee;
          }

          if (
            existingFinancialValues
              .netCommissionFee ===
              null &&
            line.netCommissionFee !==
              null
          ) {
            existingFinancialValues
              .netCommissionFee =
                line.netCommissionFee;
          }

          if (
            existingFinancialValues
              .netServiceFee ===
              null &&
            line.netServiceFee !==
              null
          ) {
            existingFinancialValues
              .netServiceFee =
                line.netServiceFee;
          }
        }
      }
    }
  }

  let transactionFees = 0;
  let netCommissionFees = 0;
  let netServiceFees = 0;

  orderFinancialValues.forEach(
    (
      financialValues,
    ) => {
      transactionFees +=
        financialValues.transactionFee ??
        0;

      netCommissionFees +=
        financialValues.netCommissionFee ??
        0;

      netServiceFees +=
        financialValues.netServiceFee ??
        0;
    },
  );

  return {
    orderLines,

    summary: {
      totalRows,

      parsedRows:
        orderLines.length,

      invalidRows,

      uniqueOrders:
        uniqueOrderIds.size,

      uniqueSkus:
        uniqueSkus.size,

      quantitySold,

      quantityReturned,

      productSubtotal:
        roundCurrency(
          productSubtotal,
        ),

      transactionFees:
        roundCurrency(
          transactionFees,
        ),

      netCommissionFees:
        roundCurrency(
          netCommissionFees,
        ),

      netServiceFees:
        roundCurrency(
          netServiceFees,
        ),
    },

    errors,
    problems,
    problemSummary:
      summarizeImportProblems({
        validRows:
          orderLines.length,
        rejectedRows:
          invalidRows,
        problems,
      }),
  };
}
