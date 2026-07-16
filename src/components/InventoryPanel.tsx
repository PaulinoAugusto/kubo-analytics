import {
  FormEvent,
  useEffect,
  useState,
} from 'react';

import type {
  InventoryBalance,
  InventoryMovement,
  InventoryMovementType,
} from '../shared/inventory';
import type {
  ProductMasterItem,
} from '../shared/products';

const PROJECT_ID = 1;

const movementTypes: Array<{
  value: InventoryMovementType;
  label: string;
}> = [
  {
    value:
      'initial_stock',
    label:
      'Estoque inicial',
  },
  {
    value:
      'purchase_in',
    label:
      'Entrada de compra',
  },
  {
    value:
      'sale_out',
    label:
      'Saida de venda',
  },
  {
    value:
      'adjustment_in',
    label:
      'Ajuste positivo',
  },
  {
    value:
      'adjustment_out',
    label:
      'Ajuste negativo',
  },
  {
    value:
      'reserve',
    label:
      'Reserva',
  },
  {
    value:
      'release_reserve',
    label:
      'Liberar reserva',
  },
];

function formatQuantity(
  value:
    number,
): string {
  return new Intl.NumberFormat(
    'pt-BR',
    {
      maximumFractionDigits:
        3,
    },
  ).format(value);
}

function formatDate(
  value:
    string,
): string {
  return new Intl.DateTimeFormat(
    'pt-BR',
    {
      dateStyle:
        'short',
      timeStyle:
        'short',
    },
  ).format(new Date(value));
}

