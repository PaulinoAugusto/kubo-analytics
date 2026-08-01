import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type {
  MarketplaceId,
} from '../shared/imports';

import {
  OPERATION_LOG_OPERATION_TYPES,
  OPERATION_LOG_STATUSES,
  type OperationLogComparison,
  type OperationLogDetails,
  type OperationLogListItem,
  type OperationLogOperationType,
  type OperationLogStatus,
} from '../shared/operationLogs';

const PROJECT_ID =
  1;

const PAGE_SIZE =
  10;

function formatDateTime(
  value:
    string | null,
): string {
  if (!value) {
    return 'Nao finalizado';
  }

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

function formatDuration(
  value:
    number | null,
): string {
  if (value === null) {
    return 'Em execucao';
  }

  if (value < 1000) {
    return `${value} ms`;
  }

  return `${(value / 1000).toFixed(1)} s`;
}

function getStatusLabel(
  status:
    OperationLogStatus,
): string {
  switch (status) {
    case 'running':
      return 'Em execucao';
    case 'success':
      return 'Sucesso';
    case 'success_with_warnings':
      return 'Sucesso com avisos';
    case 'duplicate':
      return 'Duplicada';
    case 'failed':
      return 'Falha';
    case 'interrupted':
      return 'Interrompida';
    default:
      return status;
  }
}

function getOperationLabel(
  operationType:
    OperationLogOperationType,
): string {
  switch (operationType) {
    case 'import_attempt':
      return 'Tentativa de importacao';
    case 'shopee_balance_import':
      return 'Importacao de saldo Shopee';
    case 'shopee_orders_import':
      return 'Importacao de pedidos Shopee';
    case 'duplicate_import':
      return 'Importacao duplicada';
    case 'product_cost_create':
      return 'Cadastro de custo';
    case 'product_cost_update':
      return 'Edicao de custo';
    case 'product_cost_delete':
      return 'Exclusao de custo';
    case 'profitability_refresh':
      return 'Atualizacao de rentabilidade';
    case 'database_backup':
      return 'Backup do banco';
    case 'database_migration':
      return 'Migracao do banco';
    default:
      return operationType;
  }
}

function StatusBadge({
  status,
}: {
  status:
    OperationLogStatus;
}) {
  return (
    <span className="status-badge">
      {getStatusLabel(status)}
    </span>
  );
}

function CounterGrid({
  log,
}: {
  log:
    OperationLogListItem | OperationLogDetails;
}) {
  return (
    <div className="metric-grid">
      <div className="metric-card">
        <span>
          Linhas lidas
        </span>
        <strong>
          {log.rowsRead.toLocaleString('pt-BR')}
        </strong>
      </div>

      <div className="metric-card">
        <span>
          Inseridos
        </span>
        <strong>
          {log.rowsInserted.toLocaleString('pt-BR')}
        </strong>
      </div>

      <div className="metric-card">
        <span>
          Ignorados
        </span>
        <strong>
          {log.rowsIgnored.toLocaleString('pt-BR')}
        </strong>
      </div>

      <div className="metric-card">
        <span>
          Duplicados
        </span>
        <strong>
          {log.duplicateRecords.toLocaleString('pt-BR')}
        </strong>
      </div>

      <div className="metric-card">
        <span>
          Erros
        </span>
        <strong>
          {log.failedRows.toLocaleString('pt-BR')}
        </strong>
      </div>
    </div>
  );
}

interface OperationHistoryPanelProps {
  refreshKey?:
    number;
}

function OperationHistoryPanel({
  refreshKey = 0,
}: OperationHistoryPanelProps) {
  const [
    logs,
    setLogs,
  ] = useState<OperationLogListItem[]>([]);

  const [
    selectedLog,
    setSelectedLog,
  ] = useState<OperationLogDetails | null>(null);

  const [
    comparison,
    setComparison,
  ] = useState<OperationLogComparison | null>(null);

  const [
    selectedForComparison,
    setSelectedForComparison,
  ] = useState<string[]>([]);

  const [
    statusFilter,
    setStatusFilter,
  ] = useState<OperationLogStatus | ''>('');

  const [
    operationFilter,
    setOperationFilter,
  ] = useState<OperationLogOperationType | ''>('');

  const [
    marketplaceFilter,
    setMarketplaceFilter,
  ] = useState<MarketplaceId | ''>('');

  const [
    periodStart,
    setPeriodStart,
  ] = useState('');

  const [
    periodEnd,
    setPeriodEnd,
  ] = useState('');

  const [
    page,
    setPage,
  ] = useState(1);

  const [
    total,
    setTotal,
  ] = useState(0);

  const [
    isLoading,
    setIsLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  const totalPages =
    Math.max(
      1,
      Math.ceil(
        total / PAGE_SIZE,
      ),
    );

  const selectedLogIds =
    useMemo(
      () =>
        new Set(
          selectedForComparison,
        ),
      [
        selectedForComparison,
      ],
    );

  const loadLogs =
    useCallback(
      async () => {
        setIsLoading(true);
        setError(null);

        try {
          const response =
            await window.kuboAPI
              .listOperationLogs({
                projectId:
                  PROJECT_ID,
                status:
                  statusFilter || null,
                operationType:
                  operationFilter || null,
                marketplace:
                  marketplaceFilter || null,
                periodStart:
                  periodStart || null,
                periodEnd:
                  periodEnd || null,
                page,
                pageSize:
                  PAGE_SIZE,
                sortField:
                  'startedAt',
                sortDirection:
                  'desc',
              });

          if (response.error) {
            setError(
              response.error,
            );
            setLogs([]);
            setTotal(0);
            return;
          }

          setLogs(
            response.logs,
          );
          setTotal(
            response.total,
          );
        } catch (requestError) {
          console.error(
            'Erro ao carregar historico:',
            requestError,
          );
          setLogs([]);
          setTotal(0);
          setError(
            'Nao foi possivel carregar o historico.',
          );
        } finally {
          setIsLoading(false);
        }
      },
      [
        marketplaceFilter,
        operationFilter,
        page,
        periodEnd,
        periodStart,
        statusFilter,
      ],
    );

  useEffect(
    () => {
      void loadLogs();
    },
    [
      loadLogs,
      refreshKey,
    ],
  );

  async function openDetails(
    operationId:
      string,
  ) {
    const response =
      await window.kuboAPI
        .getOperationLogDetails({
          operationId,
        });

    if (response.error || !response.log) {
      setError(
        response.error ??
        'Registro de historico nao encontrado.',
      );
      return;
    }

    setSelectedLog(
      response.log,
    );
  }

  function toggleComparison(
    operationId:
      string,
  ) {
    setComparison(null);
    setSelectedForComparison(
      (current) => {
        if (
          current.includes(
            operationId,
          )
        ) {
          return current.filter(
            (id) =>
              id !== operationId,
          );
        }

        return [
          ...current.slice(-1),
          operationId,
        ];
      },
    );
  }

  async function compareSelected() {
    if (
      selectedForComparison.length !== 2
    ) {
      setError(
        'Selecione duas execucoes para comparar.',
      );
      return;
    }

    const response =
      await window.kuboAPI
        .compareOperationLogs({
          leftOperationId:
            selectedForComparison[0],
          rightOperationId:
            selectedForComparison[1],
        });

    if (response.error) {
      setError(
        response.error,
      );
      setComparison(null);
      return;
    }

    setComparison(
      response.comparison,
    );
  }

  async function copyDiagnostic() {
    if (!selectedLog) {
      return;
    }

    const response =
      await window.kuboAPI
        .createOperationDiagnostic({
          operationId:
            selectedLog.operationId,
        });

    if (
      response.error ||
      !response.diagnostic
    ) {
      setError(
        response.error ??
        'Diagnostico indisponivel.',
      );
      return;
    }

    await navigator.clipboard.writeText(
      response.diagnostic,
    );
  }

  function clearFilters() {
    setStatusFilter('');
    setOperationFilter('');
    setMarketplaceFilter('');
    setPeriodStart('');
    setPeriodEnd('');
    setPage(1);
    setComparison(null);
  }

  return (
    <section className="dashboard-content">
      <article className="panel">
        <div className="panel-header">
          <div>
            <span className="panel-eyebrow">
              Auditoria
            </span>
            <h2>
              Historico de execucoes
            </h2>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              void loadLogs();
            }}
          >
            Atualizar
          </button>
        </div>

        <div className="controls-grid">
          <label>
            Inicio
            <input
              type="date"
              value={periodStart}
              onChange={(event) => {
                setPage(1);
                setPeriodStart(
                  event.target.value,
                );
              }}
            />
          </label>

          <label>
            Fim
            <input
              type="date"
              value={periodEnd}
              onChange={(event) => {
                setPage(1);
                setPeriodEnd(
                  event.target.value,
                );
              }}
            />
          </label>

          <label>
            Status
            <select
              value={statusFilter}
              onChange={(event) => {
                setPage(1);
                setStatusFilter(
                  event.target.value as
                    OperationLogStatus | '',
                );
              }}
            >
              <option value="">
                Todos
              </option>
              {OPERATION_LOG_STATUSES.map(
                (status) => (
                  <option
                    key={status}
                    value={status}
                  >
                    {getStatusLabel(status)}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            Operacao
            <select
              value={operationFilter}
              onChange={(event) => {
                setPage(1);
                setOperationFilter(
                  event.target.value as
                    OperationLogOperationType | '',
                );
              }}
            >
              <option value="">
                Todas
              </option>
              {OPERATION_LOG_OPERATION_TYPES.map(
                (operationType) => (
                  <option
                    key={operationType}
                    value={operationType}
                  >
                    {getOperationLabel(operationType)}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            Marketplace
            <select
              value={marketplaceFilter}
              onChange={(event) => {
                setPage(1);
                setMarketplaceFilter(
                  event.target.value as
                    MarketplaceId | '',
                );
              }}
            >
              <option value="">
                Todos
              </option>
              <option value="shopee">
                Shopee
              </option>
            </select>
          </label>

          <button
            className="text-button"
            type="button"
            onClick={clearFilters}
          >
            Limpar filtros
          </button>
        </div>

        {error && (
          <div className="alert-card">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="empty-chart">
            Carregando historico...
          </div>
        ) : logs.length === 0 ? (
          <div className="empty-chart">
            Nenhuma execucao encontrada.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>
                    Comparar
                  </th>
                  <th>
                    Data
                  </th>
                  <th>
                    Operacao
                  </th>
                  <th>
                    Marketplace
                  </th>
                  <th>
                    Relatorio
                  </th>
                  <th>
                    Status
                  </th>
                  <th>
                    Duracao
                  </th>
                  <th>
                    Arquivo
                  </th>
                  <th>
                    Linhas
                  </th>
                  <th>
                    Inseridos
                  </th>
                  <th>
                    Ignorados
                  </th>
                  <th>
                    Duplicados
                  </th>
                  <th>
                    Erros
                  </th>
                </tr>
              </thead>

              <tbody>
                {logs.map((log) => (
                  <tr key={log.operationId}>
                    <td>
                      <input
                        type="checkbox"
                        checked={
                          selectedLogIds.has(
                            log.operationId,
                          )
                        }
                        onChange={() =>
                          toggleComparison(
                            log.operationId,
                          )
                        }
                      />
                    </td>
                    <td>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => {
                          void openDetails(
                            log.operationId,
                          );
                        }}
                      >
                        {formatDateTime(log.startedAt)}
                      </button>
                    </td>
                    <td>
                      {getOperationLabel(log.operationType)}
                    </td>
                    <td>
                      {log.marketplace ?? '-'}
                    </td>
                    <td>
                      {log.reportType ?? '-'}
                    </td>
                    <td>
                      <StatusBadge status={log.status} />
                    </td>
                    <td>
                      {formatDuration(log.durationMs)}
                    </td>
                    <td>
                      {log.fileName ?? '-'}
                    </td>
                    <td>
                      {log.rowsRead.toLocaleString('pt-BR')}
                    </td>
                    <td>
                      {log.rowsInserted.toLocaleString('pt-BR')}
                    </td>
                    <td>
                      {log.rowsIgnored.toLocaleString('pt-BR')}
                    </td>
                    <td>
                      {log.duplicateRecords.toLocaleString('pt-BR')}
                    </td>
                    <td>
                      {log.failedRows.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="panel-actions">
          <button
            className="secondary-button"
            type="button"
            disabled={page <= 1}
            onClick={() =>
              setPage(
                (currentPage) =>
                  Math.max(
                    1,
                    currentPage - 1,
                  ),
              )
            }
          >
            Anterior
          </button>

          <span>
            Pagina {page} de {totalPages}
          </span>

          <button
            className="secondary-button"
            type="button"
            disabled={page >= totalPages}
            onClick={() =>
              setPage(
                (currentPage) =>
                  Math.min(
                    totalPages,
                    currentPage + 1,
                  ),
              )
            }
          >
            Proxima
          </button>

          <button
            className="primary-button"
            type="button"
            onClick={() => {
              void compareSelected();
            }}
          >
            Comparar selecionadas
          </button>
        </div>
      </article>

      {selectedLog && (
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Detalhes
              </span>
              <h2>
                {getOperationLabel(selectedLog.operationType)}
              </h2>
            </div>

            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                void copyDiagnostic();
              }}
            >
              Copiar diagnostico
            </button>
          </div>

          <CounterGrid log={selectedLog} />

          <div className="details-grid">
            <span>
              Inicio: {formatDateTime(selectedLog.startedAt)}
            </span>
            <span>
              Fim: {formatDateTime(selectedLog.finishedAt)}
            </span>
            <span>
              Duracao: {formatDuration(selectedLog.durationMs)}
            </span>
            <span>
              Status: {getStatusLabel(selectedLog.status)}
            </span>
            <span>
              Arquivo: {selectedLog.fileName ?? '-'}
            </span>
            <span>
              Hash: {selectedLog.contentHashShort ?? '-'}
            </span>
            <span>
              Avisos: {selectedLog.warningsCount}
            </span>
            <span>
              Codigo: {selectedLog.errorCode ?? '-'}
            </span>
          </div>

          {selectedLog.friendlyMessage && (
            <p>
              {selectedLog.friendlyMessage}
            </p>
          )}

          {selectedLog.technicalMessage && (
            <pre className="diagnostic-block">
              {selectedLog.technicalMessage}
            </pre>
          )}

          {selectedLog.summary && (
            <pre className="diagnostic-block">
              {JSON.stringify(
                selectedLog.summary,
                null,
                2,
              )}
            </pre>
          )}
        </article>
      )}

      {comparison && (
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Comparacao
              </span>
              <h2>
                Execucoes selecionadas
              </h2>
            </div>
          </div>

          {!comparison.compatible ? (
            <div className="alert-card">
              {comparison.reason}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      Metrica
                    </th>
                    <th>
                      Primeira
                    </th>
                    <th>
                      Segunda
                    </th>
                    <th>
                      Diferenca
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.metrics.map(
                    (metric) => (
                      <tr key={metric.key}>
                        <td>
                          {metric.label}
                        </td>
                        <td>
                          {metric.left ?? '-'}
                        </td>
                        <td>
                          {metric.right ?? '-'}
                        </td>
                        <td>
                          {metric.difference ?? '-'}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}
    </section>
  );
}

export default OperationHistoryPanel;
