import {
  FormEvent,
  useEffect,
  useState,
} from 'react';

import type {
  PurchaseOrder,
  Supplier,
} from '../shared/purchasing';
import type {
  ProductMasterItem,
} from '../shared/products';

const PROJECT_ID = 1;

function formatCurrency(
  value:
    number,
  currency:
    string,
): string {
  return new Intl.NumberFormat(
    'pt-BR',
    {
      style:
        'currency',
      currency:
        currency === 'USD'
          ? 'USD'
          : 'BRL',
    },
  ).format(value);
}

function PurchasingPanel() {
  const [
    suppliers,
    setSuppliers,
  ] = useState<Supplier[]>([]);
  const [
    orders,
    setOrders,
  ] = useState<PurchaseOrder[]>([]);
  const [
    products,
    setProducts,
  ] = useState<ProductMasterItem[]>([]);
  const [
    supplierName,
    setSupplierName,
  ] = useState('');
  const [
    supplierCurrency,
    setSupplierCurrency,
  ] = useState('BRL');
  const [
    selectedSupplierId,
    setSelectedSupplierId,
  ] = useState<number | null>(null);
  const [
    selectedProductId,
    setSelectedProductId,
  ] = useState<number | null>(null);
  const [
    quantity,
    setQuantity,
  ] = useState('1');
  const [
    unitCost,
    setUnitCost,
  ] = useState('1');
  const [
    error,
    setError,
  ] = useState<string | null>(null);
  const [
    success,
    setSuccess,
  ] = useState<string | null>(null);

  async function loadData() {
    const [
      supplierResponse,
      orderResponse,
      productResponse,
    ] = await Promise.all([
      window.kuboAPI.listSuppliers({
        projectId:
          PROJECT_ID,
      }),
      window.kuboAPI.listPurchaseOrders({
        projectId:
          PROJECT_ID,
      }),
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
    ]);

    setSuppliers(supplierResponse.suppliers);
    setOrders(orderResponse.purchaseOrders);
    setProducts(productResponse.products);

    if (
      selectedSupplierId === null &&
      supplierResponse.suppliers.length > 0
    ) {
      setSelectedSupplierId(supplierResponse.suppliers[0].id);
    }

    if (
      selectedProductId === null &&
      productResponse.products.length > 0
    ) {
      setSelectedProductId(productResponse.products[0].id);
    }

    setError(
      supplierResponse.error ??
      orderResponse.error ??
      productResponse.error ??
      null,
    );
  }

  useEffect(
    () => {
      void loadData();
    },
    [],
  );

  async function saveSupplier(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const response =
      await window.kuboAPI.createSupplier({
        projectId:
          PROJECT_ID,
        name:
          supplierName,
        country:
          'BR',
        currency:
          supplierCurrency,
        averageLeadTimeDays:
          0,
        minimumOrderQuantity:
          0,
      });

    if (
      response.error ||
      !response.supplier
    ) {
      setError(
        response.error ??
        'Fornecedor nao cadastrado.',
      );
      return;
    }

    setSupplierName('');
    setSuccess('Fornecedor cadastrado.');
    await loadData();
  }

  async function saveOrder(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (
      selectedSupplierId === null ||
      selectedProductId === null
    ) {
      setError(
        'Cadastre fornecedor e produto antes de criar pedido.',
      );
      return;
    }

    const supplier =
      suppliers.find(
        (candidate) =>
          candidate.id === selectedSupplierId,
      );

    const response =
      await window.kuboAPI.createPurchaseOrder({
        projectId:
          PROJECT_ID,
        internalNumber:
          `PO-${Date.now()}`,
        supplierId:
          selectedSupplierId,
        currency:
          supplier?.currency ?? 'BRL',
        exchangeRate:
          1,
        orderDate:
          new Date().toISOString().slice(0, 10),
        status:
          'draft',
        allocationMethod:
          'manual_por_item',
        items: [
          {
            productId:
              selectedProductId,
            quantity:
              Number(quantity),
            unitCost:
              Number(unitCost),
          },
        ],
      });

    if (
      response.error ||
      !response.purchaseOrder
    ) {
      setError(
        response.error ??
        'Pedido nao cadastrado.',
      );
      return;
    }

    setSuccess('Pedido de compra cadastrado.');
    await loadData();
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Compras
          </span>
          <h2>
            Fornecedores e pedidos
          </h2>
        </div>
        <span className="alert-count">
          {orders.length}
        </span>
      </div>

      {(error || success) && (
        <div className="alert-card">
          {error ?? success}
        </div>
      )}

      <section className="dashboard-grid">
        <form
          className="purchase-form-section"
          onSubmit={saveSupplier}
        >
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Fornecedor
              </span>
              <h2>
                Cadastro rapido
              </h2>
            </div>
          </div>
          <div className="controls-grid">
            <label>
              Nome
              <input
                required
                value={supplierName}
                onChange={(event) =>
                  setSupplierName(event.target.value)
                }
              />
            </label>
            <label>
              Moeda
              <select
                value={supplierCurrency}
                onChange={(event) =>
                  setSupplierCurrency(event.target.value)
                }
              >
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
              </select>
            </label>
          </div>
          <div className="panel-actions">
            <button
              className="secondary-button"
              type="submit"
            >
              Cadastrar fornecedor
            </button>
          </div>
        </form>

        <form
          className="purchase-form-section"
          onSubmit={saveOrder}
        >
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Pedido
              </span>
              <h2>
                Compra planejada
              </h2>
            </div>
          </div>
          <div className="controls-grid">
            <label>
              Fornecedor
              <select
                value={selectedSupplierId ?? ''}
                onChange={(event) =>
                  setSelectedSupplierId(Number(event.target.value))
                }
              >
                {suppliers.map(
                  (supplier) => (
                    <option
                      key={supplier.id}
                      value={supplier.id}
                    >
                      {supplier.name}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>
              Produto
              <select
                value={selectedProductId ?? ''}
                onChange={(event) =>
                  setSelectedProductId(Number(event.target.value))
                }
              >
                {products.map(
                  (product) => (
                    <option
                      key={product.id}
                      value={product.id}
                    >
                      {product.internalSku}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>
              Quantidade
              <input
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
              Custo unitario
              <input
                min="0"
                step="0.01"
                type="number"
                value={unitCost}
                onChange={(event) =>
                  setUnitCost(event.target.value)
                }
              />
            </label>
          </div>
          <div className="panel-actions">
            <button
              className="primary-button"
              type="submit"
            >
              Criar pedido
            </button>
          </div>
        </form>
      </section>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Numero</th>
              <th>Fornecedor</th>
              <th>Status</th>
              <th>Itens</th>
              <th>Total estimado</th>
            </tr>
          </thead>
          <tbody>
            {orders.map(
              (order) => (
                <tr key={order.id}>
                  <td>{order.internalNumber}</td>
                  <td>{order.supplierName}</td>
                  <td>{order.status}</td>
                  <td>{order.items.length}</td>
                  <td>
                    {formatCurrency(
                      order.items.reduce(
                        (total, item) =>
                          total + item.totalCost,
                        0,
                      ),
                      order.currency,
                    )}
                  </td>
                </tr>
              ),
            )}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5}>
                  Nenhum pedido de compra cadastrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default PurchasingPanel;
