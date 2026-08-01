import {
  describe,
  expect,
  it,
} from 'vitest';

import type {
  ImportProblem,
} from '../shared/importProblems';
import {
  createImportProblemsCsvFileName,
  exportImportProblemsToCsv,
} from '../shared/importProblems';

function createProblem():
ImportProblem {
  return {
    reportType:
      'shopee_orders',
    fileName:
      'pedidos.csv',
    sheetName:
      'Pedidos',
    rowNumber:
      2,
    columnName:
      'Valor Total',
    receivedValue:
      'R$ "1;23", quebra\nlinha',
    code:
      'INVALID_MONEY',
    level:
      'warning',
    technicalMessage:
      'Money parse failed; value has quotes, semicolon and comma.',
    friendlyMessage:
      'Valor monetario invalido.',
    suggestion:
      'Use 1234,56.',
    occurredAt:
      '2026-07-14T12:00:00.000Z',
    context: {
      source:
        'test',
    },
  };
}

describe('importProblems CSV', () => {
  it('exporta CSV UTF-8 com BOM e escapamento para Excel em portugues', () => {
    const csv =
      exportImportProblemsToCsv([
        createProblem(),
      ]);

    expect(
      csv.charCodeAt(0),
    ).toBe(0xFEFF);
    expect(csv).toContain(
      'tipo_relatorio;arquivo;planilha',
    );
    expect(csv).toContain(
      '"R$ ""1;23"", quebra linha"',
    );
    expect(csv).toContain(
      '"Money parse failed; value has quotes',
    );
  });

  it('gera nome com data e tipo do relatorio', () => {
    expect(
      createImportProblemsCsvFileName(
        'shopee_orders',
        new Date(
          '2026-07-14T12:00:00.000Z',
        ),
      ),
    ).toBe(
      'kubo-problemas-importacao-shopee_orders-2026-07-14T12-00-00-000Z.csv',
    );
  });
});
