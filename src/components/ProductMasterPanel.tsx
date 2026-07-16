import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type {
  CreateProductRequest,
  ProductLinkIssue,
  ProductMasterItem,
  ProductStatus,
} from '../shared/products';

const PROJECT_ID = 1;

const emptyForm: CreateProductRequest = {
  projectId:
    PROJECT_ID,
  internalSku:
    '',
  name:
    '',
  shortDescription:
    '',
  brand:
    '',
  category:
    '',
  variant:
    '',
  barcode:
    '',
  unitOfMeasure:
    'un',
  weightGrams:
    null,
  lengthCm:
    null,
  widthCm:
    null,
  heightCm:
    null,
  primarySupplier:
    '',
  replenishmentLeadTimeDays:
    0,
  minimumStock:
    0,
  safetyStock:
    0,
  unitsPerBox:
    1,
  referenceStandardCost:
    null,
};

function parseOptionalNumber(
  value:
    string,
): number | null {
  if (!value.trim()) {
    return null;
  }

  const parsed =
    Number(value.replace(',', '.'));

  return Number.isFinite(parsed)
    ? parsed
    : null;
}

function formatCurrency(
  value:
    number | null,
): string {
  if (value === null) {
    return 'Sem referencia';
  }

  return new Intl.NumberFormat(
    'pt-BR',
    {
      style:
        'currency',
      currency:
        'BRL',
    },
  ).format(value);
}

function formatDate(
  value:
    string,
): string {
  return new Intl.DateTimeFormat(
    'pt-BR',
  ).format(new Date(value));
}

function getIssueText(
  issue:
    ProductLinkIssue,
): string {
  return `${issue.marketplace} / ${issue.store} / ${issue.externalSku}: ${issue.message}`;
}

