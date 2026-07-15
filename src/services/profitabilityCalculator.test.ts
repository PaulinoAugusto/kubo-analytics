import {
  describe,
  expect,
  it,
} from 'vitest';

import type {
  ProductCostWithOptionalEnd,
} from './profitabilityCalculator';

import type {
  ShopeeOrderLine,
} from '../shared/imports';

import {
  allocateCentsByWeight,
  calculateProfitability,
  fromCents,
  resolveCostForLine,
  toCents,
} from './profitabilityCalculator';

function createLine(
  overrides:
    Partial<ShopeeOrderLine>,
): ShopeeOrderLine {
  return {
    sourceRowNumber:
      2,
    orderId:
      'ORD-1',
    status:
      'completed',
    statusLabel:
      'Completed',
    returnRefundStatus:
      null,
    createdAt:
      '2026-05-10T10:00:00',
    paidAt:
      '2026-05-10T10:05:00',
    completedAt:
      '2026-05-11T10:00:00',
    parentSku:
      'PARENT-1',
    sku:
      'SKU-1',
    productName:
      'Produto Teste',
    variationName:
      'Azul',
    originalPrice:
      100,
    agreedPrice:
      90,
    quantity:
      1,
    returnedQuantity:
      0,
    productSubtotal:
      90,
    transactionFee:
      1,
    grossCommissionFee:
      0,
    netCommissionFee:
      2,
    grossServiceFee:
      0,
    netServiceFee:
      3,
    orderTotal:
      90,
    globalTotal:
      90,
    estimatedShippingFee:
      0,
    raw:
      {},
    ...overrides,
  };
}

function createCost(
  overrides:
    Partial<ProductCostWithOptionalEnd>,
): ProductCostWithOptionalEnd {
  return {
    id:
      1,
    projectId:
      1,
    sku:
      'SKU-1',
    productName:
      'Produto Teste',
    unitCost:
      20,
    status:
      'active',
    effectiveFrom:
      '2026-01-01',
    createdAt:
      '2026-01-01T00:00:00',
    updatedAt:
      '2026-01-01T00:00:00',
    ...overrides,
  };
}

