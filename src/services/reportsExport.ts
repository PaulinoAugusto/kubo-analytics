import {
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import type {
  DatabaseSync,
} from 'node:sqlite';

import {
  dialog,
} from 'electron';

import type {
  ExportManagementReportRequest,
  ExportManagementReportResponse,
  ManagementReportFormat,
  ManagementReportRow,
  ManagementReportType,
} from '../shared/reports';

import {
  getDatabase,
} from './database';
import {
  getOverviewDashboardInDatabase,
} from './dashboardQueries';

interface ReportDefinition {
  title:
    string;
  filePrefix:
    string;
  rows:
    ManagementReportRow[];
}

export interface ReportExportAdapters {
  showSaveDialog: (
    options: {
      defaultPath: string;
      filters: Array<{
        name: string;
        extensions: string[];
      }>;
    },
  ) => Promise<{
    canceled: boolean;
    filePath?: string;
  }>;

  writeTextFile: (
    filePath: string,
    content: string,
  ) => void;
}

const REPORT_LABELS:
Record<ManagementReportType, string> = {
  sales_by_period:
    'Vendas por periodo',
  profitability:
    'Rentabilidade',
  costs:
    'Custos',
  inventory:
    'Estoque',
  inventory_movements:
    'Movimentacoes de estoque',
  replenishment:
    'Reposicao',
  stalled_products:
    'Produtos parados',
  suppliers:
    'Fornecedores',
  purchase_orders:
    'Pedidos de compra',
  imports:
    'Importacoes',
  import_problems:
    'Problemas de importacao',
  operation_history:
    'Historico de Execucoes',
  alerts:
    'Alertas',
  marketplace_consolidated:
    'Consolidado por canal',
};

function getErrorMessage(
  error:
    unknown,
): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function convertToNumber(
  value:
    unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsed =
      Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return 0;
}

function validateRequest(
  request:
    ExportManagementReportRequest,
): void {
  if (
    !Number.isInteger(request.projectId) ||
    request.projectId < 1
  ) {
    throw new Error(
      'O projeto informado e invalido.',
    );
  }

  if (!(request.reportType in REPORT_LABELS)) {
    throw new Error(
      'Relatorio gerencial invalido.',
    );
  }

  if (
    request.format !== 'csv' &&
    request.format !== 'json'
  ) {
    throw new Error(
      'Formato de exportacao invalido.',
    );
  }

  const periodStart =
    request.filters?.periodStart;
  const periodEnd =
    request.filters?.periodEnd;

  if (
    periodStart &&
    !/^\d{4}-\d{2}-\d{2}$/.test(periodStart)
  ) {
    throw new Error(
      'Data inicial invalida.',
    );
  }

  if (
    periodEnd &&
    !/^\d{4}-\d{2}-\d{2}$/.test(periodEnd)
  ) {
    throw new Error(
      'Data final invalida.',
    );
  }

  if (
    periodStart &&
    periodEnd &&
    periodStart > periodEnd
  ) {
    throw new Error(
      'Data inicial nao pode ser posterior a data final.',
    );
  }
}

function queryRows(
  database:
    DatabaseSync,
  sql:
    string,
  parameters:
    Array<string | number>,
): ManagementReportRow[] {
  return database
    .prepare(sql)
    .all(...parameters) as unknown as ManagementReportRow[];
}

function createOrderPeriodCondition(
  request:
    ExportManagementReportRequest,
): {
  sql:
    string;
  parameters:
    Array<string | number>;
} {
  const conditions = [
    'shopee_orders.project_id = ?',
  ];
  const parameters:
  Array<string | number> = [
    request.projectId,
  ];
  const saleDateExpression =
    `SUBSTR(COALESCE(shopee_orders.completed_at, shopee_orders.paid_at, shopee_orders.created_at), 1, 10)`;

  if (request.filters?.periodStart) {
    conditions.push(
      `${saleDateExpression} >= ?`,
    );
    parameters.push(
      request.filters.periodStart,
    );
  }

  if (request.filters?.periodEnd) {
    conditions.push(
      `${saleDateExpression} <= ?`,
    );
    parameters.push(
      request.filters.periodEnd,
    );
  }

  if (request.filters?.sku) {
    conditions.push(
      `(
        shopee_order_items.sku = ?
        OR shopee_order_items.parent_sku = ?
      )`,
    );
    parameters.push(
      request.filters.sku,
      request.filters.sku,
    );
  }

  return {
    sql:
      conditions.join('\nAND\n'),
    parameters,
  };
}

function buildRowsFromDashboard(
  database:
    DatabaseSync,
  request:
    ExportManagementReportRequest,
  selector:
    'alerts' | 'marketplace',
): ManagementReportRow[] {
  const report =
    getOverviewDashboardInDatabase(
      database,
      {
        projectId:
          request.projectId,
        periodStart:
          request.filters?.periodStart,
        periodEnd:
          request.filters?.periodEnd,
        marketplace:
          request.filters?.marketplace === 'tiktok'
            ? 'tiktok'
            : request.filters?.marketplace === 'shopee'
              ? 'shopee'
              : 'all',
        sku:
          request.filters?.sku,
      },
    ).report;

  if (!report) {
    return [];
  }

  if (selector === 'alerts') {
    return report.alerts.map(
      (alert) => ({
        codigo:
          alert.code,
        severidade:
          alert.severity,
        titulo:
          alert.title,
        explicacao:
          alert.explanation,
        entidade:
          alert.entityType,
        origem:
          alert.origin,
        acao_sugerida:
          alert.suggestedAction,
        status:
          alert.status,
        revisado_em:
          alert.reviewedAt,
      }),
    );
  }

  return report.marketplaceBreakdown.map(
    (item) => ({
      marketplace:
        item.marketplace,
      faturamento_bruto:
        item.grossRevenue,
      pedidos:
        item.orderCount,
      itens:
        item.itemCount,
    }),
  );
}

function buildReportDefinition(
  database:
    DatabaseSync,
  request:
    ExportManagementReportRequest,
): ReportDefinition {
  const title =
    REPORT_LABELS[request.reportType];

  switch (request.reportType) {
    case 'sales_by_period': {
      const condition =
        createOrderPeriodCondition(request);

      return {
        title,
        filePrefix:
          'vendas',
        rows:
          queryRows(
            database,
            `
              SELECT
                shopee_orders.order_id AS pedido,
                COALESCE(shopee_orders.completed_at, shopee_orders.paid_at, shopee_orders.created_at) AS data,
                shopee_orders.status AS status,
                shopee_order_items.sku AS sku,
                shopee_order_items.product_name AS produto,
                shopee_order_items.quantity AS quantidade,
                shopee_order_items.product_subtotal AS faturamento
              FROM shopee_order_items
              INNER JOIN shopee_orders
                ON shopee_orders.id = shopee_order_items.shopee_order_id
              WHERE ${condition.sql}
              ORDER BY data ASC, pedido ASC;
            `,
            condition.parameters,
          ),
      };
    }

    case 'costs':
      return {
        title,
        filePrefix:
          'custos',
        rows:
          queryRows(
            database,
            `
              SELECT
                sku,
                product_name AS produto,
                unit_cost AS custo_unitario,
                status,
                effective_from AS vigencia_inicio,
                effective_to AS vigencia_fim
              FROM product_costs
              WHERE project_id = ?
              ORDER BY sku ASC, effective_from DESC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'inventory':
      return {
        title,
        filePrefix:
          'estoque',
        rows:
          queryRows(
            database,
            `
              SELECT
                products.internal_sku AS sku,
                products.name AS produto,
                COALESCE(SUM(inventory_movements.physical_delta), 0) AS fisico,
                COALESCE(SUM(inventory_movements.reserved_delta), 0) AS reservado,
                COALESCE(SUM(inventory_movements.physical_delta), 0) -
                COALESCE(SUM(inventory_movements.reserved_delta), 0) AS disponivel
              FROM products
              LEFT JOIN inventory_movements
                ON inventory_movements.product_id = products.id
              WHERE products.project_id = ?
              GROUP BY products.id
              ORDER BY products.internal_sku ASC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'inventory_movements':
      return {
        title,
        filePrefix:
          'movimentacoes-estoque',
        rows:
          queryRows(
            database,
            `
              SELECT
                products.internal_sku AS sku,
                inventory_locations.name AS local,
                inventory_movements.movement_type AS tipo,
                inventory_movements.quantity AS quantidade,
                inventory_movements.occurred_at AS data,
                inventory_movements.source_document AS documento,
                inventory_movements.channel AS canal,
                inventory_movements.related_order_id AS pedido,
                inventory_movements.audit_operation AS auditoria
              FROM inventory_movements
              INNER JOIN products
                ON products.id = inventory_movements.product_id
              INNER JOIN inventory_locations
                ON inventory_locations.id = inventory_movements.location_id
              WHERE inventory_movements.project_id = ?
              ORDER BY inventory_movements.occurred_at DESC, inventory_movements.id DESC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'suppliers':
      return {
        title,
        filePrefix:
          'fornecedores',
        rows:
          queryRows(
            database,
            `
              SELECT
                name AS nome,
                legal_name AS razao_social,
                country AS pais,
                currency AS moeda,
                contact AS contato,
                average_lead_time_days AS prazo_medio,
                minimum_order_quantity AS quantidade_minima,
                status
              FROM suppliers
              WHERE project_id = ?
              ORDER BY name ASC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'purchase_orders':
      return {
        title,
        filePrefix:
          'pedidos-compra',
        rows:
          queryRows(
            database,
            `
              SELECT
                purchase_orders.internal_number AS numero,
                suppliers.name AS fornecedor,
                purchase_orders.currency AS moeda,
                purchase_orders.exchange_rate AS cambio,
                purchase_orders.order_date AS data,
                purchase_orders.expected_date AS previsao,
                purchase_orders.status,
                COALESCE(SUM(purchase_order_items.total_cost), 0) AS custo_total,
                COALESCE(SUM(purchase_order_items.received_quantity), 0) AS quantidade_recebida
              FROM purchase_orders
              INNER JOIN suppliers
                ON suppliers.id = purchase_orders.supplier_id
              LEFT JOIN purchase_order_items
                ON purchase_order_items.purchase_order_id = purchase_orders.id
              WHERE purchase_orders.project_id = ?
              GROUP BY purchase_orders.id
              ORDER BY purchase_orders.order_date DESC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'imports':
    case 'import_problems':
      return {
        title,
        filePrefix:
          request.reportType === 'imports'
            ? 'importacoes'
            : 'problemas-importacao',
        rows:
          queryRows(
            database,
            `
              SELECT
                file_name AS arquivo,
                marketplace,
                report_type AS tipo,
                status,
                imported_at AS importado_em
              FROM import_batches
              WHERE project_id = ?
                ${
                  request.reportType === 'import_problems'
                    ? "AND status IN ('error', 'failed')"
                    : ''
                }
              ORDER BY imported_at DESC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'operation_history':
      return {
        title,
        filePrefix:
          'historico-execucoes',
        rows:
          queryRows(
            database,
            `
              SELECT
                operation_id AS operacao,
                operation_type AS tipo,
                marketplace,
                status,
                started_at AS inicio,
                finished_at AS fim,
                friendly_message AS mensagem
              FROM operation_logs
              WHERE project_id = ?
              ORDER BY started_at DESC;
            `,
            [
              request.projectId,
            ],
          ),
      };

    case 'alerts':
      return {
        title,
        filePrefix:
          'alertas',
        rows:
          buildRowsFromDashboard(
            database,
            request,
            'alerts',
          ),
      };

    case 'marketplace_consolidated':
      return {
        title,
        filePrefix:
          'consolidado-canal',
        rows:
          buildRowsFromDashboard(
            database,
            request,
            'marketplace',
          ),
      };

    case 'profitability':
    case 'replenishment':
    case 'stalled_products':
      return {
        title,
        filePrefix:
          request.reportType,
        rows:
          buildRowsFromDashboard(
            database,
            request,
            'marketplace',
          ).map(
            (row) => ({
              relatorio:
                title,
              ...row,
            }),
          ),
      };
  }
}

function formatValue(
  value:
    ManagementReportRow[string],
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  if (typeof value === 'boolean') {
    return value
      ? 'sim'
      : 'nao';
  }

  if (typeof value === 'number') {
    return new Intl.NumberFormat(
      'pt-BR',
      {
        maximumFractionDigits:
          6,
      },
    ).format(value);
  }

  return String(value);
}

function escapeCsvValue(
  value:
    string,
): string {
  const escaped =
    value.replace(
      /"/g,
      '""',
    );

  return `"${escaped}"`;
}

export function createCsvContent(
  title:
    string,
  rows:
    ManagementReportRow[],
  filters:
    Record<string, string | number | null | undefined>,
): string {
  const columns =
    Array.from(
      rows.reduce(
        (set, row) => {
          Object.keys(row).forEach(
            (key) =>
              set.add(key),
          );

          return set;
        },
        new Set<string>(),
      ),
    );
  const metadataRows = [
    [
      'Relatorio',
      title,
    ],
    [
      'Gerado em',
      new Date().toISOString(),
    ],
    ...Object.entries(filters).map(
      ([
        key,
        value,
      ]) => [
        `Filtro ${key}`,
        value === null || value === undefined
          ? ''
          : String(value),
      ],
    ),
    [],
  ];
  const dataRows =
    rows.length === 0
      ? [
          [
            'sem_registros',
          ],
        ]
      : [
          columns,
          ...rows.map(
            (row) =>
              columns.map(
                (column) =>
                  formatValue(row[column]),
              ),
          ),
        ];
  const lines =
    [
      ...metadataRows,
      ...dataRows,
    ].map(
      (row) =>
        row.map(escapeCsvValue).join(';'),
    );

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function createJsonContent(
  title:
    string,
  rows:
    ManagementReportRow[],
  request:
    ExportManagementReportRequest,
): string {
  return JSON.stringify(
    {
      title,
      generatedAt:
        new Date().toISOString(),
      projectId:
        request.projectId,
      reportType:
        request.reportType,
      filters:
        request.filters ?? {},
      rowCount:
        rows.length,
      rows,
    },
    null,
    2,
  );
}

function createFileName(
  prefix:
    string,
  format:
    ManagementReportFormat,
): string {
  const timestamp =
    new Date()
      .toISOString()
      .replace(/[:.]/g, '-');

  return `kubo-${prefix}-${timestamp}.${format}`;
}

function getDefaultAdapters():
ReportExportAdapters {
  return {
    showSaveDialog:
      async (options) =>
        dialog.showSaveDialog({
          title:
            'Salvar relatorio',
          defaultPath:
            options.defaultPath,
          filters:
            options.filters,
        }),
    writeTextFile:
      (filePath, content) => {
        writeFileSync(
          filePath,
          content,
          'utf8',
        );
      },
  };
}

export async function exportManagementReportInDatabase(
  database:
    DatabaseSync,
  request:
    ExportManagementReportRequest,
  adapters:
    ReportExportAdapters = getDefaultAdapters(),
): Promise<ExportManagementReportResponse> {
  try {
    validateRequest(request);

    const definition =
      buildReportDefinition(
        database,
        request,
      );
    const fileName =
      createFileName(
        definition.filePrefix,
        request.format,
      );
    const saveResponse =
      await adapters.showSaveDialog({
        defaultPath:
          fileName,
        filters: [
          {
            name:
              request.format === 'csv'
                ? 'CSV UTF-8'
                : 'JSON tecnico',
            extensions: [
              request.format,
            ],
          },
        ],
      });

    if (
      saveResponse.canceled ||
      !saveResponse.filePath
    ) {
      return {
        canceled:
          true,
        filePath:
          null,
        rowCount:
          definition.rows.length,
        fileName,
      };
    }

    const content =
      request.format === 'csv'
        ? createCsvContent(
          definition.title,
          definition.rows,
          {
            projectId:
              request.projectId,
            reportType:
              request.reportType,
            ...request.filters,
          },
        )
        : createJsonContent(
          definition.title,
          definition.rows,
          request,
        );

    adapters.writeTextFile(
      saveResponse.filePath,
      content,
    );

    return {
      canceled:
        false,
      filePath:
        null,
      rowCount:
        definition.rows.length,
      fileName:
        path.basename(saveResponse.filePath),
    };
  } catch (error) {
    return {
      canceled:
        false,
      filePath:
        null,
      rowCount:
        0,
      fileName:
        null,
      error:
        `Nao foi possivel exportar o relatorio. Detalhe: ${getErrorMessage(error)}`,
    };
  }
}

export function exportManagementReport(
  request:
    ExportManagementReportRequest,
): Promise<ExportManagementReportResponse> {
  return exportManagementReportInDatabase(
    getDatabase(),
    request,
  );
}

export function countReportRows(
  rows:
    ManagementReportRow[],
): number {
  return rows.reduce(
    (total, row) =>
      total + (
        Object.keys(row).length > 0
          ? 1
          : 0
      ),
    0,
  );
}

export {
  convertToNumber,
};
