import {
  useCallback,
  useState,
} from 'react';
import CostsPanel from './components/CostsPanel';
import DatabaseHealthPanel from './components/DatabaseHealthPanel';
import OverviewDashboardPanel from './components/OverviewDashboardPanel';
import OperationHistoryPanel from './components/OperationHistoryPanel';
import ProfitabilityPanel from './components/ProfitabilityPanel';
import SavedImportsPanel from './components/SavedImportsPanel';
import TransactionBreakdownPanel from './components/TransactionBreakdownPanel';

import type {
  ImportProblem,
  ImportFileAnalysis,
  ImportReportType,
  ImportSheetSummary,
  SelectedImportFile,
  ShopeeBalanceParseResult,
  ShopeeOrdersParseResult,
} from './shared/imports';
import {
  createImportProblemsCsvFileName,
  exportImportProblemsToCsv,
} from './shared/importProblems';

import type {
  SaveShopeeBalanceImportResponse,
  SaveShopeeOrdersImportResponse,
} from './shared/databaseImports';

type SectionId =
  | 'overview'
  | 'imports'
  | 'ads'
  | 'products'
  | 'profitability'
  | 'history'
  | 'inventory'
  | 'ai'
  | 'settings';

interface NavigationItem {
  id: SectionId;
  label: string;
  abbreviation: string;
}


interface ProcessedShopeeReport {
  key: string;

  filePath: string;

  fileName: string;

  sheetName: string;

  file:
    SelectedImportFile;

  sheet:
    ImportSheetSummary;

  reportType:
    ImportReportType;

  result:
    | ShopeeBalanceParseResult
    | ShopeeOrdersParseResult;

  saveResponse:
    | SaveShopeeBalanceImportResponse
    | SaveShopeeOrdersImportResponse;
}

const navigationItems: NavigationItem[] = [
  {
    id: 'overview',
    label: 'Visão geral',
    abbreviation: 'VG',
  },
  {
    id: 'imports',
    label: 'Importações',
    abbreviation: 'IM',
  },
  {
    id: 'ads',
    label: 'Anúncios',
    abbreviation: 'AD',
  },
  {
    id: 'products',
    label: 'Produtos',
    abbreviation: 'PR',
  },
  {
    id: 'profitability',
    label: 'Rentabilidade',
    abbreviation: 'RE',
  },
  {
    id: 'history',
    label: 'HistÃ³rico de ExecuÃ§Ãµes',
    abbreviation: 'HI',
  },
  {
    id: 'inventory',
    label: 'Estoque',
    abbreviation: 'ES',
  },
  {
    id: 'ai',
    label: 'Análises da IA',
    abbreviation: 'IA',
  },
  {
    id: 'settings',
    label: 'Configurações',
    abbreviation: 'CF',
  },
];


const sectionDescriptions: Record<SectionId, string> = {
  overview:
    'Acompanhe os principais indicadores da operação em um único painel.',
  imports:
    'Importe e organize os relatórios de vendas, anúncios, produtos e estoque.',
  ads:
    'Analise campanhas, investimento, conversão, ROAS, ACOS e desperdícios.',
  products:
    'Compare o desempenho dos produtos, anúncios e variações por SKU.',
  profitability:
    'Calcule margem, lucro de contribuição, taxas, custos e ponto de equilíbrio.',
  history:
    'Consulte execucoes, auditoria, duplicidades, falhas e comparacoes entre importacoes.',
  inventory:
    'Acompanhe cobertura de estoque, giro, ruptura e necessidade de reposição.',
  ai:
    'Receba diagnósticos críticos, oportunidades e planos de ação baseados nos dados.',
  settings:
    'Gerencie projetos, marketplaces, custos, integrações e preferências.',
};

const currencyFormatter = new Intl.NumberFormat(
  'pt-BR',
  {
    style: 'currency',
    currency: 'BRL',
  },
);

function formatCurrency(
  value: number | null,
): string {
  if (value === null) {
    return 'Não disponível';
  }

  return currencyFormatter.format(value);
}

function formatFileSize(
  sizeInBytes: number,
): string {
  if (sizeInBytes < 1024) {
    return `${sizeInBytes} bytes`;
  }

  const sizeInKilobytes =
    sizeInBytes / 1024;

  if (sizeInKilobytes < 1024) {
    return `${sizeInKilobytes.toFixed(1)} KB`;
  }

  const sizeInMegabytes =
    sizeInKilobytes / 1024;

  return `${sizeInMegabytes.toFixed(2)} MB`;
}

function formatConfidence(
  confidence: number,
): string {
  const percentage = Math.round(
    Math.max(
      0,
      Math.min(confidence, 1),
    ) * 100,
  );

  return `${percentage}%`;
}

function isShopeeBalanceResult(
  result:
    | ShopeeBalanceParseResult
    | ShopeeOrdersParseResult,
): result is ShopeeBalanceParseResult {
  return 'transactions' in result;
}

function isShopeeOrdersResult(
  result:
    | ShopeeBalanceParseResult
    | ShopeeOrdersParseResult,
): result is ShopeeOrdersParseResult {
  return 'orderLines' in result;
}

function getVisibleHeaders(
  headers: string[],
): string {
  if (headers.length === 0) {
    return 'Nenhum cabeçalho identificado';
  }

  const maximumVisibleHeaders = 8;

  const visibleHeaders =
    headers.slice(
      0,
      maximumVisibleHeaders,
    );

  const remainingHeaders =
    headers.length -
    visibleHeaders.length;

  if (remainingHeaders <= 0) {
    return visibleHeaders.join(' · ');
  }

  return (
    `${visibleHeaders.join(' · ')} ` +
    `e mais ${remainingHeaders}`
  );
}

function App() {
  const [
    activeSection,
    setActiveSection,
  ] = useState<SectionId>(
    'overview',
  );

  const [
    selectedFiles,
    setSelectedFiles,
  ] = useState<
    SelectedImportFile[]
  >([]);

  const [
    analyzedFiles,
    setAnalyzedFiles,
  ] = useState<
    ImportFileAnalysis[]
  >([]);

  const [
    processedReports,
    setProcessedReports,
  ] = useState<
    ProcessedShopeeReport[]
  >([]);

  const [
    isSelectingFiles,
    setIsSelectingFiles,
  ] = useState(false);

  const [
    isAnalyzingFiles,
    setIsAnalyzingFiles,
  ] = useState(false);

  const [
    isProcessingReports,
    setIsProcessingReports,
  ] = useState(false);

  const [
    importError,
    setImportError,
  ] = useState<string | null>(
    null,
  );

  const [
    processingError,
    setProcessingError,
  ] = useState<string | null>(
    null,
  );

  const [
    profitabilityRefreshKey,
    setProfitabilityRefreshKey,
  ] = useState(0);

  const [
    operationHistoryRefreshKey,
    setOperationHistoryRefreshKey,
  ] = useState(0);

  const refreshOperationHistory =
    useCallback(
      () => {
        setOperationHistoryRefreshKey(
          (currentKey) =>
            currentKey + 1,
        );
      },
      [],
    );

  const activeNavigationItem =
    navigationItems.find(
      (item) =>
        item.id === activeSection,
    );

  const formattedDate =
    new Intl.DateTimeFormat(
      'pt-BR',
      {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      },
    ).format(new Date());

  function openSection(
    section: SectionId,
  ) {
    setActiveSection(section);
  }

  async function selectImportFiles() {
    setIsSelectingFiles(true);
    setImportError(null);
    setProcessingError(null);

    try {
      const result =
        await window.kuboAPI
          .selectImportFiles();

      if (result.error) {
        setImportError(
          result.error,
        );

        return;
      }

      if (result.canceled) {
        return;
      }

      setSelectedFiles(
        (currentFiles) => {
          const filesByPath =
            new Map<
              string,
              SelectedImportFile
            >();

          currentFiles.forEach(
            (file) => {
              filesByPath.set(
                file.path.toLowerCase(),
                file,
              );
            },
          );

          result.files.forEach(
            (file) => {
              filesByPath.set(
                file.path.toLowerCase(),
                file,
              );
            },
          );

          return Array.from(
            filesByPath.values(),
          );
        },
      );

      setAnalyzedFiles([]);
      setProcessedReports([]);
    } catch (error) {
      console.error(
        'Erro ao abrir o seletor de arquivos:',
        error,
      );

      setImportError(
        'Não foi possível abrir o seletor de arquivos.',
      );
    } finally {
      setIsSelectingFiles(false);
    }
  }

  async function analyzeSelectedFiles() {
    if (
      selectedFiles.length === 0
    ) {
      setImportError(
        'Selecione pelo menos um arquivo antes de iniciar a análise.',
      );

      return;
    }

    setIsAnalyzingFiles(true);
    setImportError(null);
    setProcessingError(null);
    setProcessedReports([]);

    try {
      const result =
        await window.kuboAPI
          .analyzeImportFiles(
            selectedFiles.map(
              (file) => file.path,
            ),
          );

      if (result.error) {
        setImportError(
          result.error,
        );
      }

      setAnalyzedFiles(
        result.files,
      );
    } catch (error) {
      console.error(
        'Erro ao analisar os arquivos:',
        error,
      );

      setImportError(
        'Não foi possível analisar as planilhas selecionadas.',
      );
    } finally {
      setIsAnalyzingFiles(false);
    }
  }

  async function processShopeeReports() {
  const targets: Array<{
    file:
      SelectedImportFile;

    sheet:
      ImportSheetSummary;
  }> = [];

  analyzedFiles.forEach(
    (analysis) => {
      if (
        analysis.status !==
        'ready'
      ) {
        return;
      }

      analysis.sheets.forEach(
        (sheet) => {
          if (
            sheet.identification
              .reportType ===
              'shopee_balance_transactions' ||
            sheet.identification
              .reportType ===
              'shopee_orders'
          ) {
            targets.push({
              file:
                analysis.file,

              sheet,
            });
          }
        },
      );
    },
  );

  if (targets.length === 0) {
    setProcessingError(
      'Nenhum relatório de transações da Shopee foi identificado.',
    );

    return;
  }

  setIsProcessingReports(true);
  setProcessingError(null);

  const processedResults:
  ProcessedShopeeReport[] = [];

  const processingErrors:
  string[] = [];

  try {
    for (const target of targets) {
      const reportType =
        target.sheet.identification
          .reportType;

      if (
        reportType ===
        'shopee_orders'
      ) {
        const parseResponse =
          await window.kuboAPI
            .parseShopeeOrdersReport({
              filePath:
                target.file.path,

              sheetName:
                target.sheet.name,
            });

        if (
          parseResponse.error ||
          !parseResponse.result
        ) {
          processingErrors.push(
            `${target.file.name}: ` +
            `${
              parseResponse.error ??
              'erro desconhecido durante o processamento.'
            }`,
          );

          continue;
        }

        const saveResponse =
          await window.kuboAPI
            .saveShopeeOrdersImport({
              operationId:
                parseResponse.operationId,

              file:
                target.file,

              sheet:
                target.sheet,

              result:
                parseResponse.result,
            });

        processedResults.push({
          key:
            `${target.file.path}::` +
            `${target.sheet.name}`,

          filePath:
            target.file.path,

          fileName:
            target.file.name,

          sheetName:
            target.sheet.name,

          file:
            target.file,

          sheet:
            target.sheet,

          reportType,

          result:
            parseResponse.result,

          saveResponse,
        });

        if (
          saveResponse.status ===
          'error'
        ) {
          processingErrors.push(
            `${target.file.name}: ` +
            `${saveResponse.message}`,
          );
        }

        continue;
      }

      const parseResponse =
        await window.kuboAPI
          .parseShopeeBalanceReport({
            filePath:
              target.file.path,

            sheetName:
              target.sheet.name,
          });

      if (
        parseResponse.error ||
        !parseResponse.result
      ) {
        processingErrors.push(
          `${target.file.name}: ` +
          `${
            parseResponse.error ??
            'erro desconhecido durante o processamento.'
          }`,
        );

        continue;
      }

      const saveResponse =
        await window.kuboAPI
          .saveShopeeBalanceImport({
            operationId:
              parseResponse.operationId,

            file:
              target.file,

            sheet:
              target.sheet,

            result:
              parseResponse.result,
          });

      processedResults.push({
        key:
          `${target.file.path}::` +
          `${target.sheet.name}`,

        filePath:
          target.file.path,

        fileName:
          target.file.name,

        sheetName:
          target.sheet.name,

        file:
          target.file,

        sheet:
          target.sheet,

        reportType,

        result:
          parseResponse.result,

        saveResponse,
      });

      if (
        saveResponse.status ===
        'error'
      ) {
        processingErrors.push(
          `${target.file.name}: ` +
          `${saveResponse.message}`,
        );
      }
    }

    setProcessedReports(
      processedResults,
    );

    if (
      processedResults.some(
        (result) =>
          result.reportType ===
          'shopee_orders' &&
          result.saveResponse.status !==
          'error',
      )
    ) {
      setProfitabilityRefreshKey(
        (currentKey) =>
          currentKey + 1,
      );
    }

    if (
      processedResults.length > 0
    ) {
      refreshOperationHistory();
    }

    if (
      processingErrors.length > 0
    ) {
      setProcessingError(
        processingErrors.join(
          ' | ',
        ),
      );
    }
  } catch (error) {
    console.error(
      'Erro ao processar e salvar os relatórios:',
      error,
    );

    setProcessingError(
      'Não foi possível processar e salvar as transações selecionadas.',
    );
  } finally {
    setIsProcessingReports(false);
  }
}

  function removeSelectedFile(
    filePath: string,
  ) {
    setSelectedFiles(
      (currentFiles) =>
        currentFiles.filter(
          (file) =>
            file.path !== filePath,
        ),
    );

    setAnalyzedFiles(
      (currentFiles) =>
        currentFiles.filter(
          (analysis) =>
            analysis.file.path !==
            filePath,
        ),
    );

    setProcessedReports(
      (currentReports) =>
        currentReports.filter(
          (report) =>
            report.filePath !==
            filePath,
        ),
    );

    setImportError(null);
    setProcessingError(null);
  }

  function clearSelectedFiles() {
    setSelectedFiles([]);
    setAnalyzedFiles([]);
    setProcessedReports([]);
    setImportError(null);
    setProcessingError(null);
  }

  return (
    <div className="application-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-mark">
            K
          </div>

          <div className="brand-information">
            <strong>
              KUBO
            </strong>

            <span>
              Analytics
            </span>
          </div>
        </div>

        <div className="project-selector">
          <span className="project-selector-label">
            Projeto atual
          </span>

          <button
            className="project-selector-button"
            type="button"
            title="Selecionar projeto"
          >
            <span className="project-avatar">
              KS
            </span>

            <span className="project-name">
              Kubo Store
            </span>

            <span className="project-arrow">
              ⌄
            </span>
          </button>
        </div>

        <nav
          className="sidebar-navigation"
          aria-label="Navegação principal"
        >
          <span className="navigation-title">
            Análises
          </span>

          {navigationItems
            .slice(0, 7)
            .map((item) => (
              <button
                className={
                  activeSection ===
                  item.id
                    ? 'navigation-button navigation-button-active'
                    : 'navigation-button'
                }
                key={item.id}
                type="button"
                onClick={() =>
                  openSection(
                    item.id,
                  )
                }
              >
                <span className="navigation-icon">
                  {item.abbreviation}
                </span>

                <span>
                  {item.label}
                </span>
              </button>
            ))}

          <div className="navigation-separator" />

          {navigationItems
            .slice(7)
            .map((item) => (
              <button
                className={
                  activeSection ===
                  item.id
                    ? 'navigation-button navigation-button-active'
                    : 'navigation-button'
                }
                key={item.id}
                type="button"
                onClick={() =>
                  openSection(
                    item.id,
                  )
                }
              >
                <span className="navigation-icon">
                  {item.abbreviation}
                </span>

                <span>
                  {item.label}
                </span>
              </button>
            ))}
        </nav>

        <div className="sidebar-footer">
          <div className="system-status">
            <span className="system-status-indicator" />

            <div>
              <strong>
                Sistema local
              </strong>

              <span>
                Funcionando normalmente
              </span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="current-date">
              {formattedDate}
            </p>

            <h1>
              {activeNavigationItem
                ?.label ??
                'Kubo Analytics'}
            </h1>

            <p className="page-description">
              {
                sectionDescriptions[
                  activeSection
                ]
              }
            </p>
          </div>

          <div className="topbar-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={() =>
                openSection('ai')
              }
            >
              Abrir análise da IA
            </button>

            <button
              className="primary-button"
              type="button"
              onClick={() =>
                openSection(
                  'imports',
                )
              }
            >
              Importar relatório
            </button>
          </div>
        </header>

        {activeSection ===
          'overview' && (
          <OverviewContent
            onOpenSection={
              openSection
            }
          />
        )}

        {activeSection ===
          'imports' && (
          <ImportsContent
            selectedFiles={
              selectedFiles
            }
            analyzedFiles={
              analyzedFiles
            }
            processedReports={
              processedReports
            }
            isSelectingFiles={
              isSelectingFiles
            }
            isAnalyzingFiles={
              isAnalyzingFiles
            }
            isProcessingReports={
              isProcessingReports
            }
            error={
              importError
            }
            processingError={
              processingError
            }
            onSelectFiles={
              selectImportFiles
            }
            onAnalyzeFiles={
              analyzeSelectedFiles
            }
            onProcessReports={
              processShopeeReports
            }
            onRemoveFile={
              removeSelectedFile
            }
            onClearFiles={
              clearSelectedFiles
            }
          />
        )}

        {activeSection ===
          'history' && (
          <OperationHistoryPanel
            refreshKey={
              operationHistoryRefreshKey
            }
          />
        )}

        {activeSection ===
          'profitability' && (
          <div className="dashboard-content">
            <ProfitabilityPanel
              refreshKey={
                profitabilityRefreshKey
              }
              onRefreshed={
                refreshOperationHistory
              }
            />
            <CostsPanel
              onDataChanged={() => {
                setProfitabilityRefreshKey(
                  (currentKey) =>
                    currentKey + 1,
                );
                refreshOperationHistory();
              }}
            />
          </div>
        )}

        {activeSection ===
          'settings' && (
          <DatabaseHealthPanel />
        )}

        {activeSection !==
          'overview' &&
          activeSection !==
            'imports' &&
          activeSection !==
            'profitability' &&
          activeSection !==
            'settings' && (
            <SectionPlaceholder
              activeSection={
                activeSection
              }
              title={
                activeNavigationItem
                  ?.label ??
                'Módulo'
              }
            />
          )}
      </main>
    </div>
  );
}

