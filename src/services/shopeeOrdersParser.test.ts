import * as XLSX from 'xlsx';

import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  parseShopeeOrdersWorksheet,
} from './shopeeOrdersParser';

function createWorksheet(
  rows: unknown[][],
): XLSX.WorkSheet {
  return XLSX.utils.aoa_to_sheet(rows);
}

describe('parseShopeeOrdersWorksheet', () => {
  const requiredHeaders = [
    'ID do pedido',
    'Status do pedido',
    'Status da Devolução / Reembolso',
    'Data de criação do pedido',
    'Hora do pagamento do pedido',
    'Nº de referência do SKU principal',
    'Nome do Produto',
    'Número de referência SKU',
    'Nome da variação',
    'Preço original',
    'Preço acordado',
    'Quantidade',
    'Returned quantity',
    'Subtotal do produto',
    'Desconto do vendedor',
    'Desconto do vendedor',
    'Valor Total',
    'Taxa de transação',
    'Taxa de comissão bruta',
    'Taxa de comissão líquida',
    'Taxa de serviço bruta',
    'Taxa de serviço líquida',
    'Total global',
    'Valor estimado do frete',
    'Hora completa do pedido',
  ];

  it('normaliza pedidos, status, datas, valores e totais financeiros por pedido', () => {
    const worksheet = createWorksheet([
      [
        'ID do Pedido',
        'Status do Pedido',
        'Status da Devolucao Reembolso',
        'Data de Criacao do Pedido',
        'Hora do Pagamento do Pedido',
        'N de Referencia do SKU Principal',
        'Nome do Produto',
        'Numero de Referencia SKU',
        'Nome da Variacao',
        'Quantidade',
        'Quantidade Devolvida',
        'Subtotal do Produto',
        'Taxa de Transacao',
        'Taxa de Comissao Liquida',
        'Taxa de Servico Liquida',
        'Total Global',
      ],
      [
        'ORD-1',
        'Completed',
        'Nao',
        '12/07/2026 10:00',
        '2026-07-12 10:30',
        'PARENT-1',
        'Produto A',
        'SKU-1',
        'Azul',
        '2',
        '0',
        'R$ 100,50',
        '1.25',
        '2,50',
        '3,75',
        '150,00',
      ],
      [
        'ORD-1',
        'Completed',
        'Nao',
        '12/07/2026 10:00',
        '2026-07-12 10:30',
        'PARENT-1',
        'Produto B',
        'SKU-2',
        'Verde',
        '1',
        '0',
        'R$ 50,25',
        '999',
        '999',
        '999',
        '150,00',
      ],
      [
        'ORD-2',
        'Cancelled',
        'Nao',
        '13/07/2026',
        '',
        'PARENT-2',
        'Produto C',
        'SKU-3',
        '',
        '5',
        '0',
        '200',
        '4',
        '5',
        '6',
        '200',
      ],
      [
        'ORD-3',
        'Completed',
        'Solicitado',
        '14/07/2026',
        '',
        'PARENT-3',
        'Produto D',
        'SKU-4',
        '',
        '1',
        '1',
        '25',
        '0.5',
        '0.75',
        '1.25',
        '25',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.orderLines.map((line) => line.status)).toEqual([
      'completed',
      'completed',
      'cancelled',
      'return_refund',
    ]);
    expect(result.orderLines[0]).toMatchObject({
      createdAt: '2026-07-12T10:00:00',
      paidAt: '2026-07-12T10:30:00',
      productSubtotal: 100.5,
      transactionFee: 1.25,
      netCommissionFee: 2.5,
      netServiceFee: 3.75,
    });
    expect(result.summary).toMatchObject({
      totalRows: 4,
      parsedRows: 4,
      invalidRows: 0,
      uniqueOrders: 3,
      uniqueSkus: 4,
      quantitySold: 4,
      quantityReturned: 1,
      productSubtotal: 175.75,
      transactionFees: 1.75,
      netCommissionFees: 3.25,
      netServiceFees: 5,
    });
  });

  it('aceita cabecalhos reais com acentos, simbolo ordinal, duplicados e colunas extras', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-10',
        'Concluído',
        'Não',
        '01/05/2026 08:15',
        '2026-05-01 08:20',
        'PARENT-10',
        'Produto Realista',
        'SKU-10',
        'Unico',
        'R$ 120,00',
        'R$ 100,00',
        2,
        1,
        'R$ 200,00',
        'R$ 5,00',
        'R$ 5,00',
        'R$ 200,00',
        'R$ 4,00',
        'R$ 12,00',
        'R$ 10,00',
        'R$ 8,00',
        'R$ 6,00',
        'R$ 200,00',
        'R$ 15,00',
        '02/05/2026 09:00',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.orderLines[0]).toMatchObject({
      orderId: 'ORD-10',
      status: 'completed',
      parentSku: 'PARENT-10',
      sku: 'SKU-10',
      originalPrice: 120,
      agreedPrice: 100,
      returnedQuantity: 1,
      completedAt: '2026-05-02T09:00:00',
    });
    expect(result.summary).toMatchObject({
      parsedRows: 1,
      uniqueOrders: 1,
      uniqueSkus: 1,
      quantitySold: 2,
      quantityReturned: 1,
      productSubtotal: 200,
      transactionFees: 4,
      netCommissionFees: 10,
      netServiceFees: 6,
    });
  });

  it('usa SKU da variacao com prioridade e SKU principal como fallback', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-20',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-20',
        'Produto com Variação',
        'SKU-VAR-20',
        'Azul',
        '',
        '',
        1,
        0,
        10,
        '',
        '',
        10,
        1,
        '',
        2,
        '',
        3,
        10,
        '',
        '',
      ],
      [
        'ORD-21',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-21',
        'Produto sem Variação',
        '',
        '',
        '',
        '',
        1,
        0,
        20,
        '',
        '',
        20,
        1,
        '',
        2,
        '',
        3,
        20,
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.orderLines.map((line) => line.sku)).toEqual([
      'SKU-VAR-20',
      null,
    ]);
    expect(result.orderLines.map((line) => line.parentSku)).toEqual([
      'PARENT-20',
      'PARENT-21',
    ]);
    expect(result.summary.uniqueSkus).toBe(2);
  });

  it('ignora linhas vazias, rejeita linhas parciais e preserva numero da linha de origem', () => {
    const worksheet = createWorksheet([
      ['titulo'],
      requiredHeaders,
      [
        'ORD-30',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-30',
        'Produto Valido',
        'SKU-30',
        '',
        '',
        '',
        1,
        0,
        10,
        '',
        '',
        10,
        1,
        '',
        2,
        '',
        3,
        10,
        '',
        '',
      ],
      [],
      [
        'ORD-31',
        'Completed',
        'None',
        '2026-05-01',
        '',
        '',
        'Produto Sem SKU',
        '',
        '',
        '',
        '',
        1,
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.orderLines).toHaveLength(1);
    expect(result.orderLines[0].sourceRowNumber).toBe(3);
    expect(result.summary.totalRows).toBe(2);
    expect(result.summary.invalidRows).toBe(1);
    expect(result.errors[0]).toContain('Linha 5');
  });

  it('normaliza numeros brasileiros, internacionais, com moeda, espacos, negativos e celulas numericas', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-40',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-40',
        'Produto Numerico',
        'SKU-40',
        '',
        'R$ 1.234,56',
        '1,234.56',
        2,
        0,
        'R$ 1 234,56',
        '',
        '',
        '1,234.56',
        '(R$ 12,34)',
        '',
        '-1.23',
        '',
        2.5,
        1234.56,
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.orderLines[0]).toMatchObject({
      originalPrice: 1234.56,
      agreedPrice: 1234.56,
      productSubtotal: 1234.56,
      transactionFee: -12.34,
      netCommissionFee: -1.23,
      netServiceFee: 2.5,
    });
  });

  it('normaliza numero brasileiro sem centavos usando ponto como separador de milhar', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-41',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-41',
        'Produto Milhar',
        'SKU-41',
        '',
        '1.234',
        '1.234',
        1,
        0,
        '1.234',
        '',
        '',
        '1.234',
        '1.234',
        '',
        '1.234',
        '',
        '1.234',
        '1.234',
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.errors).toEqual([]);
    expect(result.orderLines[0]).toMatchObject({
      originalPrice: 1234,
      agreedPrice: 1234,
      productSubtotal: 1234,
      transactionFee: 1234,
      netCommissionFee: 1234,
      netServiceFee: 1234,
    });
  });

  it('normaliza datas Excel, brasileiras e ISO e rejeita datas invalidas', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-50',
        'Completed',
        'None',
        45047,
        '2026-05-01T10:30:00',
        'PARENT-50',
        'Produto Data',
        'SKU-50',
        '',
        '',
        '',
        1,
        0,
        10,
        '',
        '',
        10,
        1,
        '',
        2,
        '',
        3,
        10,
        '',
        '31/13/2026',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.orderLines[0].createdAt).toBe('2023-05-01T00:00:00');
    expect(result.orderLines[0].paidAt).toBe('2026-05-01T10:30:00');
    expect(result.orderLines[0].completedAt).toBeNull();
  });

  it('nao duplica taxas repetidas por linha e usa o primeiro valor financeiro disponivel por pedido', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-60',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-60',
        'Produto A',
        'SKU-60-A',
        '',
        '',
        '',
        1,
        0,
        30,
        '',
        '',
        60,
        '',
        '',
        '',
        '',
        '',
        60,
        '',
        '',
      ],
      [
        'ORD-60',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-60',
        'Produto B',
        'SKU-60-B',
        '',
        '',
        '',
        1,
        0,
        30,
        '',
        '',
        60,
        1.11,
        '',
        2.22,
        '',
        3.33,
        60,
        '',
        '',
      ],
      [
        'ORD-60',
        'Completed',
        'None',
        '2026-05-01',
        '',
        'PARENT-60',
        'Produto C',
        'SKU-60-C',
        '',
        '',
        '',
        1,
        0,
        30,
        '',
        '',
        60,
        9.99,
        '',
        9.99,
        '',
        9.99,
        60,
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.summary.transactionFees).toBe(1.11);
    expect(result.summary.netCommissionFees).toBe(2.22);
    expect(result.summary.netServiceFees).toBe(3.33);
  });

  it('diferencia pedidos cancelados, devolucao e reembolso sem faturar cancelados', () => {
    const worksheet = createWorksheet([
      requiredHeaders,
      [
        'ORD-70',
        'Cancelado',
        'Não',
        '2026-05-01',
        '',
        'PARENT-70',
        'Produto Cancelado',
        'SKU-70',
        '',
        '',
        '',
        10,
        0,
        100,
        '',
        '',
        100,
        10,
        '',
        20,
        '',
        30,
        100,
        '',
        '',
      ],
      [
        'ORD-71',
        'Concluído',
        'Reembolso solicitado',
        '2026-05-01',
        '',
        'PARENT-71',
        'Produto Reembolso',
        'SKU-71',
        '',
        '',
        '',
        2,
        1,
        50,
        '',
        '',
        50,
        1,
        '',
        2,
        '',
        3,
        50,
        '',
        '',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.orderLines.map((line) => line.status)).toEqual([
      'cancelled',
      'return_refund',
    ]);
    expect(result.summary).toMatchObject({
      quantitySold: 2,
      quantityReturned: 1,
      productSubtotal: 50,
      transactionFees: 1,
      netCommissionFees: 2,
      netServiceFees: 3,
    });
  });

  it('retorna erro quando cabecalhos obrigatorios nao existem', () => {
    const worksheet = createWorksheet([
      [
        'ID do Pedido',
        'Status do Pedido',
        'Nome do Produto',
      ],
      [
        'ORD-1',
        'Completed',
        'Produto A',
      ],
    ]);

    const result =
      parseShopeeOrdersWorksheet(
        worksheet,
      );

    expect(result.orderLines).toEqual([]);
    expect(result.summary.parsedRows).toBe(0);
    expect(result.errors[0]).toContain(
      'Cabeçalhos obrigatórios não encontrados',
    );
  });
});