describe('profitabilityCalculator', () => {
  it('converte valores para centavos sem espalhar ponto flutuante', () => {
    expect(toCents(10.235)).toBe(1024);
    expect(toCents(null)).toBeNull();
    expect(fromCents(1024)).toBe(10.24);
  });

  it('rateia taxas por peso e reconcilia todos os centavos', () => {
    const allocations =
      allocateCentsByWeight(
        100,
        [
          {
            key:
              'B',
            weightCents:
              100,
          },
          {
            key:
              'A',
            weightCents:
              100,
          },
          {
            key:
              'C',
            weightCents:
              100,
          },
        ],
      );

    expect(
      allocations.reduce(
        (
          total,
          allocation,
        ) =>
          total +
          allocation.amountCents,
        0,
      ),
    ).toBe(100);
    expect(allocations).toEqual([
      {
        key:
          'A',
        amountCents:
          34,
      },
      {
        key:
          'B',
        amountCents:
          33,
      },
      {
        key:
          'C',
        amountCents:
          33,
      },
    ]);
  });

  it('rateia taxa em subtotal zero sem divisao invalida', () => {
    const allocations =
      allocateCentsByWeight(
        -101,
        [
          {
            key:
              'A',
            weightCents:
              0,
          },
          {
            key:
              'B',
            weightCents:
              0,
          },
        ],
      );

    expect(allocations).toEqual([
      {
        key:
          'A',
        amountCents:
          -51,
      },
      {
        key:
          'B',
        amountCents:
          -50,
      },
    ]);
  });

  it('usa SKU da variacao antes do SKU principal e respeita vigencia', () => {
    const line =
      createLine({
        sku:
          'SKU-VAR',
        parentSku:
          'SKU-PARENT',
      });

    const result =
      resolveCostForLine(
        line,
        [
          createCost({
            id:
              1,
            sku:
              'SKU-PARENT',
            unitCost:
              10,
          }),
          createCost({
            id:
              2,
            sku:
              'SKU-VAR',
            unitCost:
              15,
            effectiveFrom:
              '2026-05-01',
          }),
        ],
      );

    expect(result.status).toBe('matched');
    expect(result.lookupSku).toBe('SKU-VAR');
    expect(result.matchedCost?.unitCost).toBe(15);
  });

  it('relaciona SKU com custo ignorando espacos e diferenca de caixa', () => {
    const result =
      resolveCostForLine(
        createLine({
          sku:
            ' sku-var ',
          parentSku:
            'PARENT-IGNORADO',
        }),
        [
          createCost({
            sku:
              'SKU-VAR',
            unitCost:
              18,
          }),
        ],
      );

    expect(result.status).toBe('matched');
    expect(result.lookupSku).toBe('sku-var');
    expect(result.matchedCost?.unitCost).toBe(18);
  });

  it('usa fallback para SKU principal quando SKU da variacao esta ausente', () => {
    const result =
      resolveCostForLine(
        createLine({
          sku:
            null,
          parentSku:
            'SKU-PARENT',
        }),
        [
          createCost({
            sku:
              'SKU-PARENT',
            unitCost:
              12,
          }),
        ],
      );

    expect(result.status).toBe('matched');
    expect(result.lookupSku).toBe('SKU-PARENT');
  });

  it('nao usa custo futuro ou expirado', () => {
    const line =
      createLine({});

    const futureResult =
      resolveCostForLine(
        line,
        [
          createCost({
            effectiveFrom:
              '2026-06-01',
          }),
        ],
      );

    const expiredResult =
      resolveCostForLine(
        line,
        [
          createCost({
            effectiveFrom:
              '2026-01-01',
            effectiveTo:
              '2026-05-01',
          }),
        ],
      );

    expect(futureResult.status).toBe('no_effective_cost');
    expect(expiredResult.status).toBe('no_effective_cost');
  });

  it('usa custo historico inativo quando estava vigente na data da venda', () => {
    const result =
      resolveCostForLine(
        createLine({
          sku:
            'SKU-HIST',
          completedAt:
            '2026-03-10T12:00:00',
        }),
        [
          createCost({
            sku:
              'SKU-HIST',
            unitCost:
              30,
            status:
              'active',
            effectiveFrom:
              '2026-04-01',
          }),
          createCost({
            sku:
              'SKU-HIST',
            unitCost:
              20,
            status:
              'inactive',
            effectiveFrom:
              '2026-01-01',
            effectiveTo:
              '2026-03-31',
          }),
        ],
      );

    expect(result.status).toBe('matched');
    expect(result.matchedCost?.unitCost).toBe(20);
  });

  it('diferencia SKU ausente, SKU nao encontrado e custo invalido', () => {
    expect(
      resolveCostForLine(
        createLine({
          sku:
            null,
          parentSku:
            null,
        }),
        [],
      ).status,
    ).toBe('missing_sku');

    expect(
      resolveCostForLine(
        createLine({
          sku:
            'SKU-X',
        }),
        [],
      ).status,
    ).toBe('sku_not_found');

    expect(
      resolveCostForLine(
        createLine({}),
        [
          createCost({
            unitCost:
              Number.NaN,
          }),
        ],
      ).status,
    ).toBe('invalid_cost');
  });

  it('calcula lucro por item, devolucao parcial, cobertura de custos e pedidos cancelados', () => {
    const result =
      calculateProfitability(
        [
          createLine({
            sourceRowNumber:
              2,
            orderId:
              'ORD-1',
            sku:
              'SKU-1',
            quantity:
              2,
            returnedQuantity:
              1,
            productSubtotal:
              100,
            transactionFee:
              1,
            netCommissionFee:
              2,
            netServiceFee:
              3,
          }),
          createLine({
            sourceRowNumber:
              3,
            orderId:
              'ORD-1',
            sku:
              'SKU-2',
            quantity:
              1,
            returnedQuantity:
              0,
            productSubtotal:
              100,
            transactionFee:
              999,
            netCommissionFee:
              999,
            netServiceFee:
              999,
          }),
          createLine({
            sourceRowNumber:
              4,
            orderId:
              'ORD-2',
            sku:
              'SKU-CANCELLED',
            status:
              'cancelled',
            productSubtotal:
              500,
            transactionFee:
              50,
            netCommissionFee:
              50,
            netServiceFee:
              50,
          }),
        ],
        [
          createCost({
            sku:
              'SKU-1',
            unitCost:
              20,
          }),
        ],
      );

    expect(result.items[0]).toMatchObject({
      netQuantity: 1,
      revenueCents: 10000,
      allocatedFeesCents: 300,
      goodsCostCents: 2000,
      contributionProfitCents: 7700,
    });
    expect(result.items[1].costResolution.status).toBe('sku_not_found');
    expect(result.items[2]).toMatchObject({
      revenueCents: 0,
      allocatedFeesCents: 0,
      contributionProfitCents: null,
    });
    expect(result.summary).toMatchObject({
      revenueCents: 20000,
      feesCents: 600,
      goodsCostCents: 2000,
      contributionProfitCents: 17400,
      costCoveredRevenueCents: 10000,
      missingCostRevenueCents: 10000,
      costCoverage: 0.5,
    });
  });

  it('usa o primeiro valor de taxa disponivel no pedido antes do rateio', () => {
    const result =
      calculateProfitability(
        [
          createLine({
            sourceRowNumber:
              2,
            orderId:
              'ORD-TAX',
            sku:
              'SKU-1',
            productSubtotal:
              100,
            transactionFee:
              null,
            netCommissionFee:
              null,
            netServiceFee:
              null,
          }),
          createLine({
            sourceRowNumber:
              3,
            orderId:
              'ORD-TAX',
            sku:
              'SKU-1',
            productSubtotal:
              100,
            transactionFee:
              1,
            netCommissionFee:
              2,
            netServiceFee:
              3,
          }),
        ],
        [
          createCost({
            sku:
              'SKU-1',
            unitCost:
              10,
          }),
        ],
      );

    expect(
      result.items.map(
        (item) =>
          item.allocatedFeesCents,
      ),
    ).toEqual([
      300,
      300,
    ]);
    expect(result.summary.feesCents).toBe(600);
  });
});
