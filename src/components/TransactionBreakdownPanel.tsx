import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import type {
  ShopeeTransactionBreakdownReport,
} from '../shared/transactionBreakdown';

const currencyFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  );

function formatCurrency(
  value: number,
): string {
  return currencyFormatter.format(
    value,
  );
}


function getCategoryAbbreviation(
  categoryId: string,
): string {
  switch (categoryId) {
    case 'order_income':
      return 'RP';

    case 'withdrawal':
      return 'SA';

    case 'ads_payment':
      return 'AN';

    case 'adjustment':
      return 'AJ';

    case 'other':
      return 'OT';

    default:
      return '--';
  }
}

function getMovementStatusClass(
  value: number,
): string {
  if (value > 0) {
    return (
      'metric-status ' +
      'metric-status-positive'
    );
  }

  if (value < 0) {
    return (
      'metric-status ' +
      'metric-status-warning'
    );
  }

  return (
    'metric-status ' +
    'metric-status-neutral'
  );
}

function TransactionBreakdownPanel() {
  const [
    report,
    setReport,
  ] = useState<
    ShopeeTransactionBreakdownReport | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  );

  const loadBreakdown =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .getShopeeTransactionBreakdown();

          if (
            response.error ||
            !response.report
          ) {
            setReport(null);

            setError(
              response.error ??
              'A classificação financeira não retornou informações.',
            );

            return;
          }

          setReport(
            response.report,
          );
        } catch (
          requestError
        ) {
          console.error(
            'Erro ao carregar a classificação financeira:',
            requestError,
          );

          setReport(null);

          setError(
            'Não foi possível carregar a classificação financeira.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [],
    );

  useEffect(
    () => {
      void loadBreakdown();
    },
    [
      loadBreakdown,
    ],
  );

  if (
    isLoading &&
    !report
  ) {
    return (
      <section className="panel">
        <div className="empty-chart">
          <div className="placeholder-icon">
            CL
          </div>

          <strong>
            Classificando movimentações
          </strong>

          <p>
            Separando pedidos, saques,
            anúncios e ajustes.
          </p>
        </div>
      </section>
    );
  }

  if (
    error ||
    !report
  ) {
    return (
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">
              Composição financeira
            </span>

            <h2>
              Não foi possível classificar
              as movimentações
            </h2>
          </div>

          <button
            className="text-button"
            type="button"
            disabled={
              isLoading
            }
            onClick={() => {
              void loadBreakdown();
            }}
          >
            Tentar novamente
          </button>
        </div>

        <div
          className="development-label"
          role="alert"
          aria-live="polite"
        >
          {error ??
            'A classificação financeira não retornou informações.'}
        </div>
      </section>
    );
  }

  const {
    summary,
    categories,
  } = report;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Composição financeira
          </span>

          <h2>
            Origem e destino das
            movimentações
          </h2>
        </div>

        <button
          className="text-button"
          type="button"
          disabled={
            isLoading
          }
          onClick={() => {
            void loadBreakdown();
          }}
        >
          {isLoading
            ? 'Atualizando...'
            : 'Atualizar'}
        </button>
      </div>

      <div className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Renda de pedidos
            </span>

            <span className="metric-status metric-status-positive" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.orderIncome,
            )}
          </strong>

          <span className="metric-description">
            Valores creditados por pedidos
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Estornos de pedidos
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.orderReversals,
            )}
          </strong>

          <span className="metric-description">
            Débitos vinculados a pedidos
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Saques
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.withdrawals,
            )}
          </strong>

          <span className="metric-description">
            Transferências para a conta bancária
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Pagamento de anúncios
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.adsPayments,
            )}
          </strong>

          <span className="metric-description">
            Recargas de Shopee Ads pela carteira
          </span>
        </article>
      </div>

      <div
        className="dashboard-grid"
        style={{
          marginTop: '20px',
        }}
      >
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Indicadores calculados
              </span>

              <h2>
                Resultado da classificação
              </h2>
            </div>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                RP
              </span>

              <span className="step-information">
                <strong>
                  Renda líquida de pedidos
                </strong>

                <span>
                  Créditos de pedidos menos
                  estornos vinculados
                </span>
              </span>

              <strong>
                {formatCurrency(
                  summary.netOrderIncome,
                )}
              </strong>
            </div>

            <div className="step-item">
              <span className="step-number">
                AJ
              </span>

              <span className="step-information">
                <strong>
                  Ajustes líquidos
                </strong>

                <span>
                  Entradas menos saídas de
                  ajustes
                </span>
              </span>

              <strong>
                {formatCurrency(
                  summary.netAdjustments,
                )}
              </strong>
            </div>

            <div className="step-item">
              <span className="step-number">
                GS
              </span>

              <span className="step-information">
                <strong>
                  Recursos gerados antes dos saques
                </strong>

                <span>
                  Pedidos, anúncios, ajustes e
                  outras movimentações
                </span>
              </span>

              <strong>
                {formatCurrency(
                  summary
                    .operationalMovementBeforeWithdrawals,
                )}
              </strong>
            </div>

            <div className="step-item">
              <span className="step-number">
                CT
              </span>

              <span className="step-information">
                <strong>
                  Movimento líquido da carteira
                </strong>

                <span>
                  Entradas menos todas as saídas
                </span>
              </span>

              <strong>
                {formatCurrency(
                  summary.walletNetMovement,
                )}
              </strong>
            </div>
          </div>

          <div
            className="development-label"
            style={{
              marginTop: '16px',
            }}
          >
            Saques são transferências de saldo
            e não representam despesa ou
            prejuízo da operação.
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Categorias identificadas
              </span>

              <h2>
                Movimentações classificadas
              </h2>
            </div>

            <span className="alert-count">
              {
                summary.transactionCount
              }
            </span>
          </div>

          <div className="steps-list">
            {categories.map(
              (category) => (
                <div
                  className="step-item"
                  key={
                    category.id
                  }
                >
                  <span className="step-number">
                    {getCategoryAbbreviation(
                      category.id,
                    )}
                  </span>

                  <span className="step-information">
                    <strong>
                      {category.label}
                    </strong>

                    <span>
                      {category.transactionCount.toLocaleString(
                        'pt-BR',
                      )}{' '}
                      transação(ões)
                    </span>

                    <span>
                      Entradas:{' '}
                      {formatCurrency(
                        category.inflow,
                      )}
                      {' · '}
                      Saídas:{' '}
                      {formatCurrency(
                        category.outflow,
                      )}
                    </span>
                  </span>

                  <span
                    className={
                      getMovementStatusClass(
                        category.netMovement,
                      )
                    }
                  />
                </div>
              ),
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

export default TransactionBreakdownPanel;
