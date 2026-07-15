import * as XLSX from 'xlsx';

import type {
  ShopeeBalanceParseResult,
  ShopeeBalanceTransaction,
  TransactionDirection,
  TransactionStatus,
} from '../shared/imports';

const MAXIMUM_HEADER_SEARCH_ROWS = 30;
const MAXIMUM_REPORTED_ERRORS = 20;

interface CanonicalHeaders {
  date: number | null;
  transactionType: number | null;
  description: number | null;
  orderId: number | null;
  direction: number | null;
  amount: number | null;
  status: number | null;
  balanceAfter: number | null;
}

const HEADER_ALIASES = {
  date: [
    'data',
    'date',
  ],

  transactionType: [
    'tipo de transacao',
    'transaction type',
  ],

  description: [
    'descricao',
    'description',
  ],

  orderId: [
    'id do pedido',
    'order id',
    'order number',
  ],

  direction: [
    'direcao do dinheiro',
    'money direction',
    'direction',
  ],

  amount: [
    'valor',
    'amount',
  ],

  status: [
    'status',
  ],

  balanceAfter: [
    'balanca apos as transacoes',
    'saldo apos as transacoes',
    'saldo apos a transacao',
    'balance after transaction',
    'balance after transactions',
  ],
} as const;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getCellRawValue(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  columnIndex: number,
): unknown {
  const address = XLSX.utils.encode_cell({
    r: rowIndex,
    c: columnIndex,
  });

  return worksheet[address]?.v ?? null;
}

