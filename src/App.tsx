import { useState } from 'react';

import type {
  ImportFileAnalysis,
  SelectedImportFile,
} from './shared/imports';

type SectionId =
  | 'overview'
  | 'imports'
  | 'ads'
  | 'products'
  | 'profitability'
  | 'inventory'
  | 'ai'
  | 'settings';

interface NavigationItem {
  id: SectionId;
  label: string;
  abbreviation: string;
}

interface MetricCard {
  title: string;
  value: string;
  description: string;
  status: 'neutral' | 'positive' | 'warning';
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

const metricCards: MetricCard[] = [
  {
    title: 'Investimento em anúncios',
    value: 'R$ 0,00',
    description: 'Nenhum período importado',
    status: 'neutral',
  },
  {
    title: 'Receita atribuída',
    value: 'R$ 0,00',
    description: 'Aguardando dados de vendas',
    status: 'neutral',
  },
  {
    title: 'ROAS',
    value: '0,00x',
    description: 'Retorno sobre anúncios',
    status: 'neutral',
  },
  {
    title: 'Lucro após anúncios',
    value: 'R$ 0,00',
    description: 'Custos ainda não informados',
    status: 'neutral',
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
  inventory:
    'Acompanhe cobertura de estoque, giro, ruptura e necessidade de reposição.',
  ai:
    'Receba diagnósticos críticos, oportunidades e planos de ação baseados nos dados.',
  settings:
    'Gerencie projetos, marketplaces, custos, integrações e preferências.',
};

function formatFileSize(sizeInBytes: number): string {
  if (sizeInBytes < 1024) {
    return `${sizeInBytes} bytes`;
  }

  const sizeInKilobytes = sizeInBytes / 1024;

  if (sizeInKilobytes < 1024) {
    return `${sizeInKilobytes.toFixed(1)} KB`;
  }

  const sizeInMegabytes = sizeInKilobytes / 1024;

  return `${sizeInMegabytes.toFixed(2)} MB`;
}

function formatConfidence(confidence: number): string {
  const percentage = Math.round(
    Math.max(0, Math.min(confidence, 1)) * 100,
  );

  return `${percentage}%`;
}

function getVisibleHeaders(headers: string[]): string {
  if (headers.length === 0) {
    return 'Nenhum cabeçalho identificado';
  }

  const maximumVisibleHeaders = 8;

  const visibleHeaders = headers.slice(
    0,
    maximumVisibleHeaders,
  );

  const remainingHeaders =
    headers.length - visibleHeaders.length;

  if (remainingHeaders <= 0) {
    return visibleHeaders.join(' · ');
  }

  return (
    `${visibleHeaders.join(' · ')} ` +
    `e mais ${remainingHeaders}`
  );
}

function App() {
  const [activeSection, setActiveSection] =
    useState<SectionId>('overview');

  const [selectedFiles, setSelectedFiles] =
    useState<SelectedImportFile[]>([]);

  const [analyzedFiles, setAnalyzedFiles] =
    useState<ImportFileAnalysis[]>([]);

  const [isSelectingFiles, setIsSelectingFiles] =
    useState(false);

  const [isAnalyzingFiles, setIsAnalyzingFiles] =
    useState(false);

  const [importError, setImportError] =
    useState<string | null>(null);

  const activeNavigationItem = navigationItems.find(
    (item) => item.id === activeSection,
  );

  const formattedDate = new Intl.DateTimeFormat(
    'pt-BR',
    {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    },
  ).format(new Date());

  function openSection(section: SectionId) {
    setActiveSection(section);
  }

  async function selectImportFiles() {
    setIsSelectingFiles(true);
    setImportError(null);

    try {
      const result =
        await window.kuboAPI.selectImportFiles();

      if (result.error) {
        setImportError(result.error);
        return;
      }

      if (result.canceled) {
        return;
      }

      setSelectedFiles((currentFiles) => {
        const filesByPath = new Map<
          string,
          SelectedImportFile
        >();

        currentFiles.forEach((file) => {
          filesByPath.set(
            file.path.toLowerCase(),
            file,
          );
        });

        result.files.forEach((file) => {
          filesByPath.set(
            file.path.toLowerCase(),
            file,
          );
        });

        return Array.from(filesByPath.values());
      });

      setAnalyzedFiles([]);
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
    if (selectedFiles.length === 0) {
      setImportError(
        'Selecione pelo menos um arquivo antes de iniciar a análise.',
      );

      return;
    }

    setIsAnalyzingFiles(true);
    setImportError(null);

    try {
      const result =
        await window.kuboAPI.analyzeImportFiles(
          selectedFiles.map((file) => file.path),
        );

      if (result.error) {
        setImportError(result.error);
      }

      setAnalyzedFiles(result.files);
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

  function removeSelectedFile(filePath: string) {
    setSelectedFiles((currentFiles) =>
      currentFiles.filter(
        (file) => file.path !== filePath,
      ),
    );

    setAnalyzedFiles((currentFiles) =>
      currentFiles.filter(
        (analysis) =>
          analysis.file.path !== filePath,
      ),
    );

    setImportError(null);
  }

  function clearSelectedFiles() {
    setSelectedFiles([]);
    setAnalyzedFiles([]);
    setImportError(null);
  }

  return (
    <div className="application-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-mark">
            K
          </div>

          <div className="brand-information">
            <strong>KUBO</strong>
            <span>Analytics</span>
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
                  activeSection === item.id
                    ? 'navigation-button navigation-button-active'
                    : 'navigation-button'
                }
                key={item.id}
                type="button"
                onClick={() =>
                  openSection(item.id)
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
                  activeSection === item.id
                    ? 'navigation-button navigation-button-active'
                    : 'navigation-button'
                }
                key={item.id}
                type="button"
                onClick={() =>
                  openSection(item.id)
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
              {activeNavigationItem?.label ??
                'Kubo Analytics'}
            </h1>

            <p className="page-description">
              {sectionDescriptions[activeSection]}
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
                openSection('imports')
              }
            >
              Importar relatório
            </button>
          </div>
        </header>

        {activeSection === 'overview' && (
          <OverviewContent
            onOpenSection={openSection}
          />
        )}

        {activeSection === 'imports' && (
          <ImportsContent
            selectedFiles={selectedFiles}
            analyzedFiles={analyzedFiles}
            isSelectingFiles={isSelectingFiles}
            isAnalyzingFiles={isAnalyzingFiles}
            error={importError}
            onSelectFiles={selectImportFiles}
            onAnalyzeFiles={analyzeSelectedFiles}
            onRemoveFile={removeSelectedFile}
            onClearFiles={clearSelectedFiles}
          />
        )}

        {activeSection !== 'overview' &&
          activeSection !== 'imports' && (
            <SectionPlaceholder
              activeSection={activeSection}
              title={
                activeNavigationItem?.label ??
                'Módulo'
              }
            />
          )}
      </main>
    </div>
  );
}

interface OverviewContentProps {
  onOpenSection: (section: SectionId) => void;
}

function OverviewContent({
  onOpenSection,
}: OverviewContentProps) {
  return (
    <div className="dashboard-content">
      <section className="metrics-grid">
        {metricCards.map((metric) => (
          <article
            className="metric-card"
            key={metric.title}
          >
            <div className="metric-card-header">
              <span>
                {metric.title}
              </span>

              <span
                className={
                  `metric-status ` +
                  `metric-status-${metric.status}`
                }
              />
            </div>

            <strong className="metric-value">
              {metric.value}
            </strong>

            <span className="metric-description">
              {metric.description}
            </span>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel performance-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Desempenho
              </span>

              <h2>
                Investimento e retorno
              </h2>
            </div>

            <button
              className="text-button"
              type="button"
              onClick={() =>
                onOpenSection('ads')
              }
            >
              Ver anúncios
            </button>
          </div>

          <div className="empty-chart">
            <div className="chart-placeholder">
              <span className="chart-line chart-line-one" />
              <span className="chart-line chart-line-two" />
              <span className="chart-line chart-line-three" />
              <span className="chart-line chart-line-four" />
              <span className="chart-line chart-line-five" />
            </div>

            <strong>
              Nenhum dado disponível
            </strong>

            <p>
              Importe um relatório da Shopee
              para visualizar a evolução do
              investimento, receita e retorno.
            </p>

            <button
              className="primary-button"
              type="button"
              onClick={() =>
                onOpenSection('imports')
              }
            >
              Fazer primeira importação
            </button>
          </div>
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Monitoramento
              </span>

              <h2>
                Alertas críticos
              </h2>
            </div>

            <span className="alert-count">
              0
            </span>
          </div>

          <div className="empty-alerts">
            <div className="empty-alerts-icon">
              ✓
            </div>

            <strong>
              Nenhum alerta encontrado
            </strong>

            <p>
              Os alertas serão criados quando
              o sistema identificar desperdícios,
              quedas ou riscos.
            </p>
          </div>
        </article>
      </section>

      <section className="dashboard-grid dashboard-grid-bottom">
        <article className="panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Próximos passos
              </span>

              <h2>
                Configure sua primeira análise
              </h2>
            </div>
          </div>

          <div className="steps-list">
            <button
              className="step-item"
              type="button"
              onClick={() =>
                onOpenSection('imports')
              }
            >
              <span className="step-number">
                1
              </span>

              <span className="step-information">
                <strong>
                  Importe os relatórios
                </strong>

                <span>
                  Adicione os dados de anúncios
                  e vendas da Shopee.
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
                onOpenSection('products')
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
                  Informe custo dos produtos,
                  taxas e despesas.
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
                onOpenSection('ai')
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
                  Receba uma análise crítica
                  da operação.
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
            Transforme métricas em decisões
          </h2>

          <p>
            A inteligência artificial mostrará
            problemas, oportunidades e ações
            prioritárias com base nos indicadores
            da operação.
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
  selectedFiles: SelectedImportFile[];
  analyzedFiles: ImportFileAnalysis[];
  isSelectingFiles: boolean;
  isAnalyzingFiles: boolean;
  error: string | null;
  onSelectFiles: () => Promise<void>;
  onAnalyzeFiles: () => Promise<void>;
  onRemoveFile: (filePath: string) => void;
  onClearFiles: () => void;
}

function ImportsContent({
  selectedFiles,
  analyzedFiles,
  isSelectingFiles,
  isAnalyzingFiles,
  error,
  onSelectFiles,
  onAnalyzeFiles,
  onRemoveFile,
  onClearFiles,
}: ImportsContentProps) {
  const successfulFiles = analyzedFiles.filter(
    (analysis) =>
      analysis.status === 'ready',
  );

  const filesWithError = analyzedFiles.filter(
    (analysis) =>
      analysis.status === 'error',
  );

  const allAnalyzedSheets =
    successfulFiles.flatMap(
      (analysis) => analysis.sheets,
    );

  const identifiedSheets =
    allAnalyzedSheets.filter(
      (sheet) =>
        sheet.identification.reportType !==
        'unknown',
    );

  const unidentifiedSheets =
    allAnalyzedSheets.filter(
      (sheet) =>
        sheet.identification.reportType ===
        'unknown',
    );

  const totalSheets = allAnalyzedSheets.length;

  const totalDataRows = successfulFiles.reduce(
    (fileTotal, analysis) =>
      fileTotal +
      analysis.sheets.reduce(
        (sheetTotal, sheet) =>
          sheetTotal + sheet.dataRowCount,
        0,
      ),
    0,
  );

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
            Relatórios aguardando processamento
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Arquivos analisados
            </span>

            <span
              className={
                successfulFiles.length > 0
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {successfulFiles.length}
          </strong>

          <span className="metric-description">
            Arquivos lidos corretamente
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Relatórios identificados
            </span>

            <span
              className={
                identifiedSheets.length > 0
                  ? 'metric-status metric-status-positive'
                  : 'metric-status metric-status-neutral'
              }
            />
          </div>

          <strong className="metric-value">
            {identifiedSheets.length}
          </strong>

          <span className="metric-description">
            Tipos de relatório reconhecidos
          </span>
        </article>

        <article className="metric-card">
          <div className="metric-card-header">
            <span>
              Linhas de dados
            </span>

            <span
              className={
                filesWithError.length > 0 ||
                unidentifiedSheets.length > 0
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
            Desconsiderando os cabeçalhos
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

            {selectedFiles.length > 0 && (
              <button
                className="text-button"
                type="button"
                onClick={onClearFiles}
              >
                Limpar lista
              </button>
            )}
          </div>

          {selectedFiles.length === 0 ? (
            <div className="empty-chart">
              <div className="placeholder-icon">
                XLS
              </div>

              <strong>
                Nenhum arquivo selecionado
              </strong>

              <p>
                Selecione relatórios em XLSX,
                XLS ou CSV exportados do
                marketplace.
              </p>

              <button
                className="primary-button"
                type="button"
                disabled={isSelectingFiles}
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
              {selectedFiles.map((file) => {
                const analysis =
                  analyzedFiles.find(
                    (item) =>
                      item.file.path === file.path,
                  );

                const primaryIdentification =
                  analysis?.sheets.find(
                    (sheet) =>
                      sheet.identification
                        .reportType !== 'unknown',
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
                        .slice(0, 4) || 'ARQ'}
                    </span>

                    <span className="step-information">
                      <strong>
                        {file.name}
                      </strong>

                      <span>
                        {formatFileSize(file.size)}
                        {' · '}
                        {file.extension.toUpperCase()}

                        {analysis?.status ===
                          'ready' &&
                          ` · ${analysis.sheetCount} aba(s)`}

                        {analysis?.status ===
                          'error' &&
                          ' · Erro na leitura'}
                      </span>

                      {primaryIdentification && (
                        <span>
                          {primaryIdentification.label}
                          {' · '}
                          Confiança:{' '}
                          {formatConfidence(
                            primaryIdentification
                              .confidence,
                          )}
                        </span>
                      )}
                    </span>

                    <button
                      className="text-button"
                      type="button"
                      onClick={() =>
                        onRemoveFile(file.path)
                      }
                    >
                      Remover
                    </button>
                  </div>
                );
              })}

              <button
                className="secondary-button"
                type="button"
                disabled={isSelectingFiles}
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
                  selectedFiles.length === 0
                }
                onClick={() => {
                  void onAnalyzeFiles();
                }}
              >
                {isAnalyzingFiles
                  ? 'Analisando planilhas...'
                  : 'Analisar arquivos selecionados'}
              </button>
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
        </article>

        <article className="panel alerts-panel">
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Etapas
              </span>

              <h2>
                Preparação da importação
              </h2>
            </div>

            <span className="alert-count">
              {identifiedSheets.length}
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
                  Relatórios XLSX, XLS ou CSV.
                </span>
              </span>

              <span className="step-arrow">
                {selectedFiles.length > 0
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
                  Identificar abas, linhas e colunas.
                </span>
              </span>

              <span className="step-arrow">
                {successfulFiles.length > 0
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
                  {identifiedSheets.length > 0
                    ? `${identifiedSheets.length} relatório(s) reconhecido(s).`
                    : 'Nenhum relatório reconhecido.'}
                </span>
              </span>

              <span className="step-arrow">
                {identifiedSheets.length > 0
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
                  Salvar no projeto
                </strong>

                <span>
                  Banco de dados ainda não configurado.
                </span>
              </span>

              <span className="step-arrow">
                —
              </span>
            </div>
          </div>
        </article>
      </section>

      {analyzedFiles.length > 0 && (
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
                {analyzedFiles.length}
              </span>
            </div>

            <div className="steps-list">
              {analyzedFiles.map((analysis) => (
                <div
                  className="step-item"
                  key={analysis.file.path}
                >
                  <span className="step-number">
                    {analysis.status === 'ready'
                      ? 'OK'
                      : '!'}
                  </span>

                  <span className="step-information">
                    <strong>
                      {analysis.file.name}
                    </strong>

                    <span>
                      {analysis.status === 'ready'
                        ? `${analysis.sheetCount} aba(s) identificada(s)`
                        : analysis.error ??
                          'Erro desconhecido'}
                    </span>
                  </span>

                  <span className="step-arrow">
                    {analysis.status === 'ready'
                      ? '✓'
                      : '×'}
                  </span>
                </div>
              ))}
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
                    {successfulFiles.length}{' '}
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
                    {identifiedSheets.length}{' '}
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
                    {unidentifiedSheets.length}{' '}
                    aba(s) ainda sem classificação.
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
                    {filesWithError.length}{' '}
                    arquivo(s) não puderam ser lidos.
                  </span>
                </span>
              </div>
            </div>
          </article>
        </section>
      )}

      {successfulFiles.map((analysis) => (
        <section
          className="panel"
          key={analysis.file.path}
        >
          <div className="panel-header">
            <div>
              <span className="panel-eyebrow">
                Arquivo analisado
              </span>

              <h2>
                {analysis.file.name}
              </h2>
            </div>

            <span className="alert-count">
              {analysis.sheetCount}
            </span>
          </div>

          <div className="steps-list">
            {analysis.sheets.map((sheet) => {
              const isIdentified =
                sheet.identification.reportType !==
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
                      {sheet.columnCount}{' '}
                      coluna(s)
                    </span>

                    <span>
                      Identificação:{' '}
                      {sheet.identification.label}
                    </span>

                    <span>
                      Confiança:{' '}
                      {formatConfidence(
                        sheet.identification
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
            })}
          </div>
        </section>
      ))}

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
                  {identifiedSheets.length} de{' '}
                  {totalSheets} aba(s) reconhecida(s)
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
  activeSection: SectionId;
  title: string;
}

function SectionPlaceholder({
  activeSection,
  title,
}: SectionPlaceholderProps) {
  const content: Record<
    Exclude<SectionId, 'overview'>,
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

  if (activeSection === 'overview') {
    return null;
  }

  const sectionContent =
    content[activeSection];

  return (
    <section className="section-placeholder">
      <div className="placeholder-icon">
        {sectionContent.abbreviation}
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