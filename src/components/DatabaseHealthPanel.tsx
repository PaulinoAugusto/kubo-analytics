import {
  useEffect,
  useState,
} from 'react';

import type {
  DatabaseHealthReport,
} from '../shared/database';
import type {
  DatabaseBackupInfo,
} from '../shared/databaseBackup';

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

function formatDateTime(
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
  ).format(
    new Date(value),
  );
}

function formatFileSize(
  sizeInBytes:
    number,
): string {
  if (sizeInBytes < 1024) {
    return `${sizeInBytes} bytes`;
  }

  const sizeInKilobytes =
    sizeInBytes / 1024;

  if (sizeInKilobytes < 1024) {
    return `${sizeInKilobytes.toFixed(1)} KB`;
  }

  return `${(sizeInKilobytes / 1024).toFixed(2)} MB`;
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

  const [
    backups,
    setBackups,
  ] = useState<DatabaseBackupInfo[]>([]);

  const [
    isLoadingBackups,
    setIsLoadingBackups,
  ] = useState(false);

  const [
    isCreatingBackup,
    setIsCreatingBackup,
  ] = useState(false);

  const [
    backupError,
    setBackupError,
  ] = useState<string | null>(
    null,
  );

  async function loadBackups() {
    setIsLoadingBackups(true);
    setBackupError(null);

    try {
      const response =
        await window.kuboAPI
          .listDatabaseBackups();

      if (response.error) {
        setBackups([]);
        setBackupError(
          response.error,
        );
        return;
      }

      setBackups(
        response.backups,
      );
    } catch (requestError) {
      console.error(
        'Erro ao listar backups:',
        requestError,
      );

      setBackups([]);
      setBackupError(
        'Nao foi possivel listar os backups.',
      );
    } finally {
      setIsLoadingBackups(false);
    }
  }

  async function createBackup() {
    setIsCreatingBackup(true);
    setBackupError(null);

    try {
      const response =
        await window.kuboAPI
          .createDatabaseBackup();

      if (
        response.error ||
        !response.backup
      ) {
        setBackupError(
          response.error ??
          'Nao foi possivel criar o backup.',
        );
        return;
      }

      await loadBackups();
    } catch (requestError) {
      console.error(
        'Erro ao criar backup:',
        requestError,
      );

      setBackupError(
        'Nao foi possivel criar o backup.',
      );
    } finally {
      setIsCreatingBackup(false);
    }
  }

  async function openBackupsFolder() {
    setBackupError(null);

    const response =
      await window.kuboAPI
        .openDatabaseBackupsFolder();

    if (response.error) {
      setBackupError(
        response.error,
      );
    }
  }

  useEffect(
    () => {
      void loadBackups();
    },
    [],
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

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">
              Seguranca dos dados
            </span>

            <h2>
              Backups do banco SQLite
            </h2>
          </div>

          <div className="panel-actions">
            <button
              className="primary-button"
              type="button"
              disabled={
                isCreatingBackup
              }
              onClick={() => {
                void createBackup();
              }}
            >
              {isCreatingBackup
                ? 'Criando...'
                : 'Criar backup'}
            </button>

            <button
              className="secondary-button"
              type="button"
              disabled={
                isLoadingBackups
              }
              onClick={() => {
                void loadBackups();
              }}
            >
              Atualizar lista
            </button>

            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                void openBackupsFolder();
              }}
            >
              Abrir pasta
            </button>
          </div>
        </div>

        {backupError && (
          <div className="alert-card">
            {backupError}
          </div>
        )}

        {isLoadingBackups ? (
          <div className="empty-chart">
            Carregando backups...
          </div>
        ) : backups.length === 0 ? (
          <div className="empty-chart">
            <div className="placeholder-icon">
              BK
            </div>

            <strong>
              Nenhum backup encontrado
            </strong>

            <p>
              Crie um backup manual antes de
              alteracoes importantes ou
              importacoes extensas.
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>
                    Criado em
                  </th>
                  <th>
                    Arquivo
                  </th>
                  <th>
                    Tamanho
                  </th>
                  <th>
                    Status
                  </th>
                  <th>
                    Caminho
                  </th>
                </tr>
              </thead>

              <tbody>
                {backups.map(
                  (backup) => (
                    <tr key={backup.filePath}>
                      <td>
                        {formatDateTime(
                          backup.createdAt,
                        )}
                      </td>
                      <td>
                        {backup.fileName}
                      </td>
                      <td>
                        {formatFileSize(
                          backup.sizeBytes,
                        )}
                      </td>
                      <td>
                        <span className="status-badge">
                          {backup.status === 'valid'
                            ? 'Valido'
                            : backup.status === 'invalid'
                              ? 'Invalido'
                              : 'Falhou'}
                        </span>
                      </td>
                      <td title={backup.filePath}>
                        {backup.filePath}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default DatabaseHealthPanel;
