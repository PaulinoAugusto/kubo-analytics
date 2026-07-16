import {
  useEffect,
  useState,
} from 'react';

import type {
  ReplenishmentItem,
} from '../shared/replenishment';

const PROJECT_ID = 1;

function formatNumber(
  value:
    number | null,
): string {
  if (value === null) {
    return 'Indisponivel';
  }

  return new Intl.NumberFormat(
    'pt-BR',
    {
      maximumFractionDigits:
        2,
    },
  ).format(value);
}

function formatCurrency(
  value:
    number,
): string {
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

function getPriority(
  item:
    ReplenishmentItem,
): string {
  if (
    item.alerts.some(
      (alert) =>
        alert.severity === 'critical',
    )
  ) {
    return 'Critica';
  }

  if (
    item.alerts.some(
      (alert) =>
        alert.severity === 'warning',
    )
  ) {
    return 'Atencao';
  }

  return 'Normal';
}

function ReplenishmentPanel() {
  const [
    items,
    setItems,
  ] = useState<ReplenishmentItem[]>([]);
  const [
    periodDays,
    setPeriodDays,
  ] = useState(30);
  const [
    totalCapital,
    setTotalCapital,
  ] = useState(0);
  const [
    isLoading,
    setIsLoading,
  ] = useState(false);
  const [
    error,
    setError,
  ] = useState<string | null>(null);

  async function loadPlan() {
    setIsLoading(true);
    setError(null);

    try {
      const response =
        await window.kuboAPI.getReplenishmentPlan({
          projectId:
            PROJECT_ID,
          periodDays,
          roundToBox:
            true,
        });

      if (response.error) {
        setError(response.error);
      }

      setItems(
        response.items.sort(
          (left, right) =>
            right.alerts.length -
            left.alerts.length,
        ),
      );
      setTotalCapital(
        response.totalRequiredCapital,
      );
    } catch (loadError) {
      console.error(
        'Erro ao calcular reposicao:',
        loadError,
      );
      setError(
        'Nao foi possivel calcular a reposicao.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(
    () => {
      void loadPlan();
    },
    [
      periodDays,
    ],
  );

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Reposicao
          </span>
          <h2>
            Cobertura e risco de ruptura
          </h2>
        </div>
        <span className="alert-count">
          {isLoading ? '...' : items.length}
        </span>
      </div>

      {error && (
        <div className="alert-card">
          {error}
        </div>
      )}

      <div className="controls-grid">
        <label>
          Periodo de media
          <input
            min={1}
            type="number"
            value={periodDays}
            onChange={(event) =>
              setPeriodDays(
                Number(event.target.value),
              )
            }
          />
        </label>
        <div className="metric-card">
          <div className="metric-card-header">
            <span>
              Capital sugerido
            </span>
            <span className="metric-status metric-status-warning" />
          </div>
          <strong className="metric-value">
            {formatCurrency(totalCapital)}
          </strong>
          <span className="metric-description">
            Soma dos produtos com custo conhecido
          </span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Prioridade</th>
              <th>SKU</th>
              <th>Disponivel</th>
              <th>Media/dia</th>
              <th>Cobertura</th>
              <th>Ponto pedido</th>
              <th>Sugestao</th>
              <th>Metodo</th>
            </tr>
          </thead>
          <tbody>
            {items.map(
              (item) => (
                <tr key={item.productId}>
                  <td>{getPriority(item)}</td>
                  <td>
                    <strong>{item.internalSku}</strong>
                    <br />
                    {item.productName}
                  </td>
                  <td>{formatNumber(item.availableStock)}</td>
                  <td>{formatNumber(item.dailyAverageSales)}</td>
                  <td>
                    {formatNumber(item.coverageDays)} dias
                    <br />
                    {item.estimatedStockoutDate ?? 'Sem previsao'}
                  </td>
                  <td>{formatNumber(item.reorderPoint)}</td>
                  <td>
                    {formatNumber(item.suggestedPurchaseQuantity)}
                    <br />
                    {item.requiredCapital === null
                      ? 'Capital indisponivel'
                      : formatCurrency(item.requiredCapital)}
                  </td>
                  <td>
                    {item.method}
                    <br />
                    {item.alerts.slice(0, 2).map(
                      (alert) => alert.code,
                    ).join(', ')}
                  </td>
                </tr>
              ),
            )}

            {items.length === 0 && (
              <tr>
                <td colSpan={8}>
                  Nenhum produto ativo com dados de estoque.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ReplenishmentPanel;
