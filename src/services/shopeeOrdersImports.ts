import {
  createHash,
} from 'node:crypto';

import type {
  DatabaseSync,
} from 'node:sqlite';

import type {
  SaveShopeeOrdersImportRequest,
  SaveShopeeOrdersImportResponse,
} from '../shared/databaseImports';

import type {
  ShopeeOrderLine,
} from '../shared/imports';

import {
  getDatabase,
} from './database';

import {
  ensureShopeeOrdersSchema,
} from './shopeeOrdersSchema';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';

interface IdQueryResult {
  id:
    number | bigint;
}

interface CountQueryResult {
  count:
    number | bigint | string;
}

interface OrderFinancialAccumulator {
  line:
    ShopeeOrderLine;

  transactionFee:
    number | null;

  netCommissionFee:
    number | null;

  netServiceFee:
    number | null;
}

function getErrorMessage(
  error:
    unknown,
): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function convertDatabaseId(
  value:
    number | bigint,
): number {
  return typeof value === 'bigint'
    ? Number(value)
    : value;
}

function convertToNumber(
  value:
    unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(
      value,
    )
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return Number(value);
  }

  if (typeof value === 'string') {
    const parsedValue =
      Number(value);

    if (
      Number.isFinite(
        parsedValue,
      )
    ) {
      return parsedValue;
    }
  }

  return 0;
}

function normalizeStableValue(
  value:
    unknown,
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value)
    .normalize('NFD')
    .replace(
      /[\u0300-\u036f]/g,
      '',
    )
    .toLowerCase()
    .replace(
      /\s+/g,
      ' ',
    )
    .trim();
}

function createHashFromParts(
  parts:
    unknown[],
): string {
  const normalizedPayload =
    parts.map(
      normalizeStableValue,
    ).join('|');

  return createHash(
    'sha256',
  )
    .update(
      normalizedPayload,
    )
    .digest('hex');
}

function createReportContentHash(
  orderLines:
    ShopeeOrderLine[],
): string {
  const stableLines =
    orderLines
      .map((line) => [
        line.orderId,
        line.sourceRowNumber,
        line.parentSku,
        line.sku,
        line.productName,
        line.variationName,
        line.quantity,
        line.returnedQuantity,
        line.productSubtotal,
        line.transactionFee,
        line.netCommissionFee,
        line.netServiceFee,
        line.status,
      ].map(
        normalizeStableValue,
      ).join('|'))
      .sort();

  return createHashFromParts(
    stableLines,
  );
}

function createStableOrderKey(
  projectId:
    number,

  orderId:
    string,
): string {
  return createHashFromParts([
    'shopee',
    projectId,
    orderId,
  ]);
}

function createStableItemKey(
  projectId:
    number,

  line:
    ShopeeOrderLine,
): string {
  // A Shopee order line has no single immutable item id in the report.
  // The key combines project, order, SKU identity, product identity and
  // source row, then hashes the normalized values to keep reimports idempotent.
  return createHashFromParts([
    'shopee',
    projectId,
    line.orderId,
    line.sku,
    line.parentSku,
    line.productName,
    line.variationName,
    line.sourceRowNumber,
  ]);
}

function resolveProjectId(
  database:
    DatabaseSync,

  requestedProjectId?:
    number,
): number | null {
  if (
    typeof requestedProjectId ===
      'number' &&
    Number.isInteger(
      requestedProjectId,
    ) &&
    requestedProjectId > 0
  ) {
    const requestedProject =
      database
        .prepare(`
          SELECT
            id
          FROM projects
          WHERE id = ?
          LIMIT 1;
        `)
        .get(
          requestedProjectId,
        ) as
        | IdQueryResult
        | undefined;

    if (!requestedProject) {
      return null;
    }

    return convertDatabaseId(
      requestedProject.id,
    );
  }

  const defaultProject =
    database
      .prepare(`
        SELECT
          id
        FROM projects
        ORDER BY id
        LIMIT 1;
      `)
      .get() as
      | IdQueryResult
      | undefined;

  if (!defaultProject) {
    return null;
  }

  return convertDatabaseId(
    defaultProject.id,
  );
}

