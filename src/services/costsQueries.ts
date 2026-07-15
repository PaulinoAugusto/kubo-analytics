import type {
  CostsResponse,
  CreateOperatingExpenseRequest,
  CreateOperatingExpenseResponse,
  CreateProductCostRequest,
  CreateProductCostResponse,
  DeleteOperatingExpenseRequest,
  DeleteOperatingExpenseResponse,
  DeleteProductCostRequest,
  DeleteProductCostResponse,
  GetCostsRequest,
  OperatingExpense,
  OperatingExpenseCategory,
  OperatingExpenseRecurrence,
  ProductCost,
  ProductCostStatus,
  UpdateOperatingExpenseRequest,
  UpdateOperatingExpenseResponse,
  UpdateProductCostRequest,
  UpdateProductCostResponse,
} from '../shared/costs';

import {
  getDatabase,
} from './database';
import {
  createOperationLogInDatabase,
  finishOperationLogInDatabase,
} from './operationLogs';

interface ProductCostQueryRow {
  id:
    number | bigint | string;

  project_id:
    number | bigint | string;

  sku:
    string;

  product_name:
    string;

  unit_cost:
    number | bigint | string;

  status:
    string;

  effective_from:
    string;

  effective_to:
    string | null;

  created_at:
    string;

  updated_at:
    string;
}

interface OperatingExpenseQueryRow {
  id:
    number | bigint | string;

  project_id:
    number | bigint | string;

  expense_date:
    string;

  category:
    string;

  description:
    string;

  amount:
    number | bigint | string;

  recurrence:
    string;

  created_at:
    string;

  updated_at:
    string;
}

interface CostSummaryQueryRow {
  active_product_count:
    number | bigint | string;

  total_operating_expenses:
    number | bigint | string;

  advertising_expenses:
    number | bigint | string;

  tax_expenses:
    number | bigint | string;

  inventory_expenses:
    number | bigint | string;

  other_expenses:
    number | bigint | string;
}

interface ProjectExistsQueryRow {
  id:
    number | bigint | string;
}

const PRODUCT_COST_STATUSES:
readonly ProductCostStatus[] = [
  'active',
  'inactive',
];

const OPERATING_EXPENSE_CATEGORIES:
readonly OperatingExpenseCategory[] = [
  'advertising',
  'tax',
  'accounting',
  'software',
  'packaging',
  'freight',
  'payroll',
  'inventory',
  'other',
];

const OPERATING_EXPENSE_RECURRENCES:
readonly OperatingExpenseRecurrence[] = [
  'one_time',
  'monthly',
  'weekly',
  'annual',
];

function getErrorMessage(
  error: unknown,
): string {
  if (
    error instanceof Error
  ) {
    return error.message;
  }

  return String(error);
}

function convertToNumber(
  value: unknown,
): number {
  if (
    typeof value === 'number' &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (
    typeof value === 'bigint'
  ) {
    return Number(value);
  }

  if (
    typeof value === 'string'
  ) {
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

function isPositiveInteger(
  value: unknown,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  );
}

function isNonNegativeNumber(
  value: unknown,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isIsoDate(
  value: unknown,
): value is string {
  if (
    typeof value !== 'string'
  ) {
    return false;
  }

  const match =
    value.match(
      /^(\d{4})-(\d{2})-(\d{2})$/,
    );

  if (!match) {
    return false;
  }

  const year =
    Number(match[1]);

  const month =
    Number(match[2]);

  const day =
    Number(match[3]);

  const date =
    new Date(
      year,
      month - 1,
      day,
    );

  return (
    date.getFullYear() === year &&
    date.getMonth() ===
      month - 1 &&
    date.getDate() === day
  );
}

function isProductCostStatus(
  value: string,
): value is ProductCostStatus {
  return PRODUCT_COST_STATUSES.includes(
    value as ProductCostStatus,
  );
}

function isOperatingExpenseCategory(
  value: string,
): value is OperatingExpenseCategory {
  return OPERATING_EXPENSE_CATEGORIES.includes(
    value as OperatingExpenseCategory,
  );
}

function isOperatingExpenseRecurrence(
  value: string,
): value is OperatingExpenseRecurrence {
  return OPERATING_EXPENSE_RECURRENCES.includes(
    value as OperatingExpenseRecurrence,
  );
}

function ensureProjectExists(
  projectId: number,
): void {
  const database =
    getDatabase();

  const project =
    database
      .prepare(`
        SELECT
          id

        FROM
          projects

        WHERE
          id = ?

        LIMIT 1;
      `)
      .get(
        projectId,
      ) as
      | ProjectExistsQueryRow
      | undefined;

  if (!project) {
    throw new Error(
      `O projeto ${projectId} não foi encontrado.`,
    );
  }
}

function convertProductCostRow(
  row: ProductCostQueryRow,
): ProductCost {
  if (
    !isProductCostStatus(
      row.status,
    )
  ) {
    throw new Error(
      `Status de custo de produto inválido: ${row.status}`,
    );
  }

  return {
    id:
      convertToNumber(
        row.id,
      ),

    projectId:
      convertToNumber(
        row.project_id,
      ),

    sku:
      row.sku,

    productName:
      row.product_name,

    unitCost:
      convertToNumber(
        row.unit_cost,
      ),

    status:
      row.status,

    effectiveFrom:
      row.effective_from,

    effectiveTo:
      row.effective_to,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function convertOperatingExpenseRow(
  row: OperatingExpenseQueryRow,
): OperatingExpense {
  if (
    !isOperatingExpenseCategory(
      row.category,
    )
  ) {
    throw new Error(
      `Categoria de despesa inválida: ${row.category}`,
    );
  }

  if (
    !isOperatingExpenseRecurrence(
      row.recurrence,
    )
  ) {
    throw new Error(
      `Recorrência de despesa inválida: ${row.recurrence}`,
    );
  }

  return {
    id:
      convertToNumber(
        row.id,
      ),

    projectId:
      convertToNumber(
        row.project_id,
      ),

    expenseDate:
      row.expense_date,

    category:
      row.category,

    description:
      row.description,

    amount:
      convertToNumber(
        row.amount,
      ),

    recurrence:
      row.recurrence,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function validateGetCostsRequest(
  request: GetCostsRequest,
): void {
  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }

  if (
    request.periodStart !==
      undefined &&
    request.periodStart !== null &&
    !isIsoDate(
      request.periodStart,
    )
  ) {
    throw new Error(
      'A data inicial deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request.periodEnd !==
      undefined &&
    request.periodEnd !== null &&
    !isIsoDate(
      request.periodEnd,
    )
  ) {
    throw new Error(
      'A data final deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    request.periodStart &&
    request.periodEnd &&
    request.periodStart >
      request.periodEnd
  ) {
    throw new Error(
      'A data inicial não pode ser posterior à data final.',
    );
  }
}

function validateCreateProductCostRequest(
  request:
    CreateProductCostRequest,
): {
  sku: string;
  productName: string;
  effectiveTo: string | null;
} {
  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }

  const sku =
    request.sku.trim();

  if (!sku) {
    throw new Error(
      'O SKU é obrigatório.',
    );
  }

  const productName =
    request.productName.trim();

  if (!productName) {
    throw new Error(
      'O nome do produto é obrigatório.',
    );
  }

  if (
    !isNonNegativeNumber(
      request.unitCost,
    )
  ) {
    throw new Error(
      'O custo unitário deve ser um número maior ou igual a zero.',
    );
  }

  if (
    !isIsoDate(
      request.effectiveFrom,
    )
  ) {
    throw new Error(
      'A vigência do custo deve estar no formato AAAA-MM-DD.',
    );
  }

  const effectiveTo =
    request.effectiveTo?.trim() ||
    null;

  if (
    effectiveTo !== null &&
    !isIsoDate(
      effectiveTo,
    )
  ) {
    throw new Error(
      'A data final da vigencia do custo deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    effectiveTo !== null &&
    effectiveTo <
      request.effectiveFrom
  ) {
    throw new Error(
      'A data final da vigencia do custo nao pode ser anterior ao inicio.',
    );
  }

  return {
    sku,
    productName,
    effectiveTo,
  };
}

function validateCreateOperatingExpenseRequest(
  request:
    CreateOperatingExpenseRequest,
): {
  description: string;
} {
  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }

  if (
    !isIsoDate(
      request.expenseDate,
    )
  ) {
    throw new Error(
      'A data da despesa deve estar no formato AAAA-MM-DD.',
    );
  }

  if (
    !isOperatingExpenseCategory(
      request.category,
    )
  ) {
    throw new Error(
      'A categoria da despesa é inválida.',
    );
  }

  const description =
    request.description.trim();

  if (!description) {
    throw new Error(
      'A descrição da despesa é obrigatória.',
    );
  }

  if (
    !isNonNegativeNumber(
      request.amount,
    )
  ) {
    throw new Error(
      'O valor da despesa deve ser um número maior ou igual a zero.',
    );
  }

  if (
    !isOperatingExpenseRecurrence(
      request.recurrence,
    )
  ) {
    throw new Error(
      'A recorrência da despesa é inválida.',
    );
  }

  return {
    description,
  };
}

function validateUpdateProductCostRequest(
  request:
    UpdateProductCostRequest,
): {
  sku: string;
  productName: string;
  effectiveTo: string | null;
} {
  if (
    !isPositiveInteger(
      request.id,
    )
  ) {
    throw new Error(
      'O custo de produto informado é inválido.',
    );
  }

  const normalizedRequest =
    validateCreateProductCostRequest(
      request,
    );

  if (
    !isProductCostStatus(
      request.status,
    )
  ) {
    throw new Error(
      'O status do custo de produto é inválido.',
    );
  }

  return normalizedRequest;
}

function validateDeleteProductCostRequest(
  request:
    DeleteProductCostRequest,
): void {
  if (
    !isPositiveInteger(
      request.id,
    )
  ) {
    throw new Error(
      'O custo de produto informado é inválido.',
    );
  }

  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }
}

function validateUpdateOperatingExpenseRequest(
  request:
    UpdateOperatingExpenseRequest,
): {
  description: string;
} {
  if (
    !isPositiveInteger(
      request.id,
    )
  ) {
    throw new Error(
      'A despesa informada é inválida.',
    );
  }

  return validateCreateOperatingExpenseRequest(
    request,
  );
}

function validateDeleteOperatingExpenseRequest(
  request:
    DeleteOperatingExpenseRequest,
): void {
  if (
    !isPositiveInteger(
      request.id,
    )
  ) {
    throw new Error(
      'A despesa informada é inválida.',
    );
  }

  if (
    !isPositiveInteger(
      request.projectId,
    )
  ) {
    throw new Error(
      'O projeto informado é inválido.',
    );
  }
}

function getProductCosts(
  projectId: number,
): ProductCost[] {
  const database =
    getDatabase();

  const rows =
    database
      .prepare(`
        SELECT
          id,
          project_id,
          sku,
          product_name,
          unit_cost,
          status,
          effective_from,
          effective_to,
          created_at,
          updated_at

        FROM
          product_costs

        WHERE
          project_id = ?

        ORDER BY
          CASE
            WHEN
              status = 'active'
            THEN 0
            ELSE 1
          END,

          product_name ASC,
          effective_from DESC,
          id DESC;
      `)
      .all(
        projectId,
      ) as unknown as
      ProductCostQueryRow[];

  return rows.map(
    convertProductCostRow,
  );
}

function createExpensePeriodClause(
  request: GetCostsRequest,
): {
  sql: string;
  parameters: Array<
    string | number
  >;
} {
  const conditions = [
    'project_id = ?',
  ];

  const parameters:
  Array<string | number> = [
    request.projectId,
  ];

  if (
    request.periodStart
  ) {
    conditions.push(
      'expense_date >= ?',
    );

    parameters.push(
      request.periodStart,
    );
  }

  if (
    request.periodEnd
  ) {
    conditions.push(
      'expense_date <= ?',
    );

    parameters.push(
      request.periodEnd,
    );
  }

  return {
    sql:
      conditions.join(
        '\nAND\n',
      ),

    parameters,
  };
}

function getOperatingExpenses(
  request: GetCostsRequest,
): OperatingExpense[] {
  const database =
    getDatabase();

  const periodClause =
    createExpensePeriodClause(
      request,
    );

  const rows =
    database
      .prepare(`
        SELECT
          id,
          project_id,
          expense_date,
          category,
          description,
          amount,
          recurrence,
          created_at,
          updated_at

        FROM
          operating_expenses

        WHERE
          ${periodClause.sql}

        ORDER BY
          expense_date DESC,
          id DESC;
      `)
      .all(
        ...periodClause.parameters,
      ) as unknown as
      OperatingExpenseQueryRow[];

  return rows.map(
    convertOperatingExpenseRow,
  );
}

function getCostSummary(
  request: GetCostsRequest,
): CostSummaryQueryRow {
  const database =
    getDatabase();

  const periodClause =
    createExpensePeriodClause(
      request,
    );

  return database
    .prepare(`
      SELECT
        (
          SELECT
            COUNT(
              DISTINCT sku
            )

          FROM
            product_costs

          WHERE
            project_id = ?

            AND
            status = 'active'
        )
          AS active_product_count,

        COALESCE(
          SUM(
            amount
          ),
          0
        )
          AS total_operating_expenses,

        COALESCE(
          SUM(
            CASE
              WHEN
                category =
                'advertising'
              THEN
                amount
              ELSE 0
            END
          ),
          0
        )
          AS advertising_expenses,

        COALESCE(
          SUM(
            CASE
              WHEN
                category =
                'tax'
              THEN
                amount
              ELSE 0
            END
          ),
          0
        )
          AS tax_expenses,

        COALESCE(
          SUM(
            CASE
              WHEN
                category =
                'inventory'
              THEN
                amount
              ELSE 0
            END
          ),
          0
        )
          AS inventory_expenses,

        COALESCE(
          SUM(
            CASE
              WHEN
                category NOT IN (
                  'advertising',
                  'tax',
                  'inventory'
                )
              THEN
                amount
              ELSE 0
            END
          ),
          0
        )
          AS other_expenses

      FROM
        operating_expenses

      WHERE
        ${periodClause.sql};
    `)
    .get(
      request.projectId,
      ...periodClause.parameters,
    ) as unknown as
    CostSummaryQueryRow;
}

function getProductCostById(
  id: number,
): ProductCost {
  const database =
    getDatabase();

  const row =
    database
      .prepare(`
        SELECT
          id,
          project_id,
          sku,
          product_name,
          unit_cost,
          status,
          effective_from,
          effective_to,
          created_at,
          updated_at

        FROM
          product_costs

        WHERE
          id = ?

        LIMIT 1;
      `)
      .get(
        id,
      ) as
      | ProductCostQueryRow
      | undefined;

  if (!row) {
    throw new Error(
      'O custo de produto cadastrado não foi encontrado.',
    );
  }

  return convertProductCostRow(
    row,
  );
}

function getOperatingExpenseById(
  id: number,
): OperatingExpense {
  const database =
    getDatabase();

  const row =
    database
      .prepare(`
        SELECT
          id,
          project_id,
          expense_date,
          category,
          description,
          amount,
          recurrence,
          created_at,
          updated_at

        FROM
          operating_expenses

        WHERE
          id = ?

        LIMIT 1;
      `)
      .get(
        id,
      ) as
      | OperatingExpenseQueryRow
      | undefined;

  if (!row) {
    throw new Error(
      'A despesa cadastrada não foi encontrada.',
    );
  }

  return convertOperatingExpenseRow(
    row,
  );
}

function ensureProductCostBelongsToProject(
  id: number,
  projectId: number,
): ProductCost {
  const product =
    getProductCostById(
      id,
    );

  if (
    product.projectId !==
    projectId
  ) {
    throw new Error(
      'O custo de produto não pertence ao projeto informado.',
    );
  }

  return product;
}

function ensureOperatingExpenseBelongsToProject(
  id: number,
  projectId: number,
): OperatingExpense {
  const expense =
    getOperatingExpenseById(
      id,
    );

  if (
    expense.projectId !==
    projectId
  ) {
    throw new Error(
      'A despesa não pertence ao projeto informado.',
    );
  }

  return expense;
}

export function getCosts(
  request: GetCostsRequest,
): CostsResponse {
  try {
    validateGetCostsRequest(
      request,
    );

    ensureProjectExists(
      request.projectId,
    );

    const summaryRow =
      getCostSummary(
        request,
      );

    return {
      products:
        getProductCosts(
          request.projectId,
        ),

      expenses:
        getOperatingExpenses(
          request,
        ),

      summary: {
        activeProductCount:
          convertToNumber(
            summaryRow.active_product_count,
          ),

        totalOperatingExpenses:
          convertToNumber(
            summaryRow.total_operating_expenses,
          ),

        advertisingExpenses:
          convertToNumber(
            summaryRow.advertising_expenses,
          ),

        taxExpenses:
          convertToNumber(
            summaryRow.tax_expenses,
          ),

        inventoryExpenses:
          convertToNumber(
            summaryRow.inventory_expenses,
          ),

        otherExpenses:
          convertToNumber(
            summaryRow.other_expenses,
          ),
      },
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao consultar custos e despesas:',
      error,
    );

    return {
      products: [],
      expenses: [],

      summary: {
        activeProductCount: 0,
        totalOperatingExpenses: 0,
        advertisingExpenses: 0,
        taxExpenses: 0,
        inventoryExpenses: 0,
        otherExpenses: 0,
      },

      error:
        `Não foi possível consultar os custos. Detalhe: ${technicalMessage}`,
    };
  }
}

export function createProductCost(
  request:
    CreateProductCostRequest,
): CreateProductCostResponse {
  const database =
    getDatabase();

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_cost_create',
        friendlyMessage:
          'Cadastro de custo iniciado.',
      },
    );

  try {
    const normalizedRequest =
      validateCreateProductCostRequest(
        request,
      );

    ensureProjectExists(
      request.projectId,
    );

    const now =
      new Date().toISOString();

    database.exec(
      'BEGIN IMMEDIATE;',
    );

    try {
      database
        .prepare(`
          UPDATE
            product_costs

          SET
            status = 'inactive',
            updated_at = ?

          WHERE
            project_id = ?

            AND
            LOWER(
              TRIM(
                sku
              )
            ) =
            LOWER(
              TRIM(
                ?
              )
            )

            AND
            status = 'active';
        `)
        .run(
          now,
          request.projectId,
          normalizedRequest.sku,
        );

      const insertResult =
        database
          .prepare(`
            INSERT INTO
              product_costs (
                project_id,
                sku,
                product_name,
                unit_cost,
                status,
                effective_from,
                effective_to,
                created_at,
                updated_at
              )

            VALUES (
              ?,
              ?,
              ?,
              ?,
              'active',
              ?,
              ?,
              ?,
              ?
            );
          `)
          .run(
            request.projectId,
            normalizedRequest.sku,
            normalizedRequest.productName,
            request.unitCost,
            request.effectiveFrom,
            normalizedRequest.effectiveTo,
            now,
            now,
          );

      const productCostId =
        convertToNumber(
          insertResult.lastInsertRowid,
        );

      database.exec(
        'COMMIT;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'success',
          rowsInserted:
            1,
          friendlyMessage:
            'Custo de produto cadastrado.',
          summary: {
            productCostId,
          },
        },
      );

      return {
        product:
          getProductCostById(
            productCostId,
          ),
      };
    } catch (error) {
      database.exec(
        'ROLLBACK;',
      );

      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao cadastrar custo de produto:',
      error,
    );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_COST_CREATE_FAILED',
        friendlyMessage:
          'Falha ao cadastrar custo de produto.',
        technicalMessage,
      },
    );

    return {
      product:
        null,

      error:
        `Não foi possível cadastrar o custo do produto. Detalhe: ${technicalMessage}`,
    };
  }
}

export function createOperatingExpense(
  request:
    CreateOperatingExpenseRequest,
): CreateOperatingExpenseResponse {
  try {
    const normalizedRequest =
      validateCreateOperatingExpenseRequest(
        request,
      );

    ensureProjectExists(
      request.projectId,
    );

    const database =
      getDatabase();

    const now =
      new Date().toISOString();

    const insertResult =
      database
        .prepare(`
          INSERT INTO
            operating_expenses (
              project_id,
              expense_date,
              category,
              description,
              amount,
              recurrence,
              created_at,
              updated_at
            )

          VALUES (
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
          request.projectId,
          request.expenseDate,
          request.category,
          normalizedRequest.description,
          request.amount,
          request.recurrence,
          now,
          now,
        );

    const expenseId =
      convertToNumber(
        insertResult.lastInsertRowid,
      );

    return {
      expense:
        getOperatingExpenseById(
          expenseId,
        ),
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao cadastrar despesa operacional:',
      error,
    );

    return {
      expense:
        null,

      error:
        `Não foi possível cadastrar a despesa. Detalhe: ${technicalMessage}`,
    };
  }
}

export function updateProductCost(
  request:
    UpdateProductCostRequest,
): UpdateProductCostResponse {
  const database =
    getDatabase();

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_cost_update',
        friendlyMessage:
          'Edicao de custo iniciada.',
      },
    );

  try {
    const normalizedRequest =
      validateUpdateProductCostRequest(
        request,
      );

    ensureProjectExists(
      request.projectId,
    );

    ensureProductCostBelongsToProject(
      request.id,
      request.projectId,
    );

    const now =
      new Date().toISOString();

    database.exec(
      'BEGIN IMMEDIATE;',
    );

    try {
      if (
        request.status ===
        'active'
      ) {
        database
          .prepare(`
            UPDATE
              product_costs

            SET
              status = 'inactive',
              updated_at = ?

            WHERE
              project_id = ?

              AND
              id <> ?

              AND
              LOWER(
                TRIM(
                  sku
                )
              ) =
              LOWER(
                TRIM(
                  ?
                )
              )

              AND
              status = 'active';
          `)
          .run(
            now,
            request.projectId,
            request.id,
            normalizedRequest.sku,
          );
      }

      const updateResult =
        database
          .prepare(`
            UPDATE
              product_costs

            SET
              sku = ?,
              product_name = ?,
              unit_cost = ?,
              status = ?,
              effective_from = ?,
              effective_to = ?,
              updated_at = ?

            WHERE
              id = ?

              AND
              project_id = ?;
          `)
          .run(
            normalizedRequest.sku,
            normalizedRequest.productName,
            request.unitCost,
            request.status,
            request.effectiveFrom,
            normalizedRequest.effectiveTo,
            now,
            request.id,
            request.projectId,
          );

      if (
        convertToNumber(
          updateResult.changes,
        ) !== 1
      ) {
        throw new Error(
          'O custo de produto não foi atualizado.',
        );
      }

      database.exec(
        'COMMIT;',
      );

      finishOperationLogInDatabase(
        database,
        {
          operationId,
          status:
            'success',
          rowsUpdated:
            1,
          friendlyMessage:
            'Custo de produto atualizado.',
          summary: {
            productCostId:
              request.id,
          },
        },
      );

      return {
        product:
          getProductCostById(
            request.id,
          ),
      };
    } catch (error) {
      database.exec(
        'ROLLBACK;',
      );

      throw error;
    }
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao atualizar custo de produto:',
      error,
    );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_COST_UPDATE_FAILED',
        friendlyMessage:
          'Falha ao atualizar custo de produto.',
        technicalMessage,
      },
    );

    return {
      product:
        null,

      error:
        `Não foi possível atualizar o custo do produto. Detalhe: ${technicalMessage}`,
    };
  }
}

export function deleteProductCost(
  request:
    DeleteProductCostRequest,
): DeleteProductCostResponse {
  const database =
    getDatabase();

  const operationId =
    createOperationLogInDatabase(
      database,
      {
        projectId:
          request.projectId,
        operationType:
          'product_cost_delete',
        friendlyMessage:
          'Exclusao de custo iniciada.',
      },
    );

  try {
    validateDeleteProductCostRequest(
      request,
    );

    ensureProjectExists(
      request.projectId,
    );

    ensureProductCostBelongsToProject(
      request.id,
      request.projectId,
    );

    const deleteResult =
      database
        .prepare(`
          DELETE FROM
            product_costs

          WHERE
            id = ?

            AND
            project_id = ?;
        `)
        .run(
          request.id,
          request.projectId,
        );

    const deleted =
      convertToNumber(
        deleteResult.changes,
      ) === 1;

    if (!deleted) {
      throw new Error(
        'O custo de produto não foi excluído.',
      );
    }

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'success',
        rowsIgnored:
          1,
        friendlyMessage:
          'Custo de produto excluido.',
        summary: {
          productCostId:
            request.id,
        },
      },
    );

    return {
      deleted:
        true,

      deletedId:
        request.id,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao excluir custo de produto:',
      error,
    );

    finishOperationLogInDatabase(
      database,
      {
        operationId,
        status:
          'failed',
        failedRows:
          1,
        errorCode:
          'PRODUCT_COST_DELETE_FAILED',
        friendlyMessage:
          'Falha ao excluir custo de produto.',
        technicalMessage,
      },
    );

    return {
      deleted:
        false,

      deletedId:
        null,

      error:
        `Não foi possível excluir o custo do produto. Detalhe: ${technicalMessage}`,
    };
  }
}

export function updateOperatingExpense(
  request:
    UpdateOperatingExpenseRequest,
): UpdateOperatingExpenseResponse {
  try {
    const normalizedRequest =
      validateUpdateOperatingExpenseRequest(
        request,
      );

    ensureProjectExists(
      request.projectId,
    );

    ensureOperatingExpenseBelongsToProject(
      request.id,
      request.projectId,
    );

    const database =
      getDatabase();

    const now =
      new Date().toISOString();

    const updateResult =
      database
        .prepare(`
          UPDATE
            operating_expenses

          SET
            expense_date = ?,
            category = ?,
            description = ?,
            amount = ?,
            recurrence = ?,
            updated_at = ?

          WHERE
            id = ?

            AND
            project_id = ?;
        `)
        .run(
          request.expenseDate,
          request.category,
          normalizedRequest.description,
          request.amount,
          request.recurrence,
          now,
          request.id,
          request.projectId,
        );

    if (
      convertToNumber(
        updateResult.changes,
      ) !== 1
    ) {
      throw new Error(
        'A despesa não foi atualizada.',
      );
    }

    return {
      expense:
        getOperatingExpenseById(
          request.id,
        ),
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao atualizar despesa operacional:',
      error,
    );

    return {
      expense:
        null,

      error:
        `Não foi possível atualizar a despesa. Detalhe: ${technicalMessage}`,
    };
  }
}

export function deleteOperatingExpense(
  request:
    DeleteOperatingExpenseRequest,
): DeleteOperatingExpenseResponse {
  try {
    validateDeleteOperatingExpenseRequest(
      request,
    );

    ensureProjectExists(
      request.projectId,
    );

    ensureOperatingExpenseBelongsToProject(
      request.id,
      request.projectId,
    );

    const database =
      getDatabase();

    const deleteResult =
      database
        .prepare(`
          DELETE FROM
            operating_expenses

          WHERE
            id = ?

            AND
            project_id = ?;
        `)
        .run(
          request.id,
          request.projectId,
        );

    const deleted =
      convertToNumber(
        deleteResult.changes,
      ) === 1;

    if (!deleted) {
      throw new Error(
        'A despesa não foi excluída.',
      );
    }

    return {
      deleted:
        true,

      deletedId:
        request.id,
    };
  } catch (error) {
    const technicalMessage =
      getErrorMessage(
        error,
      );

    console.error(
      'Erro ao excluir despesa operacional:',
      error,
    );

    return {
      deleted:
        false,

      deletedId:
        null,

      error:
        `Não foi possível excluir a despesa. Detalhe: ${technicalMessage}`,
    };
  }
}
