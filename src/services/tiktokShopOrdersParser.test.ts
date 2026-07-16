import * as XLSX from 'xlsx';
import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  parseTiktokShopOrdersWorksheet,
} from './tiktokShopOrdersParser';

function createWorksheet() {
  return XLSX.utils.json_to_sheet([
    {
      'Order ID':
        'TT-1',
      'Order Item ID':
        'ITEM-1',
      'Shop Name':
        'Loja TikTok',
      'Order Status':
        'Completed',
      'Created Time':
        '2026-05-01 10:00:00',
      'Seller SKU':
        'SKU-1',
      'Product Name':
        'Produto TikTok',
      Quantity:
        '2',
      Currency:
        'BRL',
      'Item Price':
        '120,50',
      Discount:
        '10,00',
      Fee:
        '5,50',
      Refund:
        '0',
    },
    {
      'Order ID':
        '',
      'Product Name':
        'Invalido',
      Quantity:
        '0',
    },
  ]);
}

describe('parseTiktokShopOrdersWorksheet', () => {
  it('processa fixture sintetica com parser experimental', () => {
    const result =
      parseTiktokShopOrdersWorksheet(
        createWorksheet(),
      );

    expect(result.summary.experimental).toBe(true);
    expect(result.summary.parsedRows).toBe(1);
    expect(result.summary.invalidRows).toBe(1);
    expect(result.summary.uniqueOrders).toBe(1);
    expect(result.summary.quantitySold).toBe(2);
    expect(result.summary.grossSales).toBe(120.5);
    expect(result.summary.discounts).toBe(10);
    expect(result.summary.fees).toBe(5.5);
    expect(result.orderLines[0]).toMatchObject({
      orderId:
        'TT-1',
      sku:
        'SKU-1',
      productName:
        'Produto TikTok',
      quantity:
        2,
      currency:
        'BRL',
    });
  });
});
