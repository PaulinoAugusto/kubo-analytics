import type {
  ImportReportIdentification,
  ImportReportType,
  MarketplaceId,
} from '../shared/imports';

interface ReportDetectionInput {
  fileName: string;
  sheetName: string;
  headers: string[];
}

interface ReportDefinition {
  marketplace: MarketplaceId;
  reportType: ImportReportType;
  label: string;
  fileNameTokens: string[];
  requiredHeaderGroups: string[][];
}

const REPORT_DEFINITIONS: ReportDefinition[] = [
  {
    marketplace:
      'tiktok_shop',
    reportType:
      'tiktok_shop_orders',
    label:
      'TikTok Shop - Pedidos (experimental)',
    fileNameTokens: [
      'tiktok',
      'tik tok',
      'tiktok shop',
      'tik tok shop',
      'orders',
      'pedidos',
    ],
    requiredHeaderGroups: [
      [
        'order id',
        'id do pedido',
      ],
      [
        'sku',
        'seller sku',
        'sku do vendedor',
      ],
      [
        'product name',
        'nome do produto',
      ],
      [
        'quantity',
        'quantidade',
      ],
      [
        'order status',
        'status do pedido',
        'status',
      ],
      [
        'created time',
        'created at',
        'data do pedido',
      ],
    ],
  },
  {
    marketplace: 'shopee',
    reportType:
      'shopee_balance_transactions',
    label:
      'Shopee — Transações e Saldo',
    fileNameTokens: [
      'balance transaction report',
      'my balance transaction report',
      'transaction report',
    ],
    requiredHeaderGroups: [
      [
        'data',
      ],
      [
        'tipo de transacao',
      ],
      [
        'descricao',
      ],
      [
        'id do pedido',
      ],
      [
        'direcao do dinheiro',
      ],
      [
        'valor',
      ],
      [
        'status',
      ],
      [
        'balanca apos as transacoes',
        'saldo apos as transacoes',
        'saldo apos a transacao',
      ],
    ],
  },
  {
    marketplace: 'shopee',
    reportType:
      'shopee_orders',
    label:
      'Shopee — Pedidos e Produtos',
    fileNameTokens: [
      'order all',
      'orders',
      'order report',
      'relatorio de pedidos',
      'pedidos',
    ],
    requiredHeaderGroups: [
      [
        'id do pedido',
      ],
      [
        'status do pedido',
      ],
      [
        'data de criacao do pedido',
      ],
      [
        'hora do pagamento do pedido',
      ],
      [
        'n de referencia do sku principal',
        'numero de referencia do sku principal',
      ],
      [
        'nome do produto',
      ],
      [
        'numero de referencia sku',
        'n de referencia sku',
      ],
      [
        'nome da variacao',
      ],
      [
        'quantidade',
      ],
      [
        'subtotal do produto',
      ],
      [
        'taxa de transacao',
      ],
      [
        'taxa de comissao liquida',
      ],
      [
        'taxa de servico liquida',
      ],
      [
        'total global',
      ],
    ],
  },
];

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

function roundConfidence(
  value: number,
): number {
  return (
    Math.round(
      value * 100,
    ) / 100
  );
}

function createUnknownIdentification():
ImportReportIdentification {
  return {
    marketplace:
      'unknown',

    reportType:
      'unknown',

    label:
      'Relatório não identificado',

    confidence:
      0,

    matchedHeaders:
      [],
  };
}

function calculateDefinitionMatch(
  definition:
    ReportDefinition,

  input:
    ReportDetectionInput,
): ImportReportIdentification {
  const normalizedFileName =
    normalizeText(
      input.fileName,
    );

  const normalizedSheetName =
    normalizeText(
      input.sheetName,
    );

  const normalizedHeaders =
    input.headers.map(
      normalizeText,
    );

  const headerSet =
    new Set(
      normalizedHeaders,
    );

  const matchedHeaders:
  string[] = [];

  definition.requiredHeaderGroups.forEach(
    (headerGroup) => {
      const matchedHeader =
        headerGroup.find(
          (header) =>
            headerSet.has(
              normalizeText(
                header,
              ),
            ),
        );

      if (matchedHeader) {
        matchedHeaders.push(
          matchedHeader,
        );
      }
    },
  );

  const headerScore =
    matchedHeaders.length /
    definition
      .requiredHeaderGroups
      .length;

  const fileNameMatch =
    definition.fileNameTokens.some(
      (token) =>
        normalizedFileName.includes(
          normalizeText(
            token,
          ),
        ),
    );

  const sheetNameMatch =
    definition.fileNameTokens.some(
      (token) =>
        normalizedSheetName.includes(
          normalizeText(
            token,
          ),
        ),
    );

  const contextScore =
    fileNameMatch ||
    sheetNameMatch
      ? 1
      : 0;

  const confidence =
    headerScore * 0.85 +
    contextScore * 0.15;

  return {
    marketplace:
      definition.marketplace,

    reportType:
      definition.reportType,

    label:
      definition.label,

    confidence:
      roundConfidence(
        confidence,
      ),

    matchedHeaders,
  };
}

export function detectImportReport(
  input:
    ReportDetectionInput,
): ImportReportIdentification {
  if (
    input.headers.length ===
    0
  ) {
    return createUnknownIdentification();
  }

  const matches =
    REPORT_DEFINITIONS.map(
      (definition) =>
        calculateDefinitionMatch(
          definition,
          input,
        ),
    );

  const bestMatch =
    matches.reduce(
      (
        currentBest,
        currentMatch,
      ) =>
        currentMatch.confidence >
        currentBest.confidence
          ? currentMatch
          : currentBest,
      createUnknownIdentification(),
    );

  const minimumConfidence =
    0.65;

  if (
    bestMatch.confidence <
    minimumConfidence
  ) {
    return createUnknownIdentification();
  }

  return bestMatch;
}