function InventoryPanel() {
  const [
    products,
    setProducts,
  ] = useState<ProductMasterItem[]>([]);
  const [
    balances,
    setBalances,
  ] = useState<InventoryBalance[]>([]);
  const [
    movements,
    setMovements,
  ] = useState<InventoryMovement[]>([]);
  const [
    locationName,
    setLocationName,
  ] = useState('Principal');
  const [
    locationId,
    setLocationId,
  ] = useState<number | null>(null);
  const [
    productId,
    setProductId,
  ] = useState<number | null>(null);
  const [
    movementType,
    setMovementType,
  ] = useState<InventoryMovementType>(
    'initial_stock',
  );
  const [
    quantity,
    setQuantity,
  ] = useState('1');
  const [
    note,
    setNote,
  ] = useState('');
  const [
    allowNegativeStock,
    setAllowNegativeStock,
  ] = useState(false);
  const [
    isLoading,
    setIsLoading,
  ] = useState(false);
  const [
    isSavingLocation,
    setIsSavingLocation,
  ] = useState(false);
  const [
    isSavingMovement,
    setIsSavingMovement,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const [
    success,
    setSuccess,
  ] = useState<string | null>(null);

  async function loadInventory() {
    setIsLoading(true);
    setError(null);

    try {
      const [
        productResponse,
        balanceResponse,
        movementResponse,
      ] = await Promise.all([
        window.kuboAPI.listProducts({
          projectId:
            PROJECT_ID,
          status:
            'active',
          page:
            1,
          pageSize:
            100,
        }),
        window.kuboAPI.listInventoryBalances({
          projectId:
            PROJECT_ID,
          page:
            1,
          pageSize:
            50,
        }),
        window.kuboAPI.listInventoryMovements({
          projectId:
            PROJECT_ID,
          page:
            1,
          pageSize:
            20,
        }),
      ]);

      if (
        productResponse.error ||
        balanceResponse.error ||
        movementResponse.error
      ) {
        setError(
          productResponse.error ??
          balanceResponse.error ??
          movementResponse.error ??
          null,
        );
      }

      setProducts(productResponse.products);
      setBalances(balanceResponse.balances);
      setMovements(movementResponse.movements);

      if (
        productId === null &&
        productResponse.products.length > 0
      ) {
        setProductId(productResponse.products[0].id);
      }
    } catch (loadError) {
      console.error(
        'Erro ao carregar estoque:',
        loadError,
      );
      setError(
        'Nao foi possivel carregar o estoque.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(
    () => {
      void loadInventory();
    },
    [],
  );

  async function createLocation(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setIsSavingLocation(true);
    setError(null);
    setSuccess(null);

    try {
      const response =
        await window.kuboAPI.createInventoryLocation({
          projectId:
            PROJECT_ID,
          name:
            locationName,
        });

      if (
        response.error ||
        !response.location
      ) {
        setError(
          response.error ??
          'Local nao cadastrado.',
        );
        return;
      }

      setLocationId(response.location.id);
      setSuccess(
        'Local de estoque cadastrado.',
      );
    } finally {
      setIsSavingLocation(false);
    }
  }

  async function createMovement(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (
      productId === null ||
      locationId === null
    ) {
      setError(
        'Cadastre um local e selecione um produto antes de movimentar.',
      );
      return;
    }

    const parsedQuantity =
      Number(quantity.replace(',', '.'));

    if (
      allowNegativeStock &&
      !window.confirm(
        'Registrar esta movimentacao permitindo estoque negativo?',
      )
    ) {
      return;
    }

    setIsSavingMovement(true);

    try {
      const response =
        await window.kuboAPI.createInventoryMovement({
          projectId:
            PROJECT_ID,
          productId,
          locationId,
          movementType,
          quantity:
            parsedQuantity,
          occurredAt:
            new Date().toISOString(),
          note:
            note || null,
          technicalOrigin:
            'manual',
          auditOperation:
            'manual_inventory_adjustment',
          allowNegativeStock,
        });

      if (
        response.error ||
        !response.movement
      ) {
        setError(
          response.error ??
          'Movimentacao nao registrada.',
        );
        return;
      }

      setSuccess(
        response.warning ??
        'Movimentacao registrada.',
      );
      setNote('');
      await loadInventory();
    } finally {
      setIsSavingMovement(false);
    }
  }

  return (
    <>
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
                Saldos
              </span>
              <h2>
                Estoque por produto e local
              </h2>
            </div>
            <span className="alert-count">
              {isLoading ? '...' : balances.length}
            </span>
          </div>

          <div className="table-scroll">
            <table
              aria-label="Saldos de estoque"
              className="data-table"
            >
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Produto</th>
                  <th>Local</th>
                  <th>Fisico</th>
                  <th>Reservado</th>
                  <th>Disponivel</th>
                </tr>
              </thead>
              <tbody>
                {balances.map(
                  (balance) => (
                    <tr
                      key={`${balance.productId}-${balance.locationId}`}
                    >
                      <td>{balance.internalSku}</td>
                      <td>{balance.productName}</td>
                      <td>{balance.locationName}</td>
                      <td>{formatQuantity(balance.physicalQuantity)}</td>
                      <td>{formatQuantity(balance.reservedQuantity)}</td>
                      <td>{formatQuantity(balance.availableQuantity)}</td>
                    </tr>
                  ),
                )}
                {balances.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      Nenhuma movimentacao registrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Registro manual
              </span>
              <h2>
                Local e movimentacao
              </h2>
            </div>
          </div>

          <form
            className="controls-grid"
            onSubmit={createLocation}
          >
            <label>
              Local
              <input
                disabled={isSavingLocation}
                value={locationName}
                onChange={(event) =>
                  setLocationName(event.target.value)
                }
              />
            </label>
            <button
              className="secondary-button"
              disabled={isSavingLocation}
              type="submit"
            >
              {isSavingLocation
                ? 'Salvando...'
                : 'Usar local'}
            </button>
          </form>

          <form onSubmit={createMovement}>
            <div className="controls-grid">
              <label>
                Produto
                <select
                  disabled={products.length === 0}
                  value={productId ?? ''}
                  onChange={(event) =>
                    setProductId(Number(event.target.value))
                  }
                >
                  {products.map(
                    (product) => (
                      <option
                        key={product.id}
                        value={product.id}
                      >
                        {product.internalSku} - {product.name}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label>
                Tipo
                <select
                  value={movementType}
                  onChange={(event) =>
                    setMovementType(
                      event.target.value as InventoryMovementType,
                    )
                  }
                >
                  {movementTypes.map(
                    (type) => (
                      <option
                        key={type.value}
                        value={type.value}
                      >
                        {type.label}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <label>
                Quantidade
                <input
                  disabled={isSavingMovement}
                  min="0.0001"
                  step="0.0001"
                  type="number"
                  value={quantity}
                  onChange={(event) =>
                    setQuantity(event.target.value)
                  }
                />
              </label>

              <label>
                Observacao
                <input
                  disabled={isSavingMovement}
                  value={note}
                  onChange={(event) =>
                    setNote(event.target.value)
                  }
                />
              </label>
            </div>

            <label className="checkbox-line">
              <input
                checked={allowNegativeStock}
                disabled={isSavingMovement}
                type="checkbox"
                onChange={(event) =>
                  setAllowNegativeStock(event.target.checked)
                }
              />
              Permitir estoque negativo com alerta
            </label>

            <div className="panel-actions">
              <button
                className="primary-button"
                disabled={
                  isSavingMovement ||
                  productId === null ||
                  locationId === null
                }
                type="submit"
              >
                {isSavingMovement
                  ? 'Registrando...'
                  : 'Registrar movimento'}
              </button>
            </div>
          </form>
        </article>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">
              Auditoria
            </span>
            <h2>
              Ultimas movimentacoes
            </h2>
          </div>
        </div>

        <div className="table-scroll">
          <table
            aria-label="Ultimas movimentacoes auditadas"
            className="data-table"
          >
            <thead>
              <tr>
                <th>Data</th>
                <th>SKU</th>
                <th>Tipo</th>
                <th>Qtd.</th>
                <th>Fisico</th>
                <th>Reservado</th>
                <th>Origem</th>
              </tr>
            </thead>
            <tbody>
              {movements.map(
                (movement) => (
                  <tr key={movement.id}>
                    <td>{formatDate(movement.occurredAt)}</td>
                    <td>{movement.internalSku}</td>
                    <td>{movement.movementType}</td>
                    <td>{formatQuantity(movement.quantity)}</td>
                    <td>{formatQuantity(movement.physicalDelta)}</td>
                    <td>{formatQuantity(movement.reservedDelta)}</td>
                    <td>{movement.technicalOrigin}</td>
                  </tr>
                ),
              )}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    Nenhuma movimentacao encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default InventoryPanel;
