import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import type {
  ProfitabilityRankingItem,
  ProfitabilityReport,
} from '../shared/profitability';

const currencyFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'currency',
      currency: 'BRL',
    },
  );

const percentFormatter =
  new Intl.NumberFormat(
    'pt-BR',
    {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    },
  );

function formatCurrency(
  value:
    number | null,
): string {
  if (
    value === null
  ) {
    return 'Cálculo indisponível';
  }

  return currencyFormatter.format(
    value,
  );
}

function formatPercent(
  value:
    number | null,
): string {
  if (
    value === null
  ) {
    return 'Cálculo indisponível';
  }

  return percentFormatter.format(
    value,
  );
}

function getCostStatusLabel(
  status:
    ProfitabilityRankingItem['costStatus'],
): string {
  switch (status) {
    case 'complete':
      return 'Custo cadastrado';
    case 'missing':
      return 'Custo não cadastrado';
    case 'no_effective_cost':
      return 'Custo sem vigência';
    case 'partial':
      return 'Cobertura parcial';
    default:
      return 'Cálculo indisponível';
  }
}

function RankingList({
  title,
  items,
  valueLabel,
  getValue,
}: {
  title:
    string;
  items:
    ProfitabilityRankingItem[];
  valueLabel:
    string;
  getValue:
    (item: ProfitabilityRankingItem) => string;
}) {
  return (
    <article className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Rentabilidade
          </span>

          <h2>
            {title}
          </h2>
        </div>
      </div>

      <div className="steps-list">
        {items.length === 0 ? (
          <div className="step-item">
            <span className="step-number">
              -
            </span>

            <span className="step-information">
              <strong>
                Sem dados no período
              </strong>

              <span>
                Importe pedidos e cadastre
                custos para preencher este
                ranking.
              </span>
            </span>
          </div>
        ) : (
          items.map(
            (item) => (
              <div
                className="step-item"
                key={item.key}
              >
                <span className="step-number">
                  {item.sku ??
                    'SKU'}
                </span>

                <span className="step-information">
                  <strong>
                    {item.productName}
                  </strong>

                  <span>
                    {valueLabel}:{' '}
                    {getValue(
                      item,
                    )}
                  </span>

                  <span>
                    Status:{' '}
                    {getCostStatusLabel(
                      item.costStatus,
                    )}
                  </span>
                </span>
              </div>
            ),
          )
        )}
      </div>
    </article>
  );
}

interface ProfitabilityPanelProps {
  refreshKey?:
    number;
  onRefreshed?:
    () => void;
}