function ProductMasterPanel() {
  const [
    products,
    setProducts,
  ] = useState<ProductMasterItem[]>([]);
  const [
    issues,
    setIssues,
  ] = useState<ProductLinkIssue[]>([]);
  const [
    search,
    setSearch,
  ] = useState('');
  const [
    status,
    setStatus,
  ] = useState<ProductStatus | ''>('');
  const [
    page,
    setPage,
  ] = useState(1);
  const [
    total,
    setTotal,
  ] = useState(0);
  const [
    form,
    setForm,
  ] = useState<CreateProductRequest>(
    emptyForm,
  );
  const [
    isLoading,
    setIsLoading,
  ] = useState(false);
  const [
    isSaving,
    setIsSaving,
  ] = useState(false);
  const [
    updatingProductId,
    setUpdatingProductId,
  ] = useState<number | null>(null);
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const [
    success,
    setSuccess,
  ] = useState<string | null>(null);

  const pageSize = 10;

  const totalPages =
    useMemo(
      () =>
        Math.max(
          1,
          Math.ceil(total / pageSize),
        ),
      [
        total,
      ],
    );

  async function loadProducts() {
    setIsLoading(true);
    setError(null);

    try {
      const [
        productsResponse,
        issuesResponse,
      ] = await Promise.all([
        window.kuboAPI.listProducts({
          projectId:
            PROJECT_ID,
          search:
            search || null,
          status:
            status || null,
          page,
          pageSize,
        }),
        window.kuboAPI.listProductLinkIssues({
          projectId:
            PROJECT_ID,
        }),
      ]);

      if (productsResponse.error) {
        setError(
          productsResponse.error,
        );
      }

      if (issuesResponse.error) {
        setError(
          issuesResponse.error,
        );
      }

      setProducts(
        productsResponse.products,
      );
      setTotal(
        productsResponse.total,
      );
      setIssues(
        issuesResponse.issues,
      );
    } catch (loadError) {
      console.error(
        'Erro ao carregar produtos:',
        loadError,
      );
      setError(
        'Nao foi possivel carregar o cadastro de produtos.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(
    () => {
      void loadProducts();
    },
    [
      page,
      search,
      status,
    ],
  );

  function updateForm(
    field:
      keyof CreateProductRequest,
    value:
      string | number | null,
  ) {
    setForm(
      (currentForm) => ({
        ...currentForm,
        [field]:
          value,
      }),
    );
  }

  async function saveProduct(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response =
        await window.kuboAPI.createProduct(
          form,
        );

      if (
        response.error ||
        !response.product
      ) {
        setError(
          response.error ??
          'Produto nao cadastrado.',
        );
        return;
      }

      setSuccess(
        'Produto cadastrado.',
      );
      setForm(
        emptyForm,
      );
      setPage(1);
      await loadProducts();
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleStatus(
    product:
      ProductMasterItem,
  ) {
    const nextStatus =
      product.status === 'active'
        ? 'inactive'
        : 'active';

    if (
      nextStatus === 'inactive' &&
      !window.confirm(
        `Inativar o produto ${product.internalSku}?`,
      )
    ) {
      return;
    }

    setUpdatingProductId(product.id);
    setError(null);
    setSuccess(null);

    try {
      const response =
        await window.kuboAPI.changeProductStatus({
          projectId:
            PROJECT_ID,
          id:
            product.id,
          status:
            nextStatus,
        });

      if (
        response.error ||
        !response.product
      ) {
        setError(
          response.error ??
          'Status nao alterado.',
        );
        return;
      }

      setSuccess(
        'Status atualizado.',
      );
      await loadProducts();
    } finally {
      setUpdatingProductId(null);
    }
  }

  return (
    <div className="dashboard-content">
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Produtos
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {total.toLocaleString('pt-BR')}
          </strong>
          <span className="metric-description">
            Itens no cadastro mestre
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Problemas de vinculo
            </span>
            <span className="metric-status metric-status-warning" />
          </div>
          <strong className="metric-value">
            {issues.length.toLocaleString('pt-BR')}
          </strong>
          <span className="metric-description">
            SKUs externos para revisao
          </span>
        </article>
      </section>

      {(error || success) && (
        <div
          aria-live="polite"
          className="alert-card"
          role={error ? 'alert' : 'status'}
        >
          {error ?? success}
        </div>
      )}

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Cadastro mestre
              </span>
              <h2>
                Produtos e SKUs internos
              </h2>
            </div>
            <span className="alert-count">
              {isLoading ? '...' : products.length}
            </span>
          </div>

          <div className="controls-grid">
            <label>
              Busca
              <input
                value={search}
                onChange={(event) => {
                  setPage(1);
                  setSearch(event.target.value);
                }}
                placeholder="SKU, nome, marca ou categoria"
              />
            </label>

            <label>
              Status
              <select
                value={status}
                onChange={(event) => {
                  setPage(1);
                  setStatus(
                    event.target.value as ProductStatus | '',
                  );
                }}
              >
                <option value="">
                  Todos
                </option>
                <option value="active">
                  Ativos
                </option>
                <option value="inactive">
                  Inativos
                </option>
              </select>
            </label>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Produto</th>
                  <th>Categoria</th>
                  <th>Reposicao</th>
                  <th>Custo ref.</th>
                  <th>Status</th>
                  <th>Acoes</th>
                </tr>
              </thead>
              <tbody>
                {products.map(
                  (product) => (
                    <tr key={product.id}>
                      <td>{product.internalSku}</td>
                      <td>
                        <strong>{product.name}</strong>
                        <br />
                        {product.brand} / {product.variant}
                      </td>
                      <td>{product.category}</td>
                      <td>
                        {product.replenishmentLeadTimeDays} dias
                        <br />
                        Min. {product.minimumStock} / Seg. {product.safetyStock}
                      </td>
                      <td>
                        {formatCurrency(
                          product.referenceStandardCost,
                        )}
                      </td>
                      <td>
                        <span className="status-badge">
                          {product.status === 'active'
                            ? 'Ativo'
                            : 'Inativo'}
                        </span>
                      </td>
                      <td>
                        <button
                          className="text-button"
                          disabled={updatingProductId === product.id}
                          type="button"
                          onClick={() =>
                            void toggleStatus(product)
                          }
                        >
                          {product.status === 'active'
                            ? (
                              updatingProductId === product.id
                                ? 'Inativando...'
                                : 'Inativar'
                            )
                            : (
                              updatingProductId === product.id
                                ? 'Ativando...'
                                : 'Ativar'
                            )}
                        </button>
                      </td>
                    </tr>
                  ),
                )}

                {products.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      Nenhum produto encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="panel-actions">
            <button
              className="secondary-button"
              type="button"
              disabled={page <= 1}
              onClick={() =>
                setPage(
                  (currentPage) =>
                    Math.max(1, currentPage - 1),
                )
              }
            >
              Anterior
            </button>
            <span className="status-badge">
              Pagina {page} de {totalPages}
            </span>
            <button
              className="secondary-button"
              type="button"
              disabled={page >= totalPages}
              onClick={() =>
                setPage(
                  (currentPage) =>
                    currentPage + 1,
                )
              }
            >
              Proxima
            </button>
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Vinculos
              </span>
              <h2>
                Problemas de SKU externo
              </h2>
            </div>
          </div>

          <div className="steps-list">
            {issues.slice(0, 8).map(
              (issue) => (
                <div
                  className="step-item"
                  key={`${issue.code}-${issue.mappingIds.join('-')}`}
                >
                  <span className="step-number">
                    {issue.severity === 'error'
                      ? '!'
                      : '?'}
                  </span>
                  <span className="step-information">
                    <strong>
                      {issue.code}
                    </strong>
                    <span>
                      {getIssueText(issue)}
                    </span>
                  </span>
                </div>
              ),
            )}

            {issues.length === 0 && (
              <div className="step-item">
                <span className="step-number">
                  OK
                </span>
                <span className="step-information">
                  <strong>
                    Sem pendencias
                  </strong>
                  <span>
                    Nenhum conflito de vinculo encontrado.
                  </span>
                </span>
              </div>
            )}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">
              Novo produto
            </span>
            <h2>
              Cadastro rapido
            </h2>
          </div>
        </div>

        <form onSubmit={saveProduct}>
          <div className="controls-grid">
            <label>
              SKU interno
              <input
                required
                value={form.internalSku}
                onChange={(event) =>
                  updateForm('internalSku', event.target.value)
                }
              />
            </label>
            <label>
              Nome
              <input
                required
                value={form.name}
                onChange={(event) =>
                  updateForm('name', event.target.value)
                }
              />
            </label>
            <label>
              Marca
              <input
                required
                value={form.brand}
                onChange={(event) =>
                  updateForm('brand', event.target.value)
                }
              />
            </label>
            <label>
              Categoria
              <input
                required
                value={form.category}
                onChange={(event) =>
                  updateForm('category', event.target.value)
                }
              />
            </label>
            <label>
              Variante
              <input
                required
                value={form.variant}
                onChange={(event) =>
                  updateForm('variant', event.target.value)
                }
              />
            </label>
            <label>
              Unidade
              <input
                required
                value={form.unitOfMeasure}
                onChange={(event) =>
                  updateForm('unitOfMeasure', event.target.value)
                }
              />
            </label>
            <label>
              Prazo de reposicao
              <input
                min={0}
                type="number"
                value={form.replenishmentLeadTimeDays}
                onChange={(event) =>
                  updateForm(
                    'replenishmentLeadTimeDays',
                    Number(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Estoque minimo
              <input
                min={0}
                step="0.01"
                type="number"
                value={form.minimumStock}
                onChange={(event) =>
                  updateForm(
                    'minimumStock',
                    Number(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Estoque seguranca
              <input
                min={0}
                step="0.01"
                type="number"
                value={form.safetyStock}
                onChange={(event) =>
                  updateForm(
                    'safetyStock',
                    Number(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Quantidade por caixa
              <input
                min={1}
                type="number"
                value={form.unitsPerBox}
                onChange={(event) =>
                  updateForm(
                    'unitsPerBox',
                    Number(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Custo padrao ref.
              <input
                min={0}
                step="0.01"
                type="number"
                value={form.referenceStandardCost ?? ''}
                onChange={(event) =>
                  updateForm(
                    'referenceStandardCost',
                    parseOptionalNumber(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Fornecedor principal
              <input
                value={form.primarySupplier ?? ''}
                onChange={(event) =>
                  updateForm('primarySupplier', event.target.value)
                }
              />
            </label>
          </div>

          <div className="panel-actions">
            <button
              className="primary-button"
              type="submit"
              disabled={isSaving}
            >
              {isSaving
                ? 'Salvando...'
                : 'Cadastrar produto'}
            </button>
            <span className="status-badge">
              Atualizado em {formatDate(new Date().toISOString())}
            </span>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ProductMasterPanel;
