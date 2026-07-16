import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  detectImportReport,
} from './reportDetection';

describe('detectImportReport', () => {
  const shopeeOrderHeaders = [
    'ID do Pedido',
    'Status do Pedido',
    'Data de Criacao do Pedido',
    'Hora do Pagamento do Pedido',
    'N de Referencia do SKU Principal',
    'Nome do Produto',
    'Numero de Referencia SKU',
    'Nome da Variacao',
    'Quantidade',
    'Subtotal do Produto',
    'Taxa de Transacao',
    'Taxa de Comissao Liquida',
    'Taxa de Servico Liquida',
    'Total Global',
  ];

  it('identifica relatorio de transacoes e saldo da Shopee por cabecalhos e nome do arquivo', () => {
    const result = detectImportReport({
      fileName:
        'my balance transaction report.xlsx',
      sheetName:
        'Balance Transaction Report',
      headers: [
        'Data',
        'Tipo de Transacao',
        'Descricao',
        'ID do Pedido',
        'Direcao do Dinheiro',
        'Valor',
        'Status',
        'Saldo apos a transacao',
      ],
    });

    expect(result.marketplace).toBe('shopee');
    expect(result.reportType).toBe('shopee_balance_transactions');
    expect(result.confidence).toBe(1);
  });

  it('identifica relatorio de pedidos da Shopee com nomes de cabecalho em portugues', () => {
    const result = detectImportReport({
      fileName:
        'relatorio de pedidos.xlsx',
      sheetName:
        'Pedidos',
      headers: shopeeOrderHeaders,
    });

    expect(result.marketplace).toBe('shopee');
    expect(result.reportType).toBe('shopee_orders');
    expect(result.confidence).toBe(1);
    expect(result.label).toBe('Shopee — Pedidos e Produtos');
  });

  it('identifica pedidos da Shopee mesmo quando o nome do arquivo nao indica marketplace', () => {
    const result = detectImportReport({
      fileName:
        'maio-2026.xlsx',
      sheetName:
        'Planilha1',
      headers:
        shopeeOrderHeaders,
    });

    expect(result.marketplace).toBe('shopee');
    expect(result.reportType).toBe('shopee_orders');
    expect(result.confidence).toBe(0.85);
  });

  it('identifica pedidos com acentos, simbolo ordinal, colunas extras, duplicadas e em ordem diferente', () => {
    const result = detectImportReport({
      fileName:
        'Order.all.20260501_20260531.xlsx',
      sheetName:
        'orders',
      headers: [
        'Cidade',
        'Total global',
        'Desconto do vendedor',
        'Taxa de serviço líquida',
        'Taxa de comissão líquida',
        'Taxa de transação',
        'Subtotal do produto',
        'Quantidade',
        'Nome da variação',
        'Número de referência SKU',
        'Nome do Produto',
        'Nº de referência do SKU principal',
        'Hora do pagamento do pedido',
        'Data de criação do pedido',
        'Status do pedido',
        'ID do pedido',
        'Cidade 2',
      ],
    });

    expect(result.marketplace).toBe('shopee');
    expect(result.reportType).toBe('shopee_orders');
    expect(result.confidence).toBe(1);
  });

  it('preserva reconhecimento de saldo quando nome e cabecalhos de pedidos tambem aparecem parcialmente', () => {
    const result = detectImportReport({
      fileName:
        'my_balance_transaction_report.shopee.xlsx',
      sheetName:
        'Transaction Report',
      headers: [
        'Data',
        'Tipo de transação',
        'Descrição',
        'ID do pedido',
        'Direção do dinheiro',
        'Valor',
        'Status',
        'Balança após as transações',
        'Nome do Produto',
        'Quantidade',
      ],
    });

    expect(result.marketplace).toBe('shopee');
    expect(result.reportType).toBe('shopee_balance_transactions');
  });

  it('retorna unknown para planilha vazia', () => {
    const result = detectImportReport({
      fileName:
        'Order.all.xlsx',
      sheetName:
        'orders',
      headers: [],
    });

    expect(result.marketplace).toBe('unknown');
    expect(result.reportType).toBe('unknown');
    expect(result.label).toBe('Relatório não identificado');
  });

  it('retorna unknown quando a confianca minima nao e atingida', () => {
    const result = detectImportReport({
      fileName:
        'arquivo-generico.xlsx',
      sheetName:
        'Planilha1',
      headers: [
        'Produto',
        'Preco',
      ],
    });

    expect(result.marketplace).toBe('unknown');
    expect(result.reportType).toBe('unknown');
    expect(result.confidence).toBe(0);
  });

  it('identifica relatorio experimental de pedidos TikTok Shop por aliases', () => {
    const result = detectImportReport({
      fileName:
        'tiktok-shop-orders.xlsx',
      sheetName:
        'Orders',
      headers: [
        'Order ID',
        'Seller SKU',
        'Product Name',
        'Quantity',
        'Order Status',
        'Created Time',
      ],
    });

    expect(result.marketplace).toBe('tiktok_shop');
    expect(result.reportType).toBe('tiktok_shop_orders');
    expect(result.confidence).toBeGreaterThanOrEqual(0.9);
  });
});