function getCellText(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  columnIndex: number,
): string {
  const value = getCellRawValue(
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

  if (value instanceof Date) {
    return createIsoDate(
      value.getFullYear(),
      value.getMonth() + 1,
      value.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
    );
  }

  return String(value).trim();
}

function countFilledCells(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  startColumn: number,
  endColumn: number,
): number {
  let count = 0;

  for (
    let columnIndex = startColumn;
    columnIndex <= endColumn;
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
  worksheet: XLSX.WorkSheet,
  range: XLSX.Range,
): number {
  const lastSearchRow = Math.min(
    range.e.r,
    range.s.r +
      MAXIMUM_HEADER_SEARCH_ROWS -
      1,
  );

  let bestRowIndex = range.s.r;
  let bestFilledCellCount = 0;

  for (
    let rowIndex = range.s.r;
    rowIndex <= lastSearchRow;
    rowIndex += 1
  ) {
    const filledCellCount = countFilledCells(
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
      normalizeText(baseHeader);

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
  headers: string[],
  aliases: readonly string[],
): number | null {
  const normalizedAliases =
    aliases.map(normalizeText);

  const index = headers.findIndex(
    (header) =>
      normalizedAliases.includes(
        normalizeText(header),
      ),
  );

  return index >= 0
    ? index
    : null;
}

function mapCanonicalHeaders(
  headers: string[],
): CanonicalHeaders {
  return {
    date: findHeaderColumn(
      headers,
      HEADER_ALIASES.date,
    ),

    transactionType: findHeaderColumn(
      headers,
      HEADER_ALIASES.transactionType,
    ),

    description: findHeaderColumn(
      headers,
      HEADER_ALIASES.description,
    ),

    orderId: findHeaderColumn(
      headers,
      HEADER_ALIASES.orderId,
    ),

    direction: findHeaderColumn(
      headers,
      HEADER_ALIASES.direction,
    ),

    amount: findHeaderColumn(
      headers,
      HEADER_ALIASES.amount,
    ),

    status: findHeaderColumn(
      headers,
      HEADER_ALIASES.status,
    ),

    balanceAfter: findHeaderColumn(
      headers,
      HEADER_ALIASES.balanceAfter,
    ),
  };
}

function getRowValue(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  startColumn: number,
  relativeColumnIndex: number | null,
): unknown {
  if (relativeColumnIndex === null) {
    return null;
  }

  return getCellRawValue(
    worksheet,
    rowIndex,
    startColumn + relativeColumnIndex,
  );
}

function parseNumber(
  value: unknown,
): number | null {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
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
    String(value).trim();

  if (!originalText) {
    return null;
  }

  let numericText = originalText
    .replace(/\s/g, '')
    .replace(/[^\d,.-]/g, '');

  if (!numericText) {
    return null;
  }

  const lastComma =
    numericText.lastIndexOf(',');

  const lastDot =
    numericText.lastIndexOf('.');

  if (
    lastComma >= 0 &&
    lastDot >= 0
  ) {
    if (lastComma > lastDot) {
      numericText = numericText
        .replace(/\./g, '')
        .replace(',', '.');
    } else {
      numericText =
        numericText.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    const digitsAfterComma =
      numericText.length -
      lastComma -
      1;

    numericText =
      digitsAfterComma === 3
        ? numericText.replace(/,/g, '')
        : numericText.replace(',', '.');
  } else if (lastDot >= 0) {
    const digitsAfterDot =
      numericText.length -
      lastDot -
      1;

    if (digitsAfterDot === 3) {
      numericText =
        numericText.replace(/\./g, '');
    }
  }

  const parsedValue =
    Number(numericText);

  return Number.isFinite(parsedValue)
    ? parsedValue
    : null;
}

function createIsoDate(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): string {
  const pad = (value: number) =>
    String(value).padStart(2, '0');

  return (
    `${year}-${pad(month)}-${pad(day)}` +
    `T${pad(hour)}:${pad(minute)}:` +
    `${pad(second)}`
  );
}

function isValidDateParts(
  year: number,
  month: number,
  day: number,
): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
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
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function parseDate(
  value: unknown,
): string | null {
  if (value instanceof Date) {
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
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    const parsedDate =
      XLSX.SSF.parse_date_code(value);

    if (parsedDate) {
      return createIsoDate(
        parsedDate.y,
        parsedDate.m,
        parsedDate.d,
        parsedDate.H,
        parsedDate.M,
        Math.floor(parsedDate.S),
      );
    }
  }

  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const text = String(value).trim();

  if (!text) {
    return null;
  }

  const databaseDateMatch = text.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );

  if (databaseDateMatch) {
    const year =
      Number(databaseDateMatch[1]);
    const month =
      Number(databaseDateMatch[2]);
    const day =
      Number(databaseDateMatch[3]);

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
      Number(databaseDateMatch[4] ?? 0),
      Number(databaseDateMatch[5] ?? 0),
      Number(databaseDateMatch[6] ?? 0),
    );
  }

  const brazilianDateMatch = text.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  );

  if (brazilianDateMatch) {
    const year =
      Number(brazilianDateMatch[3]);
    const month =
      Number(brazilianDateMatch[2]);
    const day =
      Number(brazilianDateMatch[1]);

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
      Number(brazilianDateMatch[4] ?? 0),
      Number(brazilianDateMatch[5] ?? 0),
      Number(brazilianDateMatch[6] ?? 0),
    );
  }

  const parsedTimestamp = Date.parse(text);

  if (!Number.isNaN(parsedTimestamp)) {
    const parsedDate =
      new Date(parsedTimestamp);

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

function parseDirection(
  value: unknown,
  amount: number | null,
): TransactionDirection {
  const normalizedValue =
    normalizeText(String(value ?? ''));

  if (
    [
      'entrada',
      'credito',
      'credit',
      'inflow',
      'recebimento',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'inflow';
  }

  if (
    [
      'saida',
      'debito',
      'debit',
      'outflow',
      'pagamento',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'outflow';
  }

  if (amount !== null) {
    if (amount > 0) {
      return 'inflow';
    }

    if (amount < 0) {
      return 'outflow';
    }
  }

  return 'unknown';
}

function parseStatus(
  value: unknown,
): TransactionStatus {
  const normalizedValue =
    normalizeText(String(value ?? ''));

  if (
    [
      'concluido',
      'concluida',
      'completo',
      'completa',
      'completed',
      'sucesso',
      'success',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'completed';
  }

  if (
    [
      'pendente',
      'pending',
      'processando',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'pending';
  }

  if (
    [
      'cancelado',
      'cancelada',
      'cancelled',
      'canceled',
      'estornado',
      'estornada',
      'revertido',
      'revertida',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'cancelled';
  }

  if (
    [
      'falhou',
      'failed',
      'erro',
      'recusado',
      'recusada',
    ].some((term) =>
      normalizedValue.includes(term),
    )
  ) {
    return 'failed';
  }

  return 'unknown';
}

function createRawRecord(
  worksheet: XLSX.WorkSheet,
  rowIndex: number,
  startColumn: number,
  headers: string[],
): Record<string, string> {
  const raw: Record<string, string> = {};

  headers.forEach(
    (header, relativeColumnIndex) => {
      raw[header] = getCellText(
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
  raw: Record<string, string>,
): boolean {
  return Object.values(raw).every(
    (value) => value.length === 0,
  );
}

export function parseShopeeBalanceWorksheet(
  worksheet: XLSX.WorkSheet,
): ShopeeBalanceParseResult {
  const rangeReference =
    worksheet['!ref'];

  if (!rangeReference) {
    return {
      transactions: [],

      summary: {
        totalRows: 0,
        parsedRows: 0,
        invalidRows: 0,
        inflow: 0,
        outflow: 0,
        netMovement: 0,
        endingBalance: null,
      },

      errors: [
        'A aba não possui células preenchidas.',
      ],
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

  const headers =
    createHeaders(
      worksheet,
      headerRowIndex,
      range.s.c,
      range.e.c,
    );

  const canonicalHeaders =
    mapCanonicalHeaders(headers);

  const transactions:
  ShopeeBalanceTransaction[] = [];

  const errors: string[] = [];

  let totalRows = 0;
  let invalidRows = 0;
  let inflow = 0;
  let outflow = 0;
  let endingBalance: number | null = null;
  let endingBalanceDate: string | null = null;

  for (
    let rowIndex = headerRowIndex + 1;
    rowIndex <= range.e.r;
    rowIndex += 1
  ) {
    const raw = createRawRecord(
      worksheet,
      rowIndex,
      range.s.c,
      headers,
    );

    if (isEmptyRow(raw)) {
      continue;
    }

    totalRows += 1;

    const amount = parseNumber(
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.amount,
      ),
    );

    const date = parseDate(
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.date,
      ),
    );

    const description = String(
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.description,
      ) ?? '',
    ).trim();

    const direction = parseDirection(
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.direction,
      ),
      amount,
    );

    const statusValue =
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.status,
      );

    const balanceAfter = parseNumber(
      getRowValue(
        worksheet,
        rowIndex,
        range.s.c,
        canonicalHeaders.balanceAfter,
      ),
    );

    if (
      date === null &&
      amount === null &&
      description.length === 0
    ) {
      invalidRows += 1;

      if (
        errors.length <
        MAXIMUM_REPORTED_ERRORS
      ) {
        errors.push(
          `Linha ${rowIndex + 1}: ` +
          'não foi possível identificar data, valor ou descrição.',
        );
      }

      continue;
    }

    const transaction:
    ShopeeBalanceTransaction = {
      sourceRowNumber:
        rowIndex + 1,

      date,

      transactionType:
        String(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.transactionType,
          ) ?? '',
        ).trim(),

      description,

      orderId:
        String(
          getRowValue(
            worksheet,
            rowIndex,
            range.s.c,
            canonicalHeaders.orderId,
          ) ?? '',
        ).trim() || null,

      direction,

      amount,

      status:
        parseStatus(statusValue),

      statusLabel:
        String(statusValue ?? '').trim(),

      balanceAfter,

      raw,
    };

    transactions.push(transaction);

    if (amount !== null) {
      if (direction === 'inflow') {
        inflow += Math.abs(amount);
      } else if (direction === 'outflow') {
        outflow += Math.abs(amount);
      }
    }

    if (balanceAfter !== null) {
      if (
        date !== null &&
        (
          endingBalanceDate === null ||
          date > endingBalanceDate
        )
      ) {
        endingBalanceDate = date;
        endingBalance = balanceAfter;
      } else if (
        date === null &&
        endingBalance === null
      ) {
        endingBalance = balanceAfter;
      }
    }
  }

  return {
    transactions,

    summary: {
      totalRows,
      parsedRows:
        transactions.length,

      invalidRows,

      inflow,

      outflow,

      netMovement:
        inflow - outflow,

      endingBalance,
    },

    errors,
  };
}
