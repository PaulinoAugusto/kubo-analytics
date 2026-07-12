import {
  useState,
} from 'react';

import type {
  DatabaseHealthReport,
} from '../shared/database';

const tableLabels:
Record<string, string> = {
  app_metadata:
    'Metadados do aplicativo',

  projects:
    'Projetos',

  import_batches:
    'Lotes de importação',

  import_sheets:
    'Abas importadas',

  shopee_balance_transactions:
    'Transações de saldo da Shopee',
};

function getTableLabel(
  tableName: string,
): string {
  return (
    tableLabels[tableName] ??
    tableName
  );
}

function DatabaseHealthPanel() {
  const [
    report,
    setReport,
  ] = useState<
    DatabaseHealthReport | null
  >(null);

  const [
    isLoading,
    setIsLoading,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  );

  async function loadDatabaseHealth() {
    setIsLoading(true);
    setError(null);

    try {
      const response =
        await window.kuboAPI
          .getDatabaseHealth();

      if (
        response.error ||
        !response.report
      ) {
        setReport(null);

        setError(
          response.error ??
          'O diagnóstico não retornou informações.',
        );

        return;
      }

      setReport(
        response.report,
      );
    } catch (requestError) {
      console.error(
        'Erro ao consultar o banco de dados:',
        requestError,
      );

      setReport(null);

      setError(
        'Não foi possível consultar o banco de dados.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  const existingTableCount =
    report?.tables.filter(
      (table) =>
        table.exists,
    ).length ?? 0;

  const totalTableCount =
    report?.tables.length ?? 0;

  return (
    <div className="dashboard-content">
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Estado do banco
            </span>

            <span
              className={
                report
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {report
              ? 'Disponível'
              : 'Aguardando'}
          </strong>

          <span className="metric-description">
            Banco de dados local SQLite
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Versão do esquema
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {report
              ? report.schemaVersion
              : '—'}
          </strong>

          <span className="metric-description">
            Estrutura atual do banco
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Projetos
            </span>

            <span
              className={
                report &&
                report.projectCount > 0
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {report
              ? report.projectCount
              : '—'}
          </strong>

          <span className="metric-description">
            Projetos cadastrados
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Tabelas válidas
            </span>

            <span
              className={
                report &&
                existingTableCount ===
                  totalTableCount
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {report
              ? `${existingTableCount}/${totalTableCount}`
              : '—'}
          </strong>

          <span className="metric-description">
            Tabelas encontradas
          </span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Armazenamento local
              </span>

              <h2>
                Diagnóstico do banco
              </h2>
            </div>

            <button
              className="primary-button"
              type="button"
              disabled={
                isLoading
              }
              onClick={() => {
                void loadDatabaseHealth();
              }}
            >
              {isLoading
                ? 'Consultando...'
                : report
                  ? 'Atualizar diagnóstico'
                  : 'Consultar banco'}
            </button>
          </div>

          {!report && !error && (
            <div className="empty-chart">
              <div className="placeholder-icon">
                DB
              </div>

              <strong>
                Diagnóstico ainda não executado
              </strong>

              <p>
                Consulte o banco para
                verificar o projeto,
                as tabelas e a versão
                do esquema.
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

          {report && (
            <div className="steps-list">
              <div className="step-item">
                <span className="step-number">
                  DB
                </span>

                <span className="step-information">
                  <strong>
                    Arquivo do banco
                  </strong>

                  <span
                    title={
                      report.filePath
                    }
                  >
                    {report.filePath}
                  </span>
                </span>

                <span className="step-arrow">
                  ✓
                </span>
              </div>

              <div className="step-item">
                <span className="step-number">
                  PR
                </span>

                <span className="step-information">
                  <strong>
                    Projeto padrão
                  </strong>

                  <span>
                    {report.defaultProject
                      ? `${report.defaultProject.name} · ${report.defaultProject.marketplace ?? 'Marketplace não informado'}`
                      : 'Nenhum projeto encontrado'}
                  </span>
                </span>

                <span className="step-arrow">
                  {report.defaultProject
                    ? '✓'
                    : '!'}
                </span>
              </div>

              <div className="step-item">
                <span className="step-number">
                  V
                </span>

                <span className="step-information">
                  <strong>
                    Versão do esquema
                  </strong>

                  <span>
                    Versão{' '}
                    {
                      report.schemaVersion
                    }
                  </span>
                </span>

                <span className="step-arrow">
                  ✓
                </span>
              </div>
            </div>
          )}
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Estrutura
              </span>

              <h2>
                Tabelas do sistema
              </h2>
            </div>

            <span className="alert-count">
              {report
                ? existingTableCount
                : 0}
            </span>
          </div>

          {!report ? (
            <div className="empty-alerts">
              <div className="empty-alerts-icon">
                —
              </div>

              <strong>
                Aguardando consulta
              </strong>

              <p>
                As tabelas aparecerão
                após o diagnóstico.
              </p>
            </div>
          ) : (
            <div className="steps-list">
              {report.tables.map(
                (table) => (
                  <div
                    className="step-item"
                    key={table.name}
                  >
                    <span className="step-number">
                      {table.exists
                        ? 'OK'
                        : '!'}
                    </span>

                    <span className="step-information">
                      <strong>
                        {getTableLabel(
                          table.name,
                        )}
                      </strong>

                      <span>
                        Tabela:{' '}
                        {table.name}
                      </span>

                      <span>
                        Registros:{' '}
                        {table.rowCount.toLocaleString(
                          'pt-BR',
                        )}
                      </span>
                    </span>

                    <span className="step-arrow">
                      {table.exists
                        ? '✓'
                        : '×'}
                    </span>
                  </div>
                ),
              )}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}

export default DatabaseHealthPanel;