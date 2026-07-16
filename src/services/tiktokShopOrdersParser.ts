import * as XLSX from 'xlsx';

import type {
  TiktokShopOrderLine,
  TiktokShopOrdersParseResult,
} from '../shared/imports';

type RowRecord =
  Record<string, string>;

const COLUMN_ALIASES = {
  orderId: [
    'order id',
    'id do pedido',
  ],
  itemId: [
    'order item id',
    'item id',
    'id do item',
  ],
  shopName: [
    'shop name',
    'store',
    'loja',
  ],
  status: [
    'order status',
    'status do pedido',
    'status',
  ],
  createdAt: [
    'created time',
    'created at',
    'data do pedido',
  ],
  paidAt: [
    'paid time',
    'paid at',
    'data do pagamento',
  ],
  cancelledAt: [
    'cancelled time',
    'canceled time',
    'data do cancelamento',
  ],
  sku: [
    'seller sku',
    'sku',
    'sku do vendedor',
  ],
  productName: [
    'product name',
    'nome do produto',
  ],
  variationName: [
    'variation',
    'variation name',
    'nome da variacao',
  ],
  quantity: [
    'quantity',
    'quantidade',
  ],
  currency: [
    'currency',
    'moeda',
  ],
  itemPrice: [
    'item price',
    'sku subtotal before discount',
    'preco do item',
  ],
  discount: [
    'seller discount',
    'platform discount',
    'discount',
    'desconto',
  ],
  fees: [
    'platform fee',
    'transaction fee',
    'fee',
    'taxa',
  ],
  shipping: [
    'shipping fee',
    'frete',
  ],
  refund: [
    'refund amount',
    'refund',
    'reembolso',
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

function getCellText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return String(value).trim();
}

function parseNumber(value: string): number | null {
  if (!value.trim()) {
    return null;
  }

  const normalized = value
    .replace(/[^\d,.-]/g, '')
    .replace(/\.(?=\d{3}(?:\D|$))/g, '')
    .replace(',', '.');

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildHeaderMap(headers: string[]): Map<string, string> {
  const map = new Map<string, string>();

  headers.forEach((header) => {
    map.set(normalizeText(header), header);
  });

  return map;
}

function getValue(
  row: RowRecord,
  headerMap: Map<string, string>,
  aliases: readonly string[],
): string {
  const matchedAlias = aliases.find((alias) =>
    headerMap.has(normalizeText(alias)),
  );

  if (!matchedAlias) {
    return '';
  }

  return row[headerMap.get(normalizeText(matchedAlias)) ?? ''] ?? '';
}

function parseRows(worksheet: XLSX.WorkSheet): RowRecord[] {
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  }).map((row) => {
    const normalizedRow: RowRecord = {};

    Object.entries(row).forEach(([key, value]) => {
      normalizedRow[key] = getCellText(value);
    });

    return normalizedRow;
  });
}

export function parseTiktokShopOrdersWorksheet(
  worksheet:
    XLSX.WorkSheet,
): TiktokShopOrdersParseResult {
  const rows = parseRows(worksheet);
  const headers = rows[0] ? Object.keys(rows[0]) : [];
  const headerMap = buildHeaderMap(headers);
  const errors: string[] = [];
  const orderLines: TiktokShopOrderLine[] = [];

  rows.forEach((row, rowIndex) => {
    const orderId = getValue(row, headerMap, COLUMN_ALIASES.orderId);
    const productName = getValue(row, headerMap, COLUMN_ALIASES.productName);
    const quantity = parseNumber(
      getValue(row, headerMap, COLUMN_ALIASES.quantity),
    );

    if (!orderId || !productName || quantity === null || quantity <= 0) {
      errors.push(`Linha ${rowIndex + 2}: pedido, produto ou quantidade invalida.`);
      return;
    }

    orderLines.push({
      sourceRowNumber:
        rowIndex + 2,
      orderId,
      itemId:
        getValue(row, headerMap, COLUMN_ALIASES.itemId) || null,
      shopName:
        getValue(row, headerMap, COLUMN_ALIASES.shopName) || null,
      status:
        getValue(row, headerMap, COLUMN_ALIASES.status) || 'unknown',
      createdAt:
        getValue(row, headerMap, COLUMN_ALIASES.createdAt) || null,
      paidAt:
        getValue(row, headerMap, COLUMN_ALIASES.paidAt) || null,
      cancelledAt:
        getValue(row, headerMap, COLUMN_ALIASES.cancelledAt) || null,
      sku:
        getValue(row, headerMap, COLUMN_ALIASES.sku) || null,
      productName,
      variationName:
        getValue(row, headerMap, COLUMN_ALIASES.variationName) || null,
      quantity,
      currency:
        getValue(row, headerMap, COLUMN_ALIASES.currency) || null,
      itemPrice:
        parseNumber(getValue(row, headerMap, COLUMN_ALIASES.itemPrice)),
      discount:
        parseNumber(getValue(row, headerMap, COLUMN_ALIASES.discount)),
      fees:
        parseNumber(getValue(row, headerMap, COLUMN_ALIASES.fees)),
      shipping:
        parseNumber(getValue(row, headerMap, COLUMN_ALIASES.shipping)),
      refund:
        parseNumber(getValue(row, headerMap, COLUMN_ALIASES.refund)),
      raw:
        row,
    });
  });

  return {
    orderLines,
    summary: {
      totalRows:
        rows.length,
      parsedRows:
        orderLines.length,
      invalidRows:
        errors.length,
      uniqueOrders:
        new Set(orderLines.map((line) => line.orderId)).size,
      quantitySold:
        orderLines.reduce((total, line) => total + line.quantity, 0),
      grossSales:
        orderLines.reduce((total, line) => total + (line.itemPrice ?? 0), 0),
      discounts:
        orderLines.reduce((total, line) => total + (line.discount ?? 0), 0),
      fees:
        orderLines.reduce((total, line) => total + (line.fees ?? 0), 0),
      refunds:
        orderLines.reduce((total, line) => total + (line.refund ?? 0), 0),
      experimental:
        true,
    },
    errors,
  };
}
