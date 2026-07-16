import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import DailyMovementChart from './DailyMovementChart';

import type {
  DashboardAlert,
  OverviewDashboardReport,
} from '../shared/dashboard';

const PROJECT_ID =
  1;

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
    {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    },
  );

function formatCurrency(
  value: number | null,
): string {
  if (value === null) {
    return 'Não disponível';
  }

  return currencyFormatter.format(
    value,
  );
}

function formatPercentage(
  value:
    number | null,
): string {
  if (value === null) {
    return 'Nao disponivel';
  }

  return new Intl.NumberFormat(
    'pt-BR',
    {
      style:
        'percent',
      minimumFractionDigits:
        1,
      maximumFractionDigits:
        1,
    },
  ).format(value);
}

function createLocalDate(
  value: string,
): Date | null {
  const datePart =
    value.slice(0, 10);

  const match =
    datePart.match(
      /^(\d{4})-(\d{2})-(\d{2})$/,
    );

  if (!match) {
    const parsedDate =
      new Date(value);

    if (
      Number.isNaN(
        parsedDate.getTime(),
      )
    ) {
      return null;
    }

    return parsedDate;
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

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return null;
  }

  return date;
}

function formatDate(
  value: string | null,
): string {
  if (!value) {
    return 'Não disponível';
  }

  const date =
    createLocalDate(value);

  if (!date) {
    return value;
  }

  return dateFormatter.format(
    date,
  );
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

function getAlertStatusLabel(
  alert:
    DashboardAlert,
): string {
  if (alert.status === 'reviewed') {
    return 'Revisado';
  }

  if (alert.severity === 'critical') {
    return 'Critico';
  }

  if (alert.severity === 'warning') {
    return 'Atencao';
  }

  return 'Info';
}

function OverviewDashboardPanel() {
  const [
    report,
    setReport,
  ] = useState<
    OverviewDashboardReport | null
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

  const loadDashboard =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .getOverviewDashboard();

          if (
            response.error ||
            !response.report
          ) {
            setReport(null);

            setError(
              response.error ??
              'O dashboard não retornou informações.',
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
            'Erro ao carregar o dashboard:',
            requestError,
          );

          setReport(null);

          setError(
            'Não foi possível carregar os indicadores do dashboard.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [],
    );

  async function markAlertReviewed(
    alert:
      DashboardAlert,
  ) {
    const response =
      await window.kuboAPI
        .markDashboardAlertReviewed({
          projectId:
            PROJECT_ID,
          alertId:
            alert.id,
          reviewed:
            alert.status !== 'reviewed',
          note:
            alert.status === 'reviewed'
              ? null
              : 'Revisado no dashboard.',
        });

    if (!response.success) {
      setError(
        response.error ??
        'Nao foi possivel revisar o alerta.',
      );

      return;
    }

    await loadDashboard();
  }

  useEffect(
    () => {
      void loadDashboard();
    },
    [
      loadDashboard,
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
            DB
          </div>

          <strong>
            Carregando dashboard
          </strong>

          <p>
            Consultando os indicadores
            financeiros armazenados no
            banco de dados local.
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
              Dashboard financeiro
            </span>

            <h2>
              Não foi possível carregar
              os indicadores
            </h2>
          </div>

          <button
            className="text-button"
            type="button"
            disabled={
              isLoading
            }
            onClick={() => {
              void loadDashboard();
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
            'O dashboard não retornou informações.'}
        </div>
      </section>
    );
  }

  const {
    summary,
  } = report;

  const hasTransactions =
    summary.transactionCount > 0;

  return (
    <>
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Entradas
            </span>

            <span className="metric-status metric-status-positive" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.inflow,
            )}
          </strong>

          <span className="metric-description">
            Valores recebidos no período
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Saídas
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.outflow,
            )}
          </strong>

          <span className="metric-description">
            Valores debitados no período
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Movimento líquido
            </span>

            <span
              className={
                getMovementStatusClass(
                  summary.netMovement,
                )
              }
            />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.netMovement,
            )}
          </strong>

          <span className="metric-description">
            Entradas menos saídas
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Saldo mais recente
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              summary.latestBalance,
            )}
          </strong>

          <span className="metric-description">
            Último saldo identificado
          </span>
        </article>
      </section>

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
              report.operational.grossRevenue,
            )}
          </strong>

          <span className="metric-description">
            {report.operational.orderCount.toLocaleString(
              'pt-BR',
            )}{' '}
            pedido(s)
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Lucro bruto
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {formatCurrency(
              report.operational.grossProfit,
            )}
          </strong>

          <span className="metric-description">
            Margem {formatPercentage(report.operational.margin)}
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Estoque disponivel
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {report.operational.availableStock.toLocaleString(
              'pt-BR',
            )}
          </strong>

          <span className="metric-description">
            Capital {formatCurrency(report.operational.inventoryCapital)}
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Alertas abertos
            </span>

            <span className="metric-status metric-status-warning" />
          </div>

          <strong className="metric-value">
            {report.alerts
              .filter(
                (alert) =>
                  alert.status === 'open',
              )
              .length.toLocaleString('pt-BR')}
          </strong>

          <span className="metric-description">
            Regras operacionais
          </span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Evolução financeira
              </span>

              <h2>
                Entradas e saídas por dia
              </h2>
            </div>

            <button
              className="text-button"
              type="button"
              disabled={
                isLoading
              }
              onClick={() => {
                void loadDashboard();
              }}
            >
              {isLoading
                ? 'Atualizando...'
                : 'Atualizar'}
            </button>
          </div>

          {!hasTransactions ? (
            <div className="empty-chart">
              <div className="placeholder-icon">
                DB
              </div>

              <strong>
                Nenhuma transação salva
              </strong>

              <p>
                Importe e salve um
                relatório para visualizar
                a movimentação financeira.
              </p>
            </div>
          ) : (
            <DailyMovementChart
              movements={
                report.dailyMovements
              }
            />
          )}
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Período analisado
              </span>

              <h2>
                Cobertura dos dados
              </h2>
            </div>

            <span className="alert-count">
              {
                summary.importCount
              }
            </span>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                ARQ
              </span>

              <span className="step-information">
                <strong>
                  Relatórios salvos
                </strong>

                <span>
                  {summary.importCount.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  importação(ões)
                </span>
              </span>

              <span className="step-arrow">
                ✓
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                TR
              </span>

              <span className="step-information">
                <strong>
                  Transações armazenadas
                </strong>

                <span>
                  {summary.transactionCount.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  registro(s)
                </span>
              </span>

              <span className="step-arrow">
                ✓
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                IN
              </span>

              <span className="step-information">
                <strong>
                  Início do período
                </strong>

                <span>
                  {formatDate(
                    summary.periodStart,
                  )}
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                FN
              </span>

              <span className="step-information">
                <strong>
                  Final do período
                </strong>

                <span>
                  {formatDate(
                    summary.periodEnd,
                  )}
                </span>
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                DI
              </span>

              <span className="step-information">
                <strong>
                  Dias com movimentação
                </strong>

                <span>
                  {report.dailyMovements.length.toLocaleString(
                    'pt-BR',
                  )}{' '}
                  dia(s)
                </span>
              </span>

              <span className="step-arrow">
                ✓
              </span>
            </div>
          </div>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Ranking
              </span>

              <h2>
                Produtos por faturamento
              </h2>
            </div>
          </div>

          <div className="steps-list">
            {report.revenueRanking.length === 0 ? (
              <div className="step-item">
                <span className="step-number">
                  --
                </span>

                <span className="step-information">
                  <strong>
                    Sem vendas no periodo
                  </strong>

                  <span>
                    Importe pedidos para gerar o ranking.
                  </span>
                </span>
              </div>
            ) : report.revenueRanking.slice(0, 6).map(
              (item) => (
                <div
                  className="step-item"
                  key={item.key}
                >
                  <span className="step-number">
                    SKU
                  </span>

                  <span className="step-information">
                    <strong>
                      {item.label}
                    </strong>

                    <span>
                      {item.sku ?? 'Sem SKU'} - {formatCurrency(item.value)}
                    </span>
                  </span>
                </div>
              ),
            )}
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Central de alertas
              </span>

              <h2>
                Regras acionadas
              </h2>
            </div>

            <span className="alert-count">
              {report.alerts.length}
            </span>
          </div>

          <div className="steps-list">
            {report.alerts.length === 0 ? (
              <div className="step-item">
                <span className="step-number">
                  OK
                </span>

                <span className="step-information">
                  <strong>
                    Nenhum alerta ativo
                  </strong>

                  <span>
                    As regras avaliadas nao encontraram problemas.
                  </span>
                </span>
              </div>
            ) : report.alerts.map(
              (alert) => (
                <div
                  className="step-item"
                  key={alert.id}
                >
                  <span className="step-number">
                    {getAlertStatusLabel(alert)}
                  </span>

                  <span className="step-information">
                    <strong>
                      {alert.title}
                    </strong>

                    <span>
                      {alert.explanation}
                    </span>

                    <span>
                      Acao: {alert.suggestedAction}
                    </span>
                  </span>

                  <button
                    className="text-button"
                    type="button"
                    onClick={() => {
                      void markAlertReviewed(alert);
                    }}
                  >
                    {alert.status === 'reviewed'
                      ? 'Reabrir'
                      : 'Revisar'}
                  </button>
                </div>
              ),
            )}
          </div>
        </article>
      </section>
    </>
  );
}

export default OverviewDashboardPanel;