interface OverviewContentProps {
  onOpenSection:
    (section: SectionId) => void;
}

function OverviewContent({
  onOpenSection,
}: OverviewContentProps) {
  return (
    <div className="dashboard-content">
      <OverviewDashboardPanel />
      <TransactionBreakdownPanel />

      <SavedImportsPanel />

      <section className="dashboard-grid dashboard-grid-bottom">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Próximos passos
              </span>

              <h2>
                Continue configurando
                sua análise
              </h2>
            </div>
          </div>

          <div className="steps-list">
            <button
              className="step-item"
              type="button"
              onClick={() =>
                onOpenSection(
                  'imports',
                )
              }
            >
              <span className="step-number">
                1
              </span>

              <span className="step-information">
                <strong>
                  Importe novos períodos
                </strong>

                <span>
                  Adicione outros relatórios
                  da Shopee para ampliar o
                  histórico analisado.
                </span>
              </span>

              <span className="step-arrow">
                →
              </span>
            </button>

            <button
              className="step-item"
              type="button"
              onClick={() =>
                onOpenSection(
                  'profitability',
                )
              }
            >
              <span className="step-number">
                2
              </span>

              <span className="step-information">
                <strong>
                  Cadastre os custos
                </strong>

                <span>
                  Informe custo dos
                  produtos, taxas e
                  despesas da operação.
                </span>
              </span>

              <span className="step-arrow">
                →
              </span>
            </button>

            <button
              className="step-item"
              type="button"
              onClick={() =>
                onOpenSection(
                  'ai',
                )
              }
            >
              <span className="step-number">
                3
              </span>

              <span className="step-information">
                <strong>
                  Gere o diagnóstico
                </strong>

                <span>
                  Receba uma análise
                  crítica da operação.
                </span>
              </span>

              <span className="step-arrow">
                →
              </span>
            </button>
          </div>
        </article>

        <article className="panel ai-panel">
          <div className="ai-badge">
            IA
          </div>

          <span className="panel-eyebrow">
            Analista inteligente
          </span>

          <h2>
            Transforme métricas em
            decisões
          </h2>

          <p>
            A inteligência artificial
            mostrará problemas,
            oportunidades e ações
            prioritárias com base nos
            indicadores da operação.
          </p>

          <button
            className="secondary-button"
            type="button"
            onClick={() =>
              onOpenSection('ai')
            }
          >
            Conhecer o módulo
          </button>
        </article>
      </section>
    </div>
  );
}