describe('parseShopeeOrdersWorksheet import problems', () => {
  const headers = [
    'ID do pedido',
    'Status do pedido',
    'Status da Devolucao Reembolso',
    'Data de criacao do pedido',
    'Hora do pagamento do pedido',
    'N de referencia do SKU principal',
    'Nome do Produto',
    'Numero de referencia SKU',
    'Nome da variacao',
    'Preco original',
    'Preco acordado',
    'Quantidade',
    'Returned quantity',
    'Subtotal do produto',
    'Desconto do vendedor',
    'Desconto do vendedor',
    'Valor Total',
    'Taxa de transacao',
    'Taxa de comissao bruta',
    'Taxa de comissao liquida',
    'Taxa de servico bruta',
    'Taxa de servico liquida',
    'Total global',
    'Valor estimado do frete',
    'Hora completa do pedido',
  ];

  it('detalha coluna obrigatoria ausente', () => {
    const result =
      parseShopeeOrdersWorksheet(
        createWorksheet([
          [
            'ID do Pedido',
            'Status do Pedido',
            'Nome do Produto',
          ],
          [
            'ORD-1',
            'Completed',
            'Produto A',
          ],
        ]),
      );

    expect(
      result.problems?.some(
        (problem) =>
          problem.code ===
          'REQUIRED_COLUMN_MISSING',
      ),
    ).toBe(true);
  });

  it('detalha linha parcial, data invalida, valor invalido, linha vazia e cabecalho desconhecido', () => {
    const result =
      parseShopeeOrdersWorksheet(
        createWorksheet([
          [
            ...headers,
            'Cabecalho extra',
          ],
          [
            'ORD-80',
            'Completed',
            'None',
            '31/13/2026',
            '',
            'PARENT-80',
            'Produto Problema',
            'SKU-80',
            '',
            'abc',
            '',
            1,
            0,
            10,
            '',
            '',
            10,
            1,
            '',
            2,
            '',
            3,
            10,
            '',
            '',
            'extra',
          ],
          [],
          [
            '',
            'Completed',
            'None',
            '2026-05-01',
            '',
            '',
            'Produto sem pedido e sku',
            '',
          ],
        ]),
      );

    expect(result.summary.parsedRows).toBe(1);
    expect(result.summary.invalidRows).toBe(1);
    expect(result.problemSummary?.partialImport).toBe(true);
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
        'EMPTY_ROW',
        'ROW_REJECTED',
      ]),
    );
  });
});
