import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type {
  OverviewDailyMovement,
  OverviewDashboardReport,
} from '../shared/dashboard';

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

const compactDateFormatter =
  new Intl.DateTimeFormat(
    'pt-BR',
    {
      day: '2-digit',
      month: '2-digit',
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

function formatCompactDate(
  value: string,
): string {
  const date =
    createLocalDate(value);

  if (!date) {
    return value;
  }

  return compactDateFormatter.format(
    date,
  );
}

function calculateBarWidth(
  value: number,
  maximumValue: number,
): string {
  if (
    maximumValue <= 0 ||
    value <= 0
  ) {
    return '0%';
  }

  const percentage =
    Math.max(
      1,
      Math.min(
        100,
        (
          Math.abs(value) /
          maximumValue
        ) * 100,
      ),
    );

  return `${percentage}%`;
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

  useEffect(
    () => {
      void loadDashboard();
    },
    [
      loadDashboard,
    ],
  );

  const maximumDailyValue =
    useMemo(
      () => {
        if (
          !report ||
          report.dailyMovements
            .length === 0
        ) {
          return 0;
        }

        return Math.max(
          ...report.dailyMovements.flatMap(
            (movement) => [
              Math.abs(
                movement.inflow,
              ),

              Math.abs(
                movement.outflow,
              ),
            ],
          ),
        );
      },
      [
        report,
      ],
    );

  const dailyMovements =
    useMemo(
      () => {
        if (!report) {
          return [];
        }

        return [
          ...report.dailyMovements,
        ].reverse();
      },
      [
        report,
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

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Evolução financeira
              </span>

              <h2>
                Movimentação diária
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
            <div className="steps-list">
              {dailyMovements.map(
                (
                  movement:
                    OverviewDailyMovement,
                ) => (
                  <div
                    className="step-item"
                    key={
                      movement.date
                    }
                  >
                    <span className="step-number">
                      {formatCompactDate(
                        movement.date,
                      )}
                    </span>

                    <span className="step-information">
                      <strong>
                        {movement.transactionCount.toLocaleString(
                          'pt-BR',
                        )}{' '}
                        transação(ões)
                      </strong>

                      <span>
                        Entradas:{' '}
                        {formatCurrency(
                          movement.inflow,
                        )}
                      </span>

                      <div
                        style={{
                          width: '100%',
                          height: '7px',
                          borderRadius:
                            '999px',
                          overflow:
                            'hidden',
                          background:
                            'rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div
                          style={{
                            width:
                              calculateBarWidth(
                                movement.inflow,
                                maximumDailyValue,
                              ),

                            height:
                              '100%',

                            borderRadius:
                              '999px',

                            background:
                              '#00aeef',
                          }}
                        />
                      </div>

                      <span>
                        Saídas:{' '}
                        {formatCurrency(
                          movement.outflow,
                        )}
                      </span>

                      <div
                        style={{
                          width: '100%',
                          height: '7px',
                          borderRadius:
                            '999px',
                          overflow:
                            'hidden',
                          background:
                            'rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div
                          style={{
                            width:
                              calculateBarWidth(
                                movement.outflow,
                                maximumDailyValue,
                              ),

                            height:
                              '100%',

                            borderRadius:
                              '999px',

                            background:
                              '#f59e0b',
                          }}
                        />
                      </div>

                      <span>
                        Movimento líquido:{' '}
                        {formatCurrency(
                          movement.netMovement,
                        )}
                        {' · '}
                        Saldo:{' '}
                        {formatCurrency(
                          movement.endingBalance,
                        )}
                      </span>
                    </span>

                    <span className="step-arrow">
                      {movement.netMovement >=
                      0
                        ? '↑'
                        : '↓'}
                    </span>
                  </div>
                ),
              )}
            </div>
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
    </>
  );
}

export default OverviewDashboardPanel;