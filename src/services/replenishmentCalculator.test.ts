import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  calculateReplenishmentItem,
} from './replenishmentCalculator';

function createInput() {
  return {
    productId:
      1,
    internalSku:
      'SKU-1',
    productName:
      'Produto',
    category:
      'Categoria',
    availableStock:
      20,
    physicalStock:
      25,
    reservedStock:
      5,
    soldQuantity:
      30,
    periodDays:
      30,
    daysSinceFirstSale:
      20,
    daysWithoutSale:
      1,
    replenishmentLeadTimeDays:
      10,
    minimumStock:
      5,
    safetyStock:
      3,
    unitsPerBox:
      6,
    referenceStandardCost:
      10,
    lowCoverageDays:
      12,
    excessCoverageDays:
      90,
    idleDays:
      60,
    roundToBox:
      true,
    today:
      new Date('2026-05-01T00:00:00.000Z'),
  };
}

describe('calculateReplenishmentItem', () => {
  it('calcula media, cobertura e ponto de pedido sem dividir por zero', () => {
    const item =
      calculateReplenishmentItem(
        createInput(),
      );

    expect(item.dailyAverageSales).toBe(1);
    expect(item.weeklyAverageSales).toBe(7);
    expect(item.coverageDays).toBe(20);
    expect(item.reorderPoint).toBe(13);
    expect(item.suggestedPurchaseQuantity).toBe(0);
    expect(item.requiredCapital).toBe(0);
  });

  it('arredonda sugestao por caixa fechada', () => {
    const item =
      calculateReplenishmentItem({
        ...createInput(),
        availableStock:
          2,
      });

    expect(item.suggestedPurchaseQuantity).toBe(18);
    expect(item.requiredCapital).toBe(180);
  });

  it('diferencia produto sem venda com dados insuficientes', () => {
    const item =
      calculateReplenishmentItem({
        ...createInput(),
        soldQuantity:
          0,
        daysSinceFirstSale:
          null,
        availableStock:
          0,
      });

    expect(item.dailyAverageSales).toBeNull();
    expect(item.coverageDays).toBeNull();
    expect(item.hasInsufficientData).toBe(true);
    expect(
      item.alerts.some(
        (alert) =>
          alert.code ===
          'INSUFFICIENT_DATA',
      ),
    ).toBe(true);
  });

  it('alerta ruptura antes da reposicao e estoque minimo', () => {
    const item =
      calculateReplenishmentItem({
        ...createInput(),
        availableStock:
          2,
      });

    expect(
      item.alerts.map(
        (alert) =>
          alert.code,
      ),
    ).toContain('STOCK_BELOW_MINIMUM');
    expect(
      item.alerts.map(
        (alert) =>
          alert.code,
      ),
    ).toContain('STOCKOUT_BEFORE_REPLENISHMENT');
  });

  it('alerta excesso e produto parado', () => {
    const item =
      calculateReplenishmentItem({
        ...createInput(),
        availableStock:
          200,
        daysWithoutSale:
          90,
      });

    expect(
      item.alerts.map(
        (alert) =>
          alert.code,
      ),
    ).toContain('EXCESS_COVERAGE');
    expect(
      item.alerts.map(
        (alert) =>
          alert.code,
      ),
    ).toContain('IDLE_PRODUCT');
  });
});
