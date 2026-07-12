import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type {
  SavedShopeeBalanceImportSummary,
} from '../shared/databaseImports';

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
      dateStyle: 'short',
      timeStyle: 'short',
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

function formatDate(
  value: string,
): string {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value;
  }

  return dateFormatter.format(
    date,
  );
}

function getMarketplaceLabel(
  marketplace: string,
): string {
  switch (marketplace) {
    case 'shopee':
      return 'Shopee';

    case 'tiktok_shop':
      return 'TikTok Shop';

    case 'mercado_livre':
      return 'Mercado Livre';

    default:
      return 'Marketplace não identificado';
  }
}

function SavedImportsPanel() {
  const [
    savedImports,
    setSavedImports,
  ] = useState<
    SavedShopeeBalanceImportSummary[]
  >([]);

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

  const loadSavedImports =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .getSavedShopeeBalanceImports();

          if (response.error) {
            setSavedImports([]);

            setError(
              response.error,
            );

            return;
          }

          setSavedImports(
            response.imports,
          );
        } catch (
          requestError
        ) {
          console.error(
            'Erro ao carregar as importações salvas:',
            requestError,
          );

          setSavedImports([]);

          setError(
            'Não foi possível carregar as importações salvas.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [],
    );

  useEffect(
    () => {
      void loadSavedImports();
    },
    [
      loadSavedImports,
    ],
  );

  const summary =
    useMemo(
      () =>
        savedImports.reduce(
          (
            currentSummary,
            savedImport,
          ) => ({
            transactionCount:
              currentSummary
                .transactionCount +
              savedImport
                .transactionCount,

            inflow:
              currentSummary.inflow +
              savedImport.inflow,

            outflow:
              currentSummary.outflow +
              savedImport.outflow,

            netMovement:
              currentSummary
                .netMovement +
              savedImport
                .netMovement,
          }),
          {
            transactionCount: 0,
            inflow: 0,
            outflow: 0,
            netMovement: 0,
          },
        ),
      [
        savedImports,
      ],
    );

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Dados persistidos
          </span>

          <h2>
            Importações salvas
          </h2>
        </div>

        <div className="topbar-actions">
          <span className="alert-count">
            {savedImports.length}
          </span>

          <button
            className="text-button"
            type="button"
            disabled={
              isLoading
            }
            onClick={() => {
              void loadSavedImports();
            }}
          >
            {isLoading
              ? 'Atualizando...'
              : 'Atualizar'}
          </button>
        </div>
      </div>

      {isLoading &&
        savedImports.length ===
          0 && (
          <div className="empty-chart">
            <div className="placeholder-icon">
              DB
            </div>

            <strong>
              Carregando dados salvos
            </strong>

            <p>
              Consultando as importações
              armazenadas no banco local.
            </p>
          </div>
        )}

      {error && (
        <div
          className="development-label"
          role="alert"
          aria-live="polite"
        >
          {error}
        </div>
      )}

      {!isLoading &&
        !error &&
        savedImports.length ===
          0 && (
          <div className="empty-chart">
            <div className="placeholder-icon">
              DB
            </div>

            <strong>
              Nenhuma importação salva
            </strong>

            <p>
              Os relatórios processados
              aparecerão automaticamente
              neste painel.
            </p>
          </div>
        )}

      {savedImports.length >
        0 && (
        <>
          <div className="metrics-grid">
            <article className="metric-card">
              <div className="metric-card-header">
                <span>
                  Relatórios salvos
                </span>

                <span className="metric-status metric-status-positive" />
              </div>

              <strong className="metric-value">
                {
                  savedImports.length
                }
              </strong>

              <span className="metric-description">
                Importações persistidas
              </span>
            </article>

            <article className="metric-card">
              <div className="metric-card-header">
                <span>
                  Transações
                </span>

                <span className="metric-status metric-status-positive" />
              </div>

              <strong className="metric-value">
                {summary.transactionCount.toLocaleString(
                  'pt-BR',
                )}
              </strong>

              <span className="metric-description">
                Registros armazenados
              </span>
            </article>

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
                Total dos relatórios
              </span>
            </article>

            <article className="metric-card">
              <div className="metric-card-header">
                <span>
                  Movimento líquido
                </span>

                <span
                  className={
                    summary.netMovement >=
                    0
                      ? 'metric-status metric-status-positive'
                      : 'metric-status metric-status-warning'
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
          </div>

          <div className="steps-list">
            {savedImports.map(
              (savedImport) => (
                <div
                  className="step-item"
                  key={
                    savedImport
                      .importBatchId
                  }
                >
                  <span className="step-number">
                    DB
                  </span>

                  <span className="step-information">
                    <strong>
                      {
                        savedImport.fileName
                      }
                    </strong>

                    <span>
                      {getMarketplaceLabel(
                        savedImport.marketplace,
                      )}
                      {' · '}
                      Projeto:{' '}
                      {
                        savedImport.projectName
                      }
                    </span>

                    <span>
                      Aba:{' '}
                      {
                        savedImport.sheetName
                      }
                      {' · '}
                      Importado em:{' '}
                      {formatDate(
                        savedImport.importedAt,
                      )}
                    </span>

                    <span>
                      Transações:{' '}
                      {savedImport.transactionCount.toLocaleString(
                        'pt-BR',
                      )}
                      {' · '}
                      Entradas:{' '}
                      {formatCurrency(
                        savedImport.inflow,
                      )}
                    </span>

                    <span>
                      Saídas:{' '}
                      {formatCurrency(
                        savedImport.outflow,
                      )}
                      {' · '}
                      Movimento líquido:{' '}
                      {formatCurrency(
                        savedImport.netMovement,
                      )}
                    </span>

                    <span>
                      Saldo após a última
                      transação:{' '}
                      {formatCurrency(
                        savedImport.endingBalance,
                      )}
                    </span>
                  </span>

                  <span className="step-arrow">
                    ✓
                  </span>
                </div>
              ),
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default SavedImportsPanel;