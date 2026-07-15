import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';

import type {
  CostsResponse,
  OperatingExpense,
  OperatingExpenseCategory,
  OperatingExpenseRecurrence,
  ProductCost,
} from '../shared/costs';

const PROJECT_ID = 1;

const currencyFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  );

const dateFormatter =
  new Intl.DateTimeFormat(
    'pt-BR',
  );

const expenseCategoryOptions:
Array<{
  value:
    OperatingExpenseCategory;

  label:
    string;
}> = [
  {
    value: 'advertising',
    label: 'Publicidade',
  },
  {
    value: 'tax',
    label: 'Impostos',
  },
  {
    value: 'accounting',
    label: 'Contabilidade',
  },
  {
    value: 'software',
    label: 'Software',
  },
  {
    value: 'packaging',
    label: 'Embalagens',
  },
  {
    value: 'freight',
    label: 'Fretes',
  },
  {
    value: 'payroll',
    label: 'Pessoal',
  },
  {
    value: 'inventory',
    label: 'Compra de estoque',
  },
  {
    value: 'other',
    label: 'Outras despesas',
  },
];

const recurrenceOptions:
Array<{
  value:
    OperatingExpenseRecurrence;

  label:
    string;
}> = [
  {
    value: 'one_time',
    label: 'Única',
  },
  {
    value: 'weekly',
    label: 'Semanal',
  },
  {
    value: 'monthly',
    label: 'Mensal',
  },
  {
    value: 'annual',
    label: 'Anual',
  },
];

function getTodayIsoDate():
string {
  const today =
    new Date();

  const year =
    String(
      today.getFullYear(),
    );

  const month =
    String(
      today.getMonth() + 1,
    ).padStart(
      2,
      '0',
    );

  const day =
    String(
      today.getDate(),
    ).padStart(
      2,
      '0',
    );

  return `${year}-${month}-${day}`;
}

function formatCurrency(
  value: number,
): string {
  return currencyFormatter.format(
    value,
  );
}

function formatDate(
  value: string,
): string {
  const match =
    value.match(
      /^(\d{4})-(\d{2})-(\d{2})$/,
    );

  if (!match) {
    return value;
  }

  const date =
    new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );

  return dateFormatter.format(
    date,
  );
}

function parseMoneyInput(
  value: string,
): number {
  const normalizedValue =
    value
      .trim()
      .replace(
        ',',
        '.',
      );

  return Number(
    normalizedValue,
  );
}

function getCategoryLabel(
  category:
    OperatingExpenseCategory,
): string {
  return (
    expenseCategoryOptions.find(
      (option) =>
        option.value ===
        category,
    )?.label ??
    category
  );
}

function getRecurrenceLabel(
  recurrence:
    OperatingExpenseRecurrence,
): string {
  return (
    recurrenceOptions.find(
      (option) =>
        option.value ===
        recurrence,
    )?.label ??
    recurrence
  );
}

interface CostsPanelProps {
  onDataChanged?:
    () => void;
}

