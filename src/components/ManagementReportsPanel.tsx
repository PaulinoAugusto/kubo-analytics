import {
  useState,
} from 'react';

import type {
  ManagementReportFormat,
  ManagementReportType,
} from '../shared/reports';

const PROJECT_ID =
  1;

const REPORT_OPTIONS:
Array<{
  value: ManagementReportType;
  label: string;
}> = [
  {
    value:
      'sales_by_period',
    label:
      'Vendas por periodo',
  },
  {
    value:
      'profitability',
    label:
      'Rentabilidade',
  },
  {
    value:
      'costs',
    label:
      'Custos',
  },
  {
    value:
      'inventory',
    label:
      'Estoque',
  },
  {
    value:
      'inventory_movements',
    label:
      'Movimentacoes',
  },
  {
    value:
      'suppliers',
    label:
      'Fornecedores',
  },
  {
    value:
      'purchase_orders',
    label:
      'Pedidos de compra',
  },
  {
    value:
      'imports',
    label:
      'Importacoes',
  },
  {
    value:
      'operation_history',
    label:
      'Historico de Execucoes',
  },
  {
    value:
      'alerts',
    label:
      'Alertas',
  },
  {
    value:
      'marketplace_consolidated',
    label:
      'Consolidado por canal',
  },
];

function ManagementReportsPanel() {
  const [
    reportType,
    setReportType,
  ] = useState<ManagementReportType>(
    'sales_by_period',
  );
  const [
    format,
    setFormat,
  ] = useState<ManagementReportFormat>(
    'csv',
  );
  const [
    periodStart,
    setPeriodStart,
  ] = useState('');
  const [
    periodEnd,
    setPeriodEnd,
  ] = useState('');
  const [
    isExporting,
    setIsExporting,
  ] = useState(false);
  const [
    message,
    setMessage,
  ] = useState<string | null>(null);

  async function exportReport() {
    setIsExporting(true);
    setMessage(null);

    try {
      const response =
        await window.kuboAPI
          .exportManagementReport({
            projectId:
              PROJECT_ID,
            reportType,
            format,
            filters: {
              periodStart:
                periodStart || null,
              periodEnd:
                periodEnd || null,
            },
          });

      if (response.error) {
        setMessage(response.error);
        return;
      }

      if (response.canceled) {
        setMessage(
          'Exportacao cancelada.',
        );
        return;
      }

      setMessage(
        `${response.rowCount.toLocaleString('pt-BR')} linha(s) exportada(s) em ${response.fileName ?? 'arquivo selecionado'}.`,
      );
    } catch (error) {
      console.error(
        'Erro ao exportar relatorio:',
        error,
      );
      setMessage(
        'Nao foi possivel exportar o relatorio.',
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="panel-eyebrow">
            Exportacoes
          </span>

          <h2>
            Relatorios gerenciais
          </h2>
        </div>
      </div>

      {message && (
        <div className="alert-card">
          {message}
        </div>
      )}

      <div className="controls-grid">
        <label>
          Relatorio
          <select
            value={reportType}
            onChange={(event) =>
              setReportType(
                event.target.value as ManagementReportType,
              )
            }
          >
            {REPORT_OPTIONS.map(
              (option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ),
            )}
          </select>
        </label>

        <label>
          Formato
          <select
            value={format}
            onChange={(event) =>
              setFormat(
                event.target.value as ManagementReportFormat,
              )
            }
          >
            <option value="csv">
              CSV UTF-8
            </option>
            <option value="json">
              JSON tecnico
            </option>
          </select>
        </label>

        <label>
          Inicio
          <input
            type="date"
            value={periodStart}
            onChange={(event) =>
              setPeriodStart(event.target.value)
            }
          />
        </label>

        <label>
          Fim
          <input
            type="date"
            value={periodEnd}
            onChange={(event) =>
              setPeriodEnd(event.target.value)
            }
          />
        </label>
      </div>

      <div className="panel-actions">
        <button
          className="primary-button"
          type="button"
          disabled={isExporting}
          onClick={() => {
            void exportReport();
          }}
        >
          {isExporting
            ? 'Exportando...'
            : 'Exportar'}
        </button>
      </div>
    </section>
  );
}

export default ManagementReportsPanel;
