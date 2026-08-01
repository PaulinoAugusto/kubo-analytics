import * as XLSX from 'xlsx';

import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  parseShopeeBalanceWorksheet,
} from './shopeeBalanceParser';

function createWorksheet(
  rows: unknown[][],
): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet(rows);
}

describe('parseShopeeBalanceWorksheet', () => {
  it('normaliza datas, valores, direcoes e status de transacoes de saldo', () => {
    const worksheet = createWorksheet([
      [
        'Data',
        'Tipo de Transacao',
        'Descricao',
        'ID do Pedido',
        'Direcao do Dinheiro',
        'Valor',
        'Status',
        'Saldo apos a transacao',
      ],
      [
        '12/07/2026 15:30',
        'Renda do Pedido',
        'Venda confirmada',
        'ORD-1',
        'Entrada',
        'R$ 1.234,56',
        'Completed',
        '2.000,10',
      ],
      [
        '2026-07-13 09:05',
        'Saldo da Carteira - Pagamento',
        'Shopee Ads',
        '',
        'Saida',
        '-45.90',
        'Pendente',
        '1954.20',
      ],
    ]);

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.summary).toMatchObject({
      totalRows: 2,
      parsedRows: 2,
      invalidRows: 0,
      inflow: 1234.56,
      outflow: 45.9,
      netMovement: 1188.6599999999999,
      endingBalance: 1954.2,
    });
    expect(result.transactions[0]).toMatchObject({
      date: '2026-07-12T15:30:00',
      direction: 'inflow',
      amount: 1234.56,
      status: 'completed',
      balanceAfter: 2000.1,
    });
    expect(result.transactions[1]).toMatchObject({
      date: '2026-07-13T09:05:00',
      direction: 'outflow',
      amount: -45.9,
      status: 'pending',
    });
  });

  it('normaliza valores brasileiros sem centavos usando ponto como separador de milhar', () => {
    const worksheet = createWorksheet([
      [
        'Data',
        'Tipo de Transacao',
        'Descricao',
        'ID do Pedido',
        'Direcao do Dinheiro',
        'Valor',
        'Status',
        'Saldo apos a transacao',
      ],
      [
        '12/07/2026 15:30',
        'Renda do Pedido',
        'Venda confirmada',
        'ORD-2',
        'Entrada',
        '1.234',
        'Completed',
        '2.345',
      ],
    ]);

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.transactions[0]).toMatchObject({
      amount: 1234,
      balanceAfter: 2345,
    });
    expect(result.summary.inflow).toBe(1234);
    expect(result.summary.endingBalance).toBe(2345);
  });

  it('rejeita datas brasileiras e ISO invalidas', () => {
    const worksheet = createWorksheet([
      [
        'Data',
        'Tipo de Transacao',
        'Descricao',
        'ID do Pedido',
        'Direcao do Dinheiro',
        'Valor',
        'Status',
        'Saldo apos a transacao',
      ],
      [
        '31/13/2026',
        'Renda do Pedido',
        'Data invalida',
        'ORD-3',
        'Entrada',
        '10',
        'Completed',
        '10',
      ],
      [
        '2026-02-31',
        'Renda do Pedido',
        'Data invalida ISO',
        'ORD-4',
        'Entrada',
        '10',
        'Completed',
        '20',
      ],
    ]);

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    expect(result.transactions.map((transaction) => transaction.date)).toEqual([
      null,
      null,
    ]);
  });

  it('registra linhas invalidas quando nao ha data, valor ou descricao', () => {
    const worksheet = createWorksheet([
      [
        'Data',
        'Tipo de Transacao',
        'Descricao',
        'ID do Pedido',
        'Direcao do Dinheiro',
        'Valor',
        'Status',
        'Saldo apos a transacao',
      ],
      [
        '',
        'Ajuste',
        '',
        '',
        '',
        '',
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    expect(result.summary.totalRows).toBe(1);
    expect(result.summary.invalidRows).toBe(1);
    expect(result.summary.parsedRows).toBe(0);
    expect(result.errors[0]).toContain('Linha 2');
    expect(
      result.problems?.some(
        (problem) =>
          problem.code === 'ROW_REJECTED' &&
          problem.level === 'error',
      ),
    ).toBe(true);
  });

  it('detalha data, valor e cabecalho desconhecido sem quebrar parsing parcial', () => {
    const worksheet = createWorksheet([
      [
        'Data',
        'Descricao',
        'Valor',
        'Coluna Extra',
      ],
      [
        '31/13/2026',
        'Venda parcial',
        'abc',
        'ignorado',
      ],
    ]);

    const result =
      parseShopeeBalanceWorksheet(
        worksheet,
      );

    expect(result.summary.parsedRows).toBe(1);
    expect(result.problemSummary).toMatchObject({
      validRows:
        1,
      rejectedRows:
        0,
      partialImport:
        false,
    });
    expect(
      result.problems?.map(
        (problem) =>
          problem.code,
      ),
    ).toEqual(
      expect.arrayContaining([
        'UNKNOWN_HEADER',
        'INVALID_DATE',
        'INVALID_MONEY',
      ]),
    );
  });
});