function ProfitabilityPanel({
  refreshKey = 0,
  onRefreshed,
}: ProfitabilityPanelProps) {
  const [
    report,
    setReport,
  ] = useState<
    ProfitabilityReport | null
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

  const loadProfitability =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .getShopeeProfitability({
                projectId:
                  1,
              });

          if (
            response.error ||
            !response.report
          ) {
            setReport(null);
            setError(
              response.error ??
              'A consulta de rentabilidade não retornou dados.',
            );
            return;
          }

          setReport(
            response.report,
          );
          onRefreshed?.();
        } catch (requestError) {
          console.error(
            'Erro ao carregar rentabilidade:',
            requestError,
          );

          setReport(null);
          setError(
            'Não foi possível carregar a rentabilidade.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [
        onRefreshed,
      ],
    );

  useEffect(
    () => {
      void loadProfitability();
    },
    [
      loadProfitability,
      refreshKey,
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
            RE
          </div>

          <strong>
            Carregando rentabilidade
          </strong>

          <p>
            Consultando pedidos, custos e
            taxas armazenados no banco
            local.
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
              Rentabilidade
            </span>

            <h2>
              Indicadores indisponíveis
            </h2>
          </div>

          <button
            className="text-button"
            type="button"
            disabled={isLoading}
            onClick={() => {
              void loadProfitability();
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
            'A rentabilidade não retornou informações.'}
        </div>
      </section>
    );
  }

  const {
    summary,
    operational,
  } = report;

  return (
    <>
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Faturamento bruto
            </span>
            <span className="metric-status metric-status-positive" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.grossRevenue,
            )}
          </strong>
          <span className="metric-description">
            Soma dos produtos vendidos,
            sem saldo da carteira
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Receita líquida
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.netRevenue,
            )}
          </strong>
          <span className="metric-description">
            Faturamento menos taxas da
            Shopee
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Taxas totais
            </span>
            <span className="metric-status metric-status-warning" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.totalFees,
            )}
          </strong>
          <span className="metric-description">
            Transação, comissão e serviço
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Custo total
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.totalProductCost,
            )}
          </strong>
          <span className="metric-description">
            Custo conhecido:{' '}
            {formatCurrency(
              summary.knownProductCost,
            )}
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Lucro de contribuição
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.contributionProfit,
            )}
          </strong>
          <span className="metric-description">
            Receita líquida menos custo de
            mercadoria
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Margem média
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatPercent(
              summary.contributionMargin,
            )}
          </strong>
          <span className="metric-description">
            Ponderada pelo faturamento
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Ticket médio
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatCurrency(
              summary.averageTicket,
            )}
          </strong>
          <span className="metric-description">
            Pedidos com faturamento
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Cobertura de custos
            </span>
            <span className="metric-status metric-status-neutral" />
          </div>
          <strong className="metric-value">
            {formatPercent(
              summary.costCoverage,
            )}
          </strong>
          <span className="metric-description">
            Faturamento com custo vigente
          </span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Pedidos
              </span>

              <h2>
                Eventos operacionais
              </h2>
            </div>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                PD
              </span>
              <span className="step-information">
                <strong>
                  Pedidos analisados
                </strong>
                <span>
                  {operational.orderCount.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  pedido(s)
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                IT
              </span>
              <span className="step-information">
                <strong>
                  Itens vendidos
                </strong>
                <span>
                  {operational.soldQuantity.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  unidade(s)
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                DV
              </span>
              <span className="step-information">
                <strong>
                  Devoluções e reembolsos
                </strong>
                <span>
                  {operational.returnRefundOrders.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  pedido(s),{' '}
                  {operational.returnedQuantity.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  unidade(s)
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                CA
              </span>
              <span className="step-information">
                <strong>
                  Pedidos cancelados
                </strong>
                <span>
                  {operational.cancelledOrders.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  pedido(s) fora do
                  faturamento
                </span>
              </span>
            </div>
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Custos
              </span>

              <h2>
                Produtos sem cobertura
              </h2>
            </div>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                NC
              </span>
              <span className="step-information">
                <strong>
                  Produtos sem custo cadastrado
                </strong>
                <span>
                  {report.missingCostItems.length.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  item(ns)
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                VG
              </span>
              <span className="step-information">
                <strong>
                  Produtos sem custo vigente
                </strong>
                <span>
                  {report.noEffectiveCostItems.length.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  item(ns)
                </span>
              </span>
            </div>
          </div>
        </article>
      </section>

      <section className="dashboard-grid">
        <RankingList
          title="Produtos mais vendidos"
          items={report.topSellingProducts}
          valueLabel="Quantidade"
          getValue={(item) =>
            item.soldQuantity.toLocaleString(
              'pt-BR',
            )
          }
        />

        <RankingList
          title="Maior faturamento"
          items={report.topRevenueProducts}
          valueLabel="Faturamento"
          getValue={(item) =>
            formatCurrency(
              item.grossRevenue,
            )
          }
        />

        <RankingList
          title="Maior lucro"
          items={report.topProfitProducts}
          valueLabel="Lucro"
          getValue={(item) =>
            formatCurrency(
              item.contributionProfit,
            )
          }
        />

        <RankingList
          title="Margem negativa"
          items={report.negativeMarginProducts}
          valueLabel="Margem"
          getValue={(item) =>
            formatPercent(
              item.contributionMargin,
            )
          }
        />
      </section>
    </>
  );
}

export default ProfitabilityPanel;