function validateSaveRequest(
  request:
    SaveShopeeOrdersImportRequest,
): string | null {
  if (
    !request ||
    typeof request !== 'object'
  ) {
    return 'A solicitação de gravação é inválida.';
  }

  if (
    !request.file ||
    !request.file.name ||
    !request.file.path
  ) {
    return 'As informações do arquivo são inválidas.';
  }

  if (
    !request.sheet ||
    !request.sheet.name
  ) {
    return 'As informações da aba são inválidas.';
  }

  if (
    request.sheet.identification
      .marketplace !== 'shopee' ||
    request.sheet.identification
      .reportType !==
      'shopee_orders'
  ) {
    return 'O relatório informado não é um relatório de pedidos da Shopee.';
  }

  if (
    !request.result ||
    !Array.isArray(
      request.result.orderLines,
    )
  ) {
    return 'O resultado processado é inválido.';
  }

  if (
    request.result.orderLines
      .length === 0
  ) {
    return 'Nenhum pedido válido foi encontrado para gravação.';
  }

  return null;
}

function findDuplicateImport(
  database:
    DatabaseSync,

  projectId:
    number,

  contentHash:
    string,
): number | null {
  const duplicateImport =
    database
      .prepare(`
        SELECT
          id
        FROM import_batches
        WHERE
          project_id = ?
          AND marketplace = 'shopee'
          AND report_type = 'shopee_orders'
          AND source_content_hash = ?
        LIMIT 1;
      `)
      .get(
        projectId,
        contentHash,
      ) as
      | IdQueryResult
      | undefined;

  if (!duplicateImport) {
    return null;
  }

  return convertDatabaseId(
    duplicateImport.id,
  );
}

function groupOrders(
  orderLines:
    ShopeeOrderLine[],
): Map<
  string,
  OrderFinancialAccumulator
> {
  const orders =
    new Map<
      string,
      OrderFinancialAccumulator
    >();

  for (
    const line of orderLines
  ) {
    const existingOrder =
      orders.get(
        line.orderId,
      );

    if (!existingOrder) {
      orders.set(
        line.orderId,
        {
          line,
          transactionFee:
            line.transactionFee,
          netCommissionFee:
            line.netCommissionFee,
          netServiceFee:
            line.netServiceFee,
        },
      );

      continue;
    }

    if (
      existingOrder.transactionFee ===
        null &&
      line.transactionFee !==
        null
    ) {
      existingOrder.transactionFee =
        line.transactionFee;
    }

    if (
      existingOrder.netCommissionFee ===
        null &&
      line.netCommissionFee !==
        null
    ) {
      existingOrder.netCommissionFee =
        line.netCommissionFee;
    }

    if (
      existingOrder.netServiceFee ===
        null &&
      line.netServiceFee !==
        null
    ) {
      existingOrder.netServiceFee =
        line.netServiceFee;
    }
  }

  return orders;
}

function countRows(
  database:
    DatabaseSync,

  tableName:
    'shopee_orders' |
    'shopee_order_items',
): number {
  const result =
    database
      .prepare(`
        SELECT
          COUNT(*) AS count
        FROM ${tableName};
      `)
      .get() as
      | CountQueryResult
      | undefined;

  return convertToNumber(
    result?.count,
  );
}