interface ImportsContentProps {
  selectedFiles:
    SelectedImportFile[];

  analyzedFiles:
    ImportFileAnalysis[];

  processedReports:
    ProcessedShopeeReport[];

  isSelectingFiles:
    boolean;

  isAnalyzingFiles:
    boolean;

  isProcessingReports:
    boolean;

  error:
    string | null;

  processingError:
    string | null;

  onSelectFiles:
    () => Promise<void>;

  onAnalyzeFiles:
    () => Promise<void>;

  onProcessReports:
    () => Promise<void>;

  onRemoveFile:
    (filePath: string) => void;

  onClearFiles:
    () => void;
}

function ImportsContent({
  selectedFiles,
  analyzedFiles,
  processedReports,
  isSelectingFiles,
  isAnalyzingFiles,
  isProcessingReports,
  error,
  processingError,
  onSelectFiles,
  onAnalyzeFiles,
  onProcessReports,
  onRemoveFile,
  onClearFiles,
}: ImportsContentProps) {
  const successfulFiles =
    analyzedFiles.filter(
      (analysis) =>
        analysis.status ===
        'ready',
    );

  const filesWithError =
    analyzedFiles.filter(
      (analysis) =>
        analysis.status ===
        'error',
    );

  const allAnalyzedSheets =
    successfulFiles.flatMap(
      (analysis) =>
        analysis.sheets,
    );

  const identifiedSheets =
    allAnalyzedSheets.filter(
      (sheet) =>
        sheet.identification
          .reportType !==
        'unknown',
    );

  const unidentifiedSheets =
    allAnalyzedSheets.filter(
      (sheet) =>
        sheet.identification
          .reportType ===
        'unknown',
    );

  const totalSheets =
    allAnalyzedSheets.length;

  const totalDataRows =
    successfulFiles.reduce(
      (
        fileTotal,
        analysis,
      ) =>
        fileTotal +
        analysis.sheets.reduce(
          (
            sheetTotal,
            sheet,
          ) =>
            sheetTotal +
            sheet.dataRowCount,
          0,
        ),
      0,
    );

  const processedSummary =
    processedReports.reduce(
      (
        currentSummary,
        report,
      ) => {
        const commonSummary = {
          totalRows:
            currentSummary.totalRows +
            report.result.summary
              .totalRows,

          parsedRows:
            currentSummary.parsedRows +
            report.result.summary
              .parsedRows,

          invalidRows:
            currentSummary.invalidRows +
            report.result.summary
              .invalidRows,

          inflow:
            currentSummary.inflow,

          outflow:
            currentSummary.outflow,

          netMovement:
            currentSummary.netMovement,

          orders:
            currentSummary.orders,

          orderItems:
            currentSummary.orderItems,
        };

        if (
          isShopeeBalanceResult(
            report.result,
          )
        ) {
          return {
            ...commonSummary,

            inflow:
              commonSummary.inflow +
              report.result.summary
                .inflow,

            outflow:
              commonSummary.outflow +
              report.result.summary
                .outflow,

            netMovement:
              commonSummary.netMovement +
              report.result.summary
                .netMovement,
          };
        }

        return {
          ...commonSummary,

          orders:
            commonSummary.orders +
            report.result.summary
              .uniqueOrders,

          orderItems:
            commonSummary.orderItems +
            report.result.summary
              .parsedRows,
        };
      },

      {
        totalRows: 0,
        parsedRows: 0,
        invalidRows: 0,
        inflow: 0,
        outflow: 0,
        netMovement: 0,
        orders: 0,
        orderItems: 0,
      },
    );

  const [
    problemLevelFilter,
    setProblemLevelFilter,
  ] = useState('');

  const [
    problemSearch,
    setProblemSearch,
  ] = useState('');

  const importProblems:
  ImportProblem[] =
    processedReports.flatMap(
      (report) =>
        (report.result.problems ?? [])
          .map(
            (problem) => ({
              ...problem,
              fileName:
                problem.fileName ??
                report.fileName,
              sheetName:
                problem.sheetName ??
                report.sheetName,
              reportType:
                report.reportType,
            }),
          ),
    );

  const filteredImportProblems =
    importProblems.filter(
      (problem) => {
        if (
          problemLevelFilter &&
          problem.level !==
            problemLevelFilter
        ) {
          return false;
        }

        const searchText =
          problemSearch
            .trim()
            .toLowerCase();

        if (!searchText) {
          return true;
        }

        return [
          problem.code,
          problem.columnName,
          problem.friendlyMessage,
          problem.technicalMessage,
          problem.suggestion,
          problem.receivedValue,
          String(problem.rowNumber ?? ''),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(searchText);
      },
    );

  function exportImportProblems() {
    if (filteredImportProblems.length === 0) {
      return;
    }

    const csv =
      exportImportProblemsToCsv(
        filteredImportProblems,
      );

    const blob =
      new Blob(
        [
          csv,
        ],
        {
          type:
            'text/csv;charset=utf-8',
        },
      );

    const url =
      URL.createObjectURL(
        blob,
      );

    const link =
      document.createElement(
        'a',
      );

    link.href =
      url;
    link.download =
      createImportProblemsCsvFileName(
        filteredImportProblems[0]
          .reportType,
      );
    link.click();
    URL.revokeObjectURL(
      url,
    );
  }

  return (
    <div className="dashboard-content">
      <section className="metrics-grid">
        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Arquivos selecionados
            </span>

            <span className="metric-status metric-status-neutral" />
          </div>

          <strong className="metric-value">
            {selectedFiles.length}
          </strong>

          <span className="metric-description">
            Relatórios adicionados
            para análise
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Arquivos analisados
            </span>

            <span
              className={
                successfulFiles.length >
                0
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {successfulFiles.length}
          </strong>

          <span className="metric-description">
            Arquivos lidos
            corretamente
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Relatórios identificados
            </span>

            <span
              className={
                identifiedSheets.length >
                0
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {identifiedSheets.length}
          </strong>

          <span className="metric-description">
            Tipos de relatório
            reconhecidos
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Linhas de dados
            </span>

            <span
              className={
                filesWithError.length >
                  0 ||
                unidentifiedSheets.length >
                  0
                  ? 'metric-status metric-status-warning'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {totalDataRows.toLocaleString(
              'pt-BR',
            )}
          </strong>

          <span className="metric-description">
            Desconsiderando os
            cabeçalhos
          </span>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Arquivos de origem
              </span>

              <h2>
                Relatórios selecionados
              </h2>
            </div>

            {selectedFiles.length >
              0 && (
              <button
                className="text-button"
                type="button"
                onClick={
                  onClearFiles
                }
              >
                Limpar lista
              </button>
            )}
          </div>

          {selectedFiles.length ===
          0 ? (
            <div className="empty-chart">
              <div className="placeholder-icon">
                XLS
              </div>

              <strong>
                Nenhum arquivo
                selecionado
              </strong>

              <p>
                Selecione relatórios
                em XLSX, XLS ou CSV
                exportados do
                marketplace.
              </p>

              <button
                className="primary-button"
                type="button"
                disabled={
                  isSelectingFiles
                }
                onClick={() => {
                  void onSelectFiles();
                }}
              >
                {isSelectingFiles
                  ? 'Abrindo seletor...'
                  : 'Selecionar arquivos'}
              </button>
            </div>
          ) : (
            <div className="steps-list">
              {selectedFiles.map(
                (file) => {
                  const analysis =
                    analyzedFiles.find(
                      (item) =>
                        item.file.path ===
                        file.path,
                    );

                  const identification =
                    analysis?.sheets.find(
                      (sheet) =>
                        sheet
                          .identification
                          .reportType !==
                        'unknown',
                    )?.identification;

                  return (
                    <div
                      className="step-item"
                      key={file.path}
                      title={file.path}
                    >
                      <span className="step-number">
                        {file.extension
                          .toUpperCase()
                          .slice(
                            0,
                            4,
                          ) ||
                          'ARQ'}
                      </span>

                      <span className="step-information">
                        <strong>
                          {file.name}
                        </strong>

                        <span>
                          {formatFileSize(
                            file.size,
                          )}
                          {' · '}
                          {file.extension.toUpperCase()}

                          {analysis
                            ?.status ===
                            'ready' &&
                            ` · ${analysis.sheetCount} aba(s)`}

                          {analysis
                            ?.status ===
                            'error' &&
                            ' · Erro na leitura'}
                        </span>

                        {identification && (
                          <span>
                            {
                              identification.label
                            }
                            {' · '}
                            Confiança:{' '}
                            {formatConfidence(
                              identification.confidence,
                            )}
                          </span>
                        )}
                      </span>

                      <button
                        className="text-button"
                        type="button"
                        onClick={() =>
                          onRemoveFile(
                            file.path,
                          )
                        }
                      >
                        Remover
                      </button>
                    </div>
                  );
                },
              )}

              <button
                className="secondary-button"
                type="button"
                disabled={
                  isSelectingFiles
                }
                onClick={() => {
                  void onSelectFiles();
                }}
              >
                {isSelectingFiles
                  ? 'Abrindo seletor...'
                  : 'Adicionar mais arquivos'}
              </button>

              <button
                className="primary-button"
                type="button"
                disabled={
                  isAnalyzingFiles ||
                  selectedFiles.length ===
                    0
                }
                onClick={() => {
                  void onAnalyzeFiles();
                }}
              >
                {isAnalyzingFiles
                  ? 'Analisando planilhas...'
                  : 'Analisar arquivos selecionados'}
              </button>

              {identifiedSheets.length >
                0 && (
                <button
                  className="primary-button"
                  type="button"
                  disabled={
                    isProcessingReports
                  }
                  onClick={() => {
                    void onProcessReports();
                  }}
                >
                  {isProcessingReports
                     ? 'Processando e salvando...'
                     : 'Processar e salvar transações'}
                </button>
              )}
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

          {processingError && (
            <div
              className="development-label"
              role="alert"
              aria-live="polite"
            >
              {processingError}
            </div>
          )}
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Etapas
              </span>

              <h2>
                Preparação da
                importação
              </h2>
            </div>

            <span className="alert-count">
              {
                processedReports.length
              }
            </span>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                1
              </span>

              <span className="step-information">
                <strong>
                  Selecionar arquivos
                </strong>

                <span>
                  Relatórios XLSX,
                  XLS ou CSV.
                </span>
              </span>

              <span className="step-arrow">
                {selectedFiles.length >
                0
                  ? '✓'
                  : '—'}
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                2
              </span>

              <span className="step-information">
                <strong>
                  Ler estrutura
                </strong>

                <span>
                  Identificar abas,
                  linhas e colunas.
                </span>
              </span>

              <span className="step-arrow">
                {successfulFiles.length >
                0
                  ? '✓'
                  : '—'}
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                3
              </span>

              <span className="step-information">
                <strong>
                  Identificar relatório
                </strong>

                <span>
                  {identifiedSheets.length >
                  0
                    ? `${identifiedSheets.length} relatório(s) reconhecido(s).`
                    : 'Nenhum relatório reconhecido.'}
                </span>
              </span>

              <span className="step-arrow">
                {identifiedSheets.length >
                0
                  ? '✓'
                  : '—'}
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                4
              </span>

              <span className="step-information">
                <strong>
                  Processar transações
                </strong>

                <span>
                  {processedReports.length >
                  0
                    ? `${processedSummary.parsedRows.toLocaleString('pt-BR')} linha(s) processada(s).`
                    : 'Aguardando processamento.'}
                </span>
              </span>

              <span className="step-arrow">
                {processedReports.length >
                0
                  ? '✓'
                  : '—'}
              </span>
            </div>

            <div className="step-item">
              <span className="step-number">
                5
              </span>

              <span className="step-information">
                <strong>
                  Salvar no projeto
                </strong>

                <span>
                  Banco de dados ainda
                  não configurado.
                </span>
              </span>

              <span className="step-arrow">
                —
              </span>
            </div>
          </div>
        </article>
      </section>

      {processedReports.length >
        0 && (
        <>
          <section className="metrics-grid">
            <article className="metric-card">
              <div className="metric-card-header">
                <span>
                  Transações processadas
                </span>

                <span className="metric-status metric-status-positive" />
              </div>

              <strong className="metric-value">
                {processedSummary.parsedRows.toLocaleString(
                  'pt-BR',
                )}
              </strong>

              <span className="metric-description">
                De{' '}
                {processedSummary.totalRows.toLocaleString(
                  'pt-BR',
                )}{' '}
                linha(s) encontradas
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
                  processedSummary.inflow,
                )}
              </strong>

              <span className="metric-description">
                Movimentações
                classificadas como entrada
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
                  processedSummary.outflow,
                )}
              </strong>

              <span className="metric-description">
                Movimentações
                classificadas como saída
              </span>
            </article>

            <article className="metric-card">
              <div className="metric-card-header">
                <span>
                  Movimento líquido
                </span>

                <span
                  className={
                    processedSummary.netMovement >=
                    0
                      ? 'metric-status metric-status-positive'
                      : 'metric-status metric-status-warning'
                  }
                />
              </div>

              <strong className="metric-value">
                {formatCurrency(
                  processedSummary.netMovement,
                )}
              </strong>

              <span className="metric-description">
                Entradas menos saídas
              </span>
            </article>
          </section>

          <section className="dashboard-grid">
            <article className="panel performance-panel">
              <div className="panel-header">
                <div>
                  <span className="panel-eyebrow">
                    Resultado financeiro
                  </span>

                  <h2>
                    Resumo das transações
                  </h2>
                </div>

                <span className="alert-count">
                  {
                    processedReports.length
                  }
                </span>
              </div>

              <div className="steps-list">
                {processedReports.map(
                  (report) => (
                    <div
                      className="step-item"
                      key={report.key}
                    >
                      <span className="step-number">
                        OK
                      </span>

                      <span className="step-information">
                        <strong>
                          {
                            report.fileName
                          }
                        </strong>

                        <span>
                          Aba:{' '}
                          {
                            report.sheetName
                          }
                        </span>

                        <span>
                          Processadas:{' '}
                          {report.result.summary.parsedRows.toLocaleString(
                            'pt-BR',
                          )}
                          {' · '}
                          Inválidas:{' '}
                          {report.result.summary.invalidRows.toLocaleString(
                            'pt-BR',
                          )}
                        </span>

                        <span>
                          {isShopeeOrdersResult(report.result)
                            ? 'Pedidos'
                            : 'Entradas'}
                          :{' '}
                          {isShopeeBalanceResult(report.result)
                            ? formatCurrency(
                              report.result.summary.inflow,
                            )
                            : report.result.summary.uniqueOrders.toLocaleString(
                              'pt-BR',
                            )}
                          {' · '}
                          {isShopeeOrdersResult(report.result)
                            ? 'Itens'
                            : 'Saídas'}
                          :{' '}
                          {isShopeeBalanceResult(report.result)
                            ? formatCurrency(
                              report.result.summary.outflow,
                            )
                            : report.result.summary.parsedRows.toLocaleString(
                              'pt-BR',
                            )}
                        </span>

                        <span>
                          {isShopeeOrdersResult(report.result)
                            ? 'Faturamento'
                            : 'Movimento líquido'}
                          :{' '}
                          {formatCurrency(
                            isShopeeBalanceResult(report.result)
                              ? report.result.summary.netMovement
                              : report.result.summary.productSubtotal,
                          )}
                        </span>

                        <span>
                          {isShopeeOrdersResult(report.result)
                            ? 'Taxas do pedido'
                            : 'Saldo após a última transação lida'}
                          :{' '}
                          {formatCurrency(
                            isShopeeBalanceResult(report.result)
                              ? report.result.summary.endingBalance
                              : (
                                report.result.summary.transactionFees +
                                report.result.summary.netCommissionFees +
                                report.result.summary.netServiceFees
                              ),
                          )}
                        </span>
                          <span>
                              Banco de dados:{' '}
                              {report.saveResponse.message}
                           </span>




                      </span>

                      <span className="step-arrow">
                        ✓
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
                    Validação
                  </span>

                  <h2>
                    Qualidade dos dados
                  </h2>
                </div>
              </div>

              <div className="steps-list">
                <div className="step-item">
                  <span className="step-number">
                    OK
                  </span>

                  <span className="step-information">
                    <strong>
                      Linhas processadas
                    </strong>

                    <span>
                      {processedSummary.parsedRows.toLocaleString(
                        'pt-BR',
                      )}{' '}
                      registro(s) convertido(s).
                    </span>
                  </span>
                </div>

                <div className="step-item">
                  <span className="step-number">
                    !
                  </span>

                  <span className="step-information">
                    <strong>
                      Linhas inválidas
                    </strong>

                    <span>
                      {processedSummary.invalidRows.toLocaleString(
                        'pt-BR',
                      )}{' '}
                      linha(s) não puderam
                      ser convertidas.
                    </span>
                  </span>

                  <span className="step-arrow">
                    {processedSummary.invalidRows ===
                    0
                      ? '✓'
                      : '!'}
                  </span>
                </div>

                <div className="step-item">
                  <span className="step-number">
                    ARQ
                  </span>

                  <span className="step-information">
                    <strong>
                      Relatórios processados
                    </strong>

                    <span>
                      {
                        processedReports.length
                      }{' '}
                      relatório(s) convertido(s).
                    </span>
                  </span>
                </div>
              </div>
            </article>
          </section>
        </>
      )}

      {processedReports.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Problemas de importacao
              </span>

              <h2>
                Detalhes das linhas e colunas
              </h2>
            </div>

            <button
              className="secondary-button"
              type="button"
              disabled={
                filteredImportProblems.length ===
                0
              }
              onClick={exportImportProblems}
            >
              Exportar CSV
            </button>
          </div>

          <div className="metrics-grid">
            <article className="metric-card">
              <span>
                Linhas validas
              </span>
              <strong className="metric-value">
                {processedReports
                  .reduce(
                    (total, report) =>
                      total +
                      report.result.summary
                        .parsedRows,
                    0,
                  )
                  .toLocaleString('pt-BR')}
              </strong>
            </article>

            <article className="metric-card">
              <span>
                Linhas rejeitadas
              </span>
              <strong className="metric-value">
                {processedReports
                  .reduce(
                    (total, report) =>
                      total +
                      report.result.summary
                        .invalidRows,
                    0,
                  )
                  .toLocaleString('pt-BR')}
              </strong>
            </article>

            <article className="metric-card">
              <span>
                Avisos
              </span>
              <strong className="metric-value">
                {importProblems
                  .filter(
                    (problem) =>
                      problem.level ===
                      'warning',
                  )
                  .length.toLocaleString(
                    'pt-BR',
                  )}
              </strong>
            </article>

            <article className="metric-card">
              <span>
                Erros
              </span>
              <strong className="metric-value">
                {importProblems
                  .filter(
                    (problem) =>
                      problem.level ===
                      'error',
                  )
                  .length.toLocaleString(
                    'pt-BR',
                  )}
              </strong>
            </article>
          </div>

          <div className="controls-grid">
            <label>
              Nivel
              <select
                value={problemLevelFilter}
                onChange={(event) =>
                  setProblemLevelFilter(
                    event.target.value,
                  )
                }
              >
                <option value="">
                  Todos
                </option>
                <option value="warning">
                  Avisos
                </option>
                <option value="error">
                  Erros
                </option>
              </select>
            </label>

            <label>
              Buscar
              <input
                type="search"
                value={problemSearch}
                onChange={(event) =>
                  setProblemSearch(
                    event.target.value,
                  )
                }
                placeholder="Codigo, linha, coluna ou mensagem"
              />
            </label>
          </div>

          {importProblems.length === 0 ? (
            <div className="empty-chart">
              Nenhum problema detalhado registrado.
            </div>
          ) : filteredImportProblems.length === 0 ? (
            <div className="empty-chart">
              Nenhum problema encontrado para os filtros.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      Nivel
                    </th>
                    <th>
                      Codigo
                    </th>
                    <th>
                      Arquivo
                    </th>
                    <th>
                      Linha
                    </th>
                    <th>
                      Coluna
                    </th>
                    <th>
                      Valor
                    </th>
                    <th>
                      Mensagem
                    </th>
                    <th>
                      Sugestao
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredImportProblems.map(
                    (problem, index) => (
                      <tr
                        key={`${problem.code}-${problem.rowNumber ?? 'x'}-${index}`}
                      >
                        <td>
                          {problem.level ===
                          'warning'
                            ? 'Aviso'
                            : 'Erro'}
                        </td>
                        <td>
                          {problem.code}
                        </td>
                        <td>
                          {problem.fileName ?? '-'}
                        </td>
                        <td>
                          {problem.rowNumber ?? '-'}
                        </td>
                        <td>
                          {problem.columnName ?? '-'}
                        </td>
                        <td>
                          {problem.receivedValue ?? '-'}
                        </td>
                        <td>
                          {problem.friendlyMessage}
                        </td>
                        <td>
                          {problem.suggestion}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {analyzedFiles.length >
        0 && (
        <section className="dashboard-grid">
          <article className="panel performance-panel">
            <div className="panel-header">
              <div>
                <span className="panel-eyebrow">
                  Resultado da leitura
                </span>

                <h2>
                  Estrutura das planilhas
                </h2>
              </div>

              <span className="alert-count">
                {
                  analyzedFiles.length
                }
              </span>
            </div>

            <div className="steps-list">
              {analyzedFiles.map(
                (analysis) => (
                  <div
                    className="step-item"
                    key={
                      analysis.file.path
                    }
                  >
                    <span className="step-number">
                      {analysis.status ===
                      'ready'
                        ? 'OK'
                        : '!'}
                    </span>

                    <span className="step-information">
                      <strong>
                        {
                          analysis.file
                            .name
                        }
                      </strong>

                      <span>
                        {analysis.status ===
                        'ready'
                          ? `${analysis.sheetCount} aba(s) identificada(s)`
                          : analysis.error ??
                            'Erro desconhecido'}
                      </span>
                    </span>

                    <span className="step-arrow">
                      {analysis.status ===
                      'ready'
                        ? '✓'
                        : '×'}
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
                  Validação
                </span>

                <h2>
                  Situação dos arquivos
                </h2>
              </div>
            </div>

            <div className="steps-list">
              <div className="step-item">
                <span className="step-number">
                  OK
                </span>

                <span className="step-information">
                  <strong>
                    Leitura concluída
                  </strong>

                  <span>
                    {
                      successfulFiles.length
                    }{' '}
                    arquivo(s) processado(s)
                    corretamente.
                  </span>
                </span>
              </div>

              <div className="step-item">
                <span className="step-number">
                  ID
                </span>

                <span className="step-information">
                  <strong>
                    Relatórios reconhecidos
                  </strong>

                  <span>
                    {
                      identifiedSheets.length
                    }{' '}
                    tipo(s) identificado(s).
                  </span>
                </span>
              </div>

              <div className="step-item">
                <span className="step-number">
                  ?
                </span>

                <span className="step-information">
                  <strong>
                    Não identificados
                  </strong>

                  <span>
                    {
                      unidentifiedSheets.length
                    }{' '}
                    aba(s) ainda sem
                    classificação.
                  </span>
                </span>
              </div>

              <div className="step-item">
                <span className="step-number">
                  !
                </span>

                <span className="step-information">
                  <strong>
                    Arquivos com erro
                  </strong>

                  <span>
                    {
                      filesWithError.length
                    }{' '}
                    arquivo(s) não puderam
                    ser lidos.
                  </span>
                </span>
              </div>
            </div>
          </article>
        </section>
      )}

      {successfulFiles.map(
        (analysis) => (
          <section
            className="panel"
            key={
              analysis.file.path
            }
          >
            <div className="panel-header">
              <div>
                <span className="panel-eyebrow">
                  Arquivo analisado
                </span>

                <h2>
                  {
                    analysis.file
                      .name
                  }
                </h2>
              </div>

              <span className="alert-count">
                {
                  analysis.sheetCount
                }
              </span>
            </div>

            <div className="steps-list">
              {analysis.sheets.map(
                (sheet) => {
                  const isIdentified =
                    sheet
                      .identification
                      .reportType !==
                    'unknown';

                  return (
                    <div
                      className="step-item"
                      key={
                        `${analysis.file.path}-` +
                        `${sheet.name}`
                      }
                    >
                      <span className="step-number">
                        {isIdentified
                          ? 'ID'
                          : 'ABA'}
                      </span>

                      <span className="step-information">
                        <strong>
                          {sheet.name}
                        </strong>

                        <span>
                          {sheet.dataRowCount.toLocaleString(
                            'pt-BR',
                          )}{' '}
                          linha(s) de dados
                          {' · '}
                          {
                            sheet.columnCount
                          }{' '}
                          coluna(s)
                        </span>

                        <span>
                          Identificação:{' '}
                          {
                            sheet
                              .identification
                              .label
                          }
                        </span>

                        <span>
                          Confiança:{' '}
                          {formatConfidence(
                            sheet
                              .identification
                              .confidence,
                          )}
                        </span>

                        <span>
                          Cabeçalhos:{' '}
                          {getVisibleHeaders(
                            sheet.headers,
                          )}
                        </span>
                      </span>

                      <span className="step-arrow">
                        {isIdentified
                          ? '✓'
                          : '?'}
                      </span>
                    </div>
                  );
                },
              )}
            </div>
          </section>
        ),
      )}

      {totalSheets > 0 && (
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Resumo da classificação
              </span>

              <h2>
                Identificação automática
              </h2>
            </div>

            <span className="alert-count">
              {totalSheets}
            </span>
          </div>

          <div className="steps-list">
            <div className="step-item">
              <span className="step-number">
                ID
              </span>

              <span className="step-information">
                <strong>
                  Relatórios reconhecidos
                </strong>

                <span>
                  {
                    identifiedSheets.length
                  }{' '}
                  de {totalSheets} aba(s)
                  reconhecida(s)
                  automaticamente.
                </span>
              </span>

              <span className="step-arrow">
                {identifiedSheets.length ===
                totalSheets
                  ? '✓'
                  : '—'}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

interface SectionPlaceholderProps {
  activeSection:
    SectionId;

  title:
    string;
}

function SectionPlaceholder({
  activeSection,
  title,
}: SectionPlaceholderProps) {
  const content: Record<
    Exclude<
      SectionId,
      'overview'
    >,
    {
      abbreviation: string;
      message: string;
    }
  > = {
    imports: {
      abbreviation: 'IM',
      message:
        'Aqui será realizada a importação dos relatórios de cada marketplace.',
    },
    ads: {
      abbreviation: 'AD',
      message:
        'Aqui serão exibidas as campanhas, métricas e recomendações de anúncios.',
    },
    products: {
      abbreviation: 'PR',
      message:
        'Aqui serão organizados os produtos, SKUs, vendas e custos.',
    },
    profitability: {
      abbreviation: 'RE',
      message:
        'Aqui serão calculados margem, lucro, taxas e ponto de equilíbrio.',
    },
    history: {
      abbreviation: 'HI',
      message:
        'Aqui serao consultadas execucoes, auditoria e comparacoes de importacao.',
    },
    inventory: {
      abbreviation: 'ES',
      message:
        'Aqui serão monitorados estoque, giro, cobertura e risco de ruptura.',
    },
    ai: {
      abbreviation: 'IA',
      message:
        'Aqui serão salvos os diagnósticos e planos de ação gerados pela IA.',
    },
    settings: {
      abbreviation: 'CF',
      message:
        'Aqui serão configurados projetos, marketplaces e integrações.',
    },
  };

  if (
    activeSection ===
    'overview'
  ) {
    return null;
  }

  const sectionContent =
    content[activeSection];

  return (
    <section className="section-placeholder">
      <div className="placeholder-icon">
        {
          sectionContent.abbreviation
        }
      </div>

      <span className="panel-eyebrow">
        Módulo em preparação
      </span>

      <h2>
        {title}
      </h2>

      <p>
        {sectionContent.message}
      </p>

      <span className="development-label">
        Estrutura visual concluída
      </span>
    </section>
  );
}

export default App;