function CostsPanel({
  onDataChanged,
}: CostsPanelProps) {
  const [
    data,
    setData,
  ] = useState<
    CostsResponse | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    isSavingProduct,
    setIsSavingProduct,
  ] = useState(false);

  const [
    isSavingExpense,
    setIsSavingExpense,
  ] = useState(false);

  const [
    deletingProductId,
    setDeletingProductId,
  ] = useState<number | null>(
    null,
  );

  const [
    deletingExpenseId,
    setDeletingExpenseId,
  ] = useState<number | null>(
    null,
  );

  const [
    editingProductId,
    setEditingProductId,
  ] = useState<number | null>(
    null,
  );

  const [
    editingExpenseId,
    setEditingExpenseId,
  ] = useState<number | null>(
    null,
  );

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  );

  const [
    successMessage,
    setSuccessMessage,
  ] = useState<string | null>(
    null,
  );

  const [
    sku,
    setSku,
  ] = useState('');

  const [
    productName,
    setProductName,
  ] = useState('');

  const [
    unitCost,
    setUnitCost,
  ] = useState('');

  const [
    effectiveFrom,
    setEffectiveFrom,
  ] = useState(
    getTodayIsoDate(),
  );

  const [
    effectiveTo,
    setEffectiveTo,
  ] = useState('');

  const [
    expenseDate,
    setExpenseDate,
  ] = useState(
    getTodayIsoDate(),
  );

  const [
    expenseCategory,
    setExpenseCategory,
  ] = useState<
    OperatingExpenseCategory
  >(
    'other',
  );

  const [
    expenseDescription,
    setExpenseDescription,
  ] = useState('');

  const [
    expenseAmount,
    setExpenseAmount,
  ] = useState('');

  const [
    expenseRecurrence,
    setExpenseRecurrence,
  ] = useState<
    OperatingExpenseRecurrence
  >(
    'one_time',
  );

  const loadCosts =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .getCosts({
                projectId:
                  PROJECT_ID,
              });

          if (response.error) {
            setData(
              response,
            );

            setError(
              response.error,
            );

            return;
          }

          setData(
            response,
          );
        } catch (
          requestError
        ) {
          console.error(
            'Erro ao carregar custos:',
            requestError,
          );

          setError(
            'Não foi possível carregar os custos e despesas.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [],
    );

  useEffect(
    () => {
      void loadCosts();
    },
    [
      loadCosts,
    ],
  );

  const activeProducts =
    useMemo(
      () =>
        data?.products.filter(
          (product) =>
            product.status ===
            'active',
        ) ?? [],
      [
        data,
      ],
    );

  const inactiveProducts =
    useMemo(
      () =>
        data?.products.filter(
          (product) =>
            product.status ===
            'inactive',
        ) ?? [],
      [
        data,
      ],
    );

  function resetProductForm() {
    setEditingProductId(
      null,
    );

    setSku('');
    setProductName('');
    setUnitCost('');

    setEffectiveFrom(
      getTodayIsoDate(),
    );

    setEffectiveTo('');
  }

  function resetExpenseForm() {
    setEditingExpenseId(
      null,
    );

    setExpenseDate(
      getTodayIsoDate(),
    );

    setExpenseCategory(
      'other',
    );

    setExpenseDescription('');
    setExpenseAmount('');

    setExpenseRecurrence(
      'one_time',
    );
  }

  function startEditingProduct(
    product:
      ProductCost,
  ) {
    setError(null);
    setSuccessMessage(null);

    setEditingProductId(
      product.id,
    );

    setSku(
      product.sku,
    );

    setProductName(
      product.productName,
    );

    setUnitCost(
      String(
        product.unitCost,
      ),
    );

    setEffectiveFrom(
      product.effectiveFrom,
    );

    setEffectiveTo(
      product.effectiveTo ?? '',
    );
  }

  function startEditingExpense(
    expense:
      OperatingExpense,
  ) {
    setError(null);
    setSuccessMessage(null);

    setEditingExpenseId(
      expense.id,
    );

    setExpenseDate(
      expense.expenseDate,
    );

    setExpenseCategory(
      expense.category,
    );

    setExpenseDescription(
      expense.description,
    );

    setExpenseAmount(
      String(
        expense.amount,
      ),
    );

    setExpenseRecurrence(
      expense.recurrence,
    );
  }

  async function handleProductSubmit(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);
    setSuccessMessage(null);

    const parsedUnitCost =
      parseMoneyInput(
        unitCost,
      );

    if (
      !Number.isFinite(
        parsedUnitCost,
      ) ||
      parsedUnitCost < 0
    ) {
      setError(
        'Informe um custo unitário válido.',
      );

      return;
    }

    setIsSavingProduct(true);

    try {
      if (
        editingProductId !==
        null
      ) {
        const response =
          await window.kuboAPI
            .updateProductCost({
              id:
                editingProductId,

              projectId:
                PROJECT_ID,

              sku,

              productName,

              unitCost:
                parsedUnitCost,

              effectiveFrom,

              effectiveTo:
                effectiveTo ||
                null,

              status:
                'active',
            });

        if (
          response.error ||
          !response.product
        ) {
          setError(
            response.error ??
            'O custo do produto não foi atualizado.',
          );

          return;
        }

        setSuccessMessage(
          `Custo de ${response.product.productName} atualizado com sucesso.`,
        );

        resetProductForm();

        await loadCosts();

        onDataChanged?.();

        return;
      }

      const response =
        await window.kuboAPI
          .createProductCost({
            projectId:
              PROJECT_ID,

            sku,

            productName,

            unitCost:
              parsedUnitCost,

            effectiveFrom,

            effectiveTo:
              effectiveTo ||
              null,
          });

      if (
        response.error ||
        !response.product
      ) {
        setError(
          response.error ??
          'O custo do produto não foi cadastrado.',
        );

        return;
      }

      setSuccessMessage(
        `Custo de ${response.product.productName} cadastrado com sucesso.`,
      );

      resetProductForm();

      await loadCosts();

      onDataChanged?.();
    } catch (
      requestError
    ) {
      console.error(
        'Erro ao salvar custo de produto:',
        requestError,
      );

      setError(
        'Não foi possível salvar o custo do produto.',
      );
    } finally {
      setIsSavingProduct(false);
    }
  }

  async function handleExpenseSubmit(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError(null);
    setSuccessMessage(null);

    const parsedAmount =
      parseMoneyInput(
        expenseAmount,
      );

    if (
      !Number.isFinite(
        parsedAmount,
      ) ||
      parsedAmount < 0
    ) {
      setError(
        'Informe um valor de despesa válido.',
      );

      return;
    }

    setIsSavingExpense(true);

    try {
      if (
        editingExpenseId !==
        null
      ) {
        const response =
          await window.kuboAPI
            .updateOperatingExpense({
              id:
                editingExpenseId,

              projectId:
                PROJECT_ID,

              expenseDate,

              category:
                expenseCategory,

              description:
                expenseDescription,

              amount:
                parsedAmount,

              recurrence:
                expenseRecurrence,
            });

        if (
          response.error ||
          !response.expense
        ) {
          setError(
            response.error ??
            'A despesa não foi atualizada.',
          );

          return;
        }

        setSuccessMessage(
          `Despesa "${response.expense.description}" atualizada com sucesso.`,
        );

        resetExpenseForm();

        await loadCosts();

        onDataChanged?.();

        return;
      }

      const response =
        await window.kuboAPI
          .createOperatingExpense({
            projectId:
              PROJECT_ID,

            expenseDate,

            category:
              expenseCategory,

            description:
              expenseDescription,

            amount:
              parsedAmount,

            recurrence:
              expenseRecurrence,
          });

      if (
        response.error ||
        !response.expense
      ) {
        setError(
          response.error ??
          'A despesa não foi cadastrada.',
        );

        return;
      }

      setSuccessMessage(
        `Despesa "${response.expense.description}" cadastrada com sucesso.`,
      );

      resetExpenseForm();

      await loadCosts();

      onDataChanged?.();
    } catch (
      requestError
    ) {
      console.error(
        'Erro ao salvar despesa:',
        requestError,
      );

      setError(
        'Não foi possível salvar a despesa operacional.',
      );
    } finally {
      setIsSavingExpense(false);
    }
  }

  async function deleteProduct(
    product:
      ProductCost,
  ) {
    const confirmed =
      window.confirm(
        `Excluir o custo de ${product.productName} (${product.sku})?`,
      );

    if (!confirmed) {
      return;
    }

    setError(null);
    setSuccessMessage(null);

    setDeletingProductId(
      product.id,
    );

    try {
      const response =
        await window.kuboAPI
          .deleteProductCost({
            id:
              product.id,

            projectId:
              PROJECT_ID,
          });

      if (
        response.error ||
        !response.deleted
      ) {
        setError(
          response.error ??
          'O custo do produto não foi excluído.',
        );

        return;
      }

      if (
        editingProductId ===
        product.id
      ) {
        resetProductForm();
      }

      setSuccessMessage(
        `Custo de ${product.productName} excluído com sucesso.`,
      );

      await loadCosts();

      onDataChanged?.();
    } catch (
      requestError
    ) {
      console.error(
        'Erro ao excluir custo de produto:',
        requestError,
      );

      setError(
        'Não foi possível excluir o custo do produto.',
      );
    } finally {
      setDeletingProductId(
        null,
      );
    }
  }

  async function deleteExpense(
    expense:
      OperatingExpense,
  ) {
    const confirmed =
      window.confirm(
        `Excluir a despesa "${expense.description}" no valor de ${formatCurrency(expense.amount)}?`,
      );

    if (!confirmed) {
      return;
    }

    setError(null);
    setSuccessMessage(null);

    setDeletingExpenseId(
      expense.id,
    );

    try {
      const response =
        await window.kuboAPI
          .deleteOperatingExpense({
            id:
              expense.id,

            projectId:
              PROJECT_ID,
          });

      if (
        response.error ||
        !response.deleted
      ) {
        setError(
          response.error ??
          'A despesa não foi excluída.',
        );

        return;
      }

      if (
        editingExpenseId ===
        expense.id
      ) {
        resetExpenseForm();
      }

      setSuccessMessage(
        `Despesa "${expense.description}" excluída com sucesso.`,
      );

      await loadCosts();

      onDataChanged?.();
    } catch (
      requestError
    ) {
      console.error(
        'Erro ao excluir despesa:',
        requestError,
      );

      setError(
        'Não foi possível excluir a despesa operacional.',
      );
    } finally {
      setDeletingExpenseId(
        null,
      );
    }
  }

  const summary =
    data?.summary ?? {
      activeProductCount: 0,
      totalOperatingExpenses: 0,
      advertisingExpenses: 0,
      taxExpenses: 0,
      inventoryExpenses: 0,
      otherExpenses: 0,
    };

  return (
    <>
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Produtos com custo
            </span>

            <span className="metric-status metric-status-positive" />
          </div>

          <strong className="metric-value">
            {
              summary.activeProductCount
            }
          </strong>

          <span className="metric-description">
            SKUs com custo ativo
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Despesas operacionais
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.totalOperatingExpenses,
            )}
          </strong>

          <span className="metric-description">
            Total cadastrado
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Publicidade
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.advertisingExpenses,
            )}
          </strong>

          <span className="metric-description">
            Investimento em anúncios
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Impostos
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.taxExpenses,
            )}
          </strong>

          <span className="metric-description">
            Tributos cadastrados
          </span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                {editingProductId === null
                  ? 'Cadastro de custos'
                  : 'Edição de custo'}
              </span>

              <h2>
                {editingProductId === null
                  ? 'Custo de produto'
                  : 'Corrigir custo de produto'}
              </h2>
            </div>
          </div>

          <form
            onSubmit={
              handleProductSubmit
            }
            style={{
              display: 'grid',
              gap: '14px',
            }}
          >
            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                SKU
              </span>

              <input
                required
                type="text"
                value={sku}
                placeholder="Ex.: 000005-A"
                onChange={(
                  event,
                ) =>
                  setSku(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Nome do produto
              </span>

              <input
                required
                type="text"
                value={
                  productName
                }
                placeholder="Ex.: QKZ T1 Black"
                onChange={(
                  event,
                ) =>
                  setProductName(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Custo unitário
              </span>

              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={unitCost}
                placeholder="0,00"
                onChange={(
                  event,
                ) =>
                  setUnitCost(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Vigência do custo
              </span>

              <input
                required
                type="date"
                value={
                  effectiveFrom
                }
                onChange={(
                  event,
                ) =>
                  setEffectiveFrom(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Fim da vigencia
              </span>

              <input
                type="date"
                value={
                  effectiveTo
                }
                onChange={(
                  event,
                ) =>
                  setEffectiveTo(
                    event.target.value,
                  )
                }
              />
            </label>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <button
                className="secondary-button"
                type="submit"
                disabled={
                  isSavingProduct
                }
              >
                {isSavingProduct
                  ? 'Salvando...'
                  : editingProductId === null
                    ? 'Cadastrar custo'
                    : 'Salvar alteração'}
              </button>

              {editingProductId !==
                null && (
                <button
                  className="text-button"
                  type="button"
                  disabled={
                    isSavingProduct
                  }
                  onClick={
                    resetProductForm
                  }
                >
                  Cancelar edição
                </button>
              )}
            </div>
          </form>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                {editingExpenseId === null
                  ? 'Cadastro de despesas'
                  : 'Edição de despesa'}
              </span>

              <h2>
                {editingExpenseId === null
                  ? 'Despesa operacional'
                  : 'Corrigir despesa operacional'}
              </h2>
            </div>
          </div>

          <form
            onSubmit={
              handleExpenseSubmit
            }
            style={{
              display: 'grid',
              gap: '14px',
            }}
          >
            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Data
              </span>

              <input
                required
                type="date"
                value={
                  expenseDate
                }
                onChange={(
                  event,
                ) =>
                  setExpenseDate(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Categoria
              </span>

              <select
                value={
                  expenseCategory
                }
                onChange={(
                  event,
                ) =>
                  setExpenseCategory(
                    event.target
                      .value as
                      OperatingExpenseCategory,
                  )
                }
              >
                {expenseCategoryOptions.map(
                  (option) => (
                    <option
                      key={
                        option.value
                      }
                      value={
                        option.value
                      }
                    >
                      {
                        option.label
                      }
                    </option>
                  ),
                )}
              </select>
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Descrição
              </span>

              <input
                required
                type="text"
                value={
                  expenseDescription
                }
                placeholder="Ex.: DAS de junho"
                onChange={(
                  event,
                ) =>
                  setExpenseDescription(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Valor
              </span>

              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={
                  expenseAmount
                }
                placeholder="0,00"
                onChange={(
                  event,
                ) =>
                  setExpenseAmount(
                    event.target.value,
                  )
                }
              />
            </label>

            <label
              style={{
                display: 'grid',
                gap: '6px',
              }}
            >
              <span>
                Recorrência
              </span>

              <select
                value={
                  expenseRecurrence
                }
                onChange={(
                  event,
                ) =>
                  setExpenseRecurrence(
                    event.target
                      .value as
                      OperatingExpenseRecurrence,
                  )
                }
              >
                {recurrenceOptions.map(
                  (option) => (
                    <option
                      key={
                        option.value
                      }
                      value={
                        option.value
                      }
                    >
                      {
                        option.label
                      }
                    </option>
                  ),
                )}
              </select>
            </label>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <button
                className="secondary-button"
                type="submit"
                disabled={
                  isSavingExpense
                }
              >
                {isSavingExpense
                  ? 'Salvando...'
                  : editingExpenseId === null
                    ? 'Cadastrar despesa'
                    : 'Salvar alteração'}
              </button>

              {editingExpenseId !==
                null && (
                <button
                  className="text-button"
                  type="button"
                  disabled={
                    isSavingExpense
                  }
                  onClick={
                    resetExpenseForm
                  }
                >
                  Cancelar edição
                </button>
              )}
            </div>
          </form>
        </article>
      </section>

      {error && (
        <div
          className="development-label"
          role="alert"
          aria-live="polite"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          className="development-label"
          role="status"
          aria-live="polite"
        >
          {successMessage}
        </div>
      )}

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Custos ativos
              </span>

              <h2>
                Produtos cadastrados
              </h2>
            </div>

            <span className="alert-count">
              {
                activeProducts.length
              }
            </span>
          </div>

          {isLoading ? (
            <div className="empty-chart">
              Carregando custos...
            </div>
          ) : activeProducts.length ===
            0 ? (
            <div className="empty-chart">
              <strong>
                Nenhum custo cadastrado
              </strong>

              <p>
                Cadastre o primeiro SKU
                para iniciar os cálculos
                de rentabilidade.
              </p>
            </div>
          ) : (
            <div className="steps-list">
              {activeProducts.map(
                (product) => (
                  <div
                    className="step-item"
                    key={
                      product.id
                    }
                  >
                    <span className="step-number">
                      SKU
                    </span>

                    <span className="step-information">
                      <strong>
                        {
                          product.productName
                        }
                      </strong>

                      <span>
                        {
                          product.sku
                        }
                        {' · '}
                        Vigência:{' '}
                        {formatDate(
                          product.effectiveFrom,
                        )}
                        {
                          product.effectiveTo
                            ? ` a ${formatDate(
                              product.effectiveTo,
                            )}`
                            : ''
                        }
                      </span>
                    </span>

                    <strong>
                      {formatCurrency(
                        product.unitCost,
                      )}
                    </strong>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <button
                        className="text-button"
                        type="button"
                        disabled={
                          deletingProductId ===
                          product.id
                        }
                        onClick={() =>
                          startEditingProduct(
                            product,
                          )
                        }
                      >
                        Editar
                      </button>

                      <button
                        className="text-button"
                        type="button"
                        disabled={
                          deletingProductId ===
                          product.id
                        }
                        onClick={() => {
                          void deleteProduct(
                            product,
                          );
                        }}
                      >
                        {deletingProductId ===
                        product.id
                          ? 'Excluindo...'
                          : 'Excluir'}
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {inactiveProducts.length >
            0 && (
            <div
              className="development-label"
              style={{
                marginTop: '16px',
              }}
            >
              {
                inactiveProducts.length
              }{' '}
              custo(s) histórico(s)
              preservado(s).
            </div>
          )}
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Histórico financeiro
              </span>

              <h2>
                Despesas cadastradas
              </h2>
            </div>

            <span className="alert-count">
              {
                data?.expenses.length ??
                0
              }
            </span>
          </div>

          {!data ||
          data.expenses.length ===
            0 ? (
            <div className="empty-chart">
              <strong>
                Nenhuma despesa cadastrada
              </strong>

              <p>
                Registre impostos,
                publicidade, software,
                fretes e demais gastos.
              </p>
            </div>
          ) : (
            <div className="steps-list">
              {data.expenses.map(
                (expense) => (
                  <div
                    className="step-item"
                    key={
                      expense.id
                    }
                  >
                    <span className="step-number">
                      DE
                    </span>

                    <span className="step-information">
                      <strong>
                        {
                          expense.description
                        }
                      </strong>

                      <span>
                        {getCategoryLabel(
                          expense.category,
                        )}
                        {' · '}
                        {formatDate(
                          expense.expenseDate,
                        )}
                      </span>

                      <span>
                        Recorrência:{' '}
                        {getRecurrenceLabel(
                          expense.recurrence,
                        )}
                      </span>
                    </span>

                    <strong>
                      {formatCurrency(
                        expense.amount,
                      )}
                    </strong>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                      }}
                    >
                      <button
                        className="text-button"
                        type="button"
                        disabled={
                          deletingExpenseId ===
                          expense.id
                        }
                        onClick={() =>
                          startEditingExpense(
                            expense,
                          )
                        }
                      >
                        Editar
                      </button>

                      <button
                        className="text-button"
                        type="button"
                        disabled={
                          deletingExpenseId ===
                          expense.id
                        }
                        onClick={() => {
                          void deleteExpense(
                            expense,
                          );
                        }}
                      >
                        {deletingExpenseId ===
                        expense.id
                          ? 'Excluindo...'
                          : 'Excluir'}
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </article>
      </section>
    </>
  );
}

export default CostsPanel;