export function saveShopeeOrdersImportInDatabase(
  database:
    DatabaseSync,

  request:
    SaveShopeeOrdersImportRequest,
): SaveShopeeOrdersImportResponse {
  let operationId:
    string | null = null;

  const validationError =
    validateSaveRequest(
      request,
    );

  if (validationError) {
    operationId =
      request?.operationId ??
      createOperationLogInDatabase(
        database,
        {
          projectId:
            request?.projectId ?? null,
          operationType:
            'shopee_orders_import',
          marketplace:
            'shopee',
          reportType:
            'shopee_orders',
          fileName:
            request?.file?.name ?? null,
        },
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'VALIDATION_ERROR',
        friendlyMessage:
          validationError,
        technicalMessage:
          validationError,
      },
    );

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedOrders:
        0,

      insertedItems:
        0,

      message:
        validationError,
    };
  }

  ensureShopeeOrdersSchema(
    database,
  );

  const projectId =
    resolveProjectId(
      database,
      request.projectId,
    );

  if (projectId === null) {
    operationId =
      request.operationId ??
      createOperationLogInDatabase(
        database,
        {
          projectId:
            request.projectId ?? null,
          operationType:
            'shopee_orders_import',
          marketplace:
            'shopee',
          reportType:
            'shopee_orders',
          fileName:
            request.file.name,
        },
      );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        errorCode:
          'PROJECT_NOT_FOUND',
        friendlyMessage:
          'O projeto informado nao foi encontrado.',
      },
    );

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedOrders:
        0,

      insertedItems:
        0,

      message:
        'O projeto informado não foi encontrado.',
    };
  }

  const contentHash =
    createReportContentHash(
      request.result.orderLines,
    );

  operationId =
    request.operationId ??
    createOperationLogInDatabase(
      database,
      {
        projectId,
        operationType:
          'shopee_orders_import',
        marketplace:
          'shopee',
        reportType:
          'shopee_orders',
        fileName:
          request.file.name,
        contentHash,
        friendlyMessage:
          'Importacao de pedidos Shopee iniciada.',
        summary: {
          sheetName:
            request.sheet.name,
        },
      },
    );

  if (request.operationId) {
    database
      .prepare(`
        UPDATE operation_logs
        SET content_hash = ?
        WHERE operation_id = ?;
      `)
      .run(
        contentHash,
        request.operationId,
      );
  }

  let transactionStarted =
    false;

  try {
    database.exec(
      'BEGIN IMMEDIATE;',
    );

    transactionStarted =
      true;

    const duplicateImportId =
      findDuplicateImport(
        database,
        projectId,
        contentHash,
      );

    if (
      duplicateImportId !== null
    ) {
      database.exec(
        'ROLLBACK;',
      );

      transactionStarted =
        false;

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'duplicate',
          rowsRead:
            request.result.summary.totalRows,
          rowsValid:
            request.result.summary.parsedRows,
          rowsIgnored:
            request.result.summary.totalRows,
          duplicateRecords:
            1,
          failedRows:
            request.result.summary.invalidRows,
          warningsCount:
            request.result.summary.invalidRows,
          ordersProcessed:
            request.result.summary.uniqueOrders,
          itemsProcessed:
            request.result.summary.parsedRows,
          friendlyMessage:
            'Este relatorio de pedidos ja foi salvo anteriormente.',
          summary: {
            duplicateImportId,
          },
        },
      );

      return {
        status:
          'duplicate',

        importBatchId:
          duplicateImportId,

        insertedOrders:
          0,

        insertedItems:
          0,

        message:
          'Este relatório de pedidos já foi salvo anteriormente.',
      };
    }

    const orderCountBefore =
      countRows(
        database,
        'shopee_orders',
      );

    const itemCountBefore =
      countRows(
        database,
        'shopee_order_items',
      );

    const importedAt =
      new Date().toISOString();

    const batchResult =
      database
        .prepare(`
          INSERT INTO import_batches (
            project_id,
            file_name,
            original_file_path,
            file_extension,
            file_size,
            marketplace,
            report_type,
            status,
            imported_at,
            source_content_hash
          )
          VALUES (
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?,
            ?
          );
        `)
        .run(
          projectId,
          request.file.name,
          request.file.path,
          request.file.extension,
          request.file.size,
          request.sheet.identification
            .marketplace,
          request.sheet.identification
            .reportType,
          'completed',
          importedAt,
          contentHash,
        );

    const importBatchId =
      convertDatabaseId(
        batchResult.lastInsertRowid,
      );

    database
      .prepare(`
        INSERT INTO import_sheets (
          import_batch_id,
          sheet_name,
          row_count,
          column_count,
          identification_confidence
        )
        VALUES (
          ?,
          ?,
          ?,
          ?,
          ?
        );
      `)
      .run(
        importBatchId,
        request.sheet.name,
        request.sheet.rowCount,
        request.sheet.columnCount,
        request.sheet.identification
          .confidence,
      );

    const insertOrder =
      database.prepare(`
        INSERT INTO shopee_orders (
          import_batch_id,
          project_id,
          order_id,
          stable_order_key,
          status,
          status_label,
          return_refund_status,
          created_at,
          paid_at,
          completed_at,
          order_total,
          global_total,
          transaction_fee,
          net_commission_fee,
          net_service_fee,
          raw_json,
          created_at_database,
          updated_at_database
        )
        VALUES (
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?
        )
        ON CONFLICT (
          stable_order_key
        )
        DO UPDATE SET
          import_batch_id = excluded.import_batch_id,
          status = excluded.status,
          status_label = excluded.status_label,
          return_refund_status = excluded.return_refund_status,
          created_at = excluded.created_at,
          paid_at = excluded.paid_at,
          completed_at = excluded.completed_at,
          order_total = excluded.order_total,
          global_total = excluded.global_total,
          transaction_fee = excluded.transaction_fee,
          net_commission_fee = excluded.net_commission_fee,
          net_service_fee = excluded.net_service_fee,
          raw_json = excluded.raw_json,
          updated_at_database = excluded.updated_at_database;
      `);

    const findOrderId =
      database.prepare(`
        SELECT
          id
        FROM shopee_orders
        WHERE stable_order_key = ?
        LIMIT 1;
      `);

    const insertItem =
      database.prepare(`
        INSERT INTO shopee_order_items (
          shopee_order_id,
          import_batch_id,
          source_row_number,
          stable_item_key,
          marketplace_order_id,
          parent_sku,
          sku,
          product_name,
          variation_name,
          original_price,
          agreed_price,
          quantity,
          returned_quantity,
          product_subtotal,
          estimated_shipping_fee,
          raw_json,
          created_at_database,
          updated_at_database
        )
        VALUES (
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?
        )
        ON CONFLICT (
          stable_item_key
        )
        DO UPDATE SET
          shopee_order_id = excluded.shopee_order_id,
          import_batch_id = excluded.import_batch_id,
          source_row_number = excluded.source_row_number,
          parent_sku = excluded.parent_sku,
          sku = excluded.sku,
          product_name = excluded.product_name,
          variation_name = excluded.variation_name,
          original_price = excluded.original_price,
          agreed_price = excluded.agreed_price,
          quantity = excluded.quantity,
          returned_quantity = excluded.returned_quantity,
          product_subtotal = excluded.product_subtotal,
          estimated_shipping_fee = excluded.estimated_shipping_fee,
          raw_json = excluded.raw_json,
          updated_at_database = excluded.updated_at_database;
      `);

    const orderGroups =
      groupOrders(
        request.result.orderLines,
      );

    for (
      const [
        orderId,
        order,
      ] of orderGroups
    ) {
      const line =
        order.line;

      const stableOrderKey =
        createStableOrderKey(
          projectId,
          orderId,
        );

      insertOrder.run(
        importBatchId,
        projectId,
        orderId,
        stableOrderKey,
        line.status,
        line.statusLabel,
        line.returnRefundStatus,
        line.createdAt,
        line.paidAt,
        line.completedAt,
        line.orderTotal,
        line.globalTotal,
        order.transactionFee,
        order.netCommissionFee,
        order.netServiceFee,
        JSON.stringify(
          line.raw,
        ),
        importedAt,
        importedAt,
      );
    }

    for (
      const line of request.result
        .orderLines
    ) {
      const stableOrderKey =
        createStableOrderKey(
          projectId,
          line.orderId,
        );

      const orderRow =
        findOrderId.get(
          stableOrderKey,
        ) as
        | IdQueryResult
        | undefined;

      if (!orderRow) {
        throw new Error(
          `Pedido não encontrado para o item da linha ${line.sourceRowNumber}.`,
        );
      }

      insertItem.run(
        convertDatabaseId(
          orderRow.id,
        ),
        importBatchId,
        line.sourceRowNumber,
        createStableItemKey(
          projectId,
          line,
        ),
        line.orderId,
        line.parentSku,
        line.sku,
        line.productName,
        line.variationName,
        line.originalPrice,
        line.agreedPrice,
        line.quantity,
        line.returnedQuantity,
        line.productSubtotal,
        line.estimatedShippingFee,
        JSON.stringify(
          line.raw,
        ),
        importedAt,
        importedAt,
      );
    }

    database.exec(
      'COMMIT;',
    );

    transactionStarted =
      false;

    const insertedOrders =
      countRows(
        database,
        'shopee_orders',
      ) -
      orderCountBefore;

    const insertedItems =
      countRows(
        database,
        'shopee_order_items',
      ) -
      itemCountBefore;

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          request.result.summary.invalidRows > 0
            ? 'success_with_warnings'
            : 'success',
        rowsRead:
          request.result.summary.totalRows,
        rowsValid:
          request.result.summary.parsedRows,
        rowsInserted:
          insertedItems,
        rowsIgnored:
          request.result.summary.invalidRows,
        failedRows:
          request.result.summary.invalidRows,
        warningsCount:
          request.result.summary.invalidRows,
        ordersProcessed:
          request.result.summary.uniqueOrders,
        itemsProcessed:
          request.result.summary.parsedRows,
        friendlyMessage:
          'Importacao de pedidos Shopee concluida.',
        summary: {
          importBatchId,
          insertedOrders,
          insertedItems,
          sheetName:
            request.sheet.name,
          importProblems:
            request.result.problemSummary
              ? {
                ...request.result
                  .problemSummary,
              }
              : null,
        },
      },
    );

    return {
      status:
        'saved',

      importBatchId,

      insertedOrders,

      insertedItems,

      message:
        `${insertedOrders.toLocaleString('pt-BR')} pedido(s) e ${insertedItems.toLocaleString('pt-BR')} item(ns) salvos com sucesso.`,
    };
  } catch (error) {
    if (transactionStarted) {
      try {
        database.exec(
          'ROLLBACK;',
        );
      } catch (
        rollbackError
      ) {
        console.error(
          'Não foi possível desfazer a gravação de pedidos no banco:',
          rollbackError,
        );
      }
    }

    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao salvar a importação de pedidos da Shopee:',
      error,
    );

    if (operationId) {
      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'failed',
          rowsRead:
            request.result.summary.totalRows,
          rowsValid:
            request.result.summary.parsedRows,
          failedRows:
            request.result.summary.invalidRows,
          warningsCount:
            request.result.summary.invalidRows,
          ordersProcessed:
            request.result.summary.uniqueOrders,
          itemsProcessed:
            request.result.summary.parsedRows,
          errorCode:
            'IMPORT_ROLLBACK',
          friendlyMessage:
            'Falha ao salvar a importacao de pedidos Shopee.',
          technicalMessage,
        },
      );
    }

    return {
      status:
        'error',

      importBatchId:
        null,

      insertedOrders:
        0,

      insertedItems:
        0,

      message:
        `Não foi possível salvar o relatório de pedidos. Detalhe: ${technicalMessage}`,
    };
  }
}

export function saveShopeeOrdersImport(
  request:
    SaveShopeeOrdersImportRequest,
): SaveShopeeOrdersImportResponse {
  return saveShopeeOrdersImportInDatabase(
    getDatabase(),
    request,
  );
}
