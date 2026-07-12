import { useState } from 'react';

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

function App() {
  const [activeSection, setActiveSection] =
    useState<SectionId>('overview');

  const activeNavigationItem = navigationItems.find(
    (item) => item.id === activeSection,
  );

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  function openSection(section: SectionId) {
    setActiveSection(section);
  }

  return (
    <div className="application-shell">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-mark">K</div>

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
            <span className="project-avatar">KS</span>

            <span className="project-name">
              Kubo Store
            </span>

            <span className="project-arrow">⌄</span>
          </button>
        </div>

        <nav
          className="sidebar-navigation"
          aria-label="Navegação principal"
        >
          <span className="navigation-title">
            Análises
          </span>

          {navigationItems.slice(0, 7).map((item) => (
            <button
              className={
                activeSection === item.id
                  ? 'navigation-button navigation-button-active'
                  : 'navigation-button'
              }
              key={item.id}
              type="button"
              onClick={() => openSection(item.id)}
            >
              <span className="navigation-icon">
                {item.abbreviation}
              </span>

              <span>{item.label}</span>
            </button>
          ))}

          <div className="navigation-separator" />

          {navigationItems.slice(7).map((item) => (
            <button
              className={
                activeSection === item.id
                  ? 'navigation-button navigation-button-active'
                  : 'navigation-button'
              }
              key={item.id}
              type="button"
              onClick={() => openSection(item.id)}
            >
              <span className="navigation-icon">
                {item.abbreviation}
              </span>

              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="system-status">
            <span className="system-status-indicator" />

            <div>
              <strong>Sistema local</strong>
              <span>Funcionando normalmente</span>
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
              {activeNavigationItem?.label ?? 'Kubo Analytics'}
            </h1>

            <p className="page-description">
              {sectionDescriptions[activeSection]}
            </p>
          </div>

          <div className="topbar-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={() => openSection('ai')}
            >
              Abrir análise da IA
            </button>

            <button
              className="primary-button"
              type="button"
              onClick={() => openSection('imports')}
            >
              Importar relatório
            </button>
          </div>
        </header>

        {activeSection === 'overview' ? (
          <OverviewContent
            onOpenSection={openSection}
          />
        ) : (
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
              <span>{metric.title}</span>

              <span
                className={`metric-status metric-status-${metric.status}`}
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

              <h2>Investimento e retorno</h2>
            </div>

            <button
              className="text-button"
              type="button"
              onClick={() => onOpenSection('ads')}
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

            <strong>Nenhum dado disponível</strong>

            <p>
              Importe um relatório da Shopee para visualizar
              a evolução do investimento, receita e retorno.
            </p>

            <button
              className="primary-button"
              type="button"
              onClick={() => onOpenSection('imports')}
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

              <h2>Alertas críticos</h2>
            </div>

            <span className="alert-count">
              0
            </span>
          </div>

          <div className="empty-alerts">
            <div className="empty-alerts-icon">
              ✓
            </div>

            <strong>Nenhum alerta encontrado</strong>

            <p>
              Os alertas serão criados quando o sistema
              identificar desperdícios, quedas ou riscos.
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

              <h2>Configure sua primeira análise</h2>
            </div>
          </div>

          <div className="steps-list">
            <button
              className="step-item"
              type="button"
              onClick={() => onOpenSection('imports')}
            >
              <span className="step-number">1</span>

              <span className="step-information">
                <strong>Importe os relatórios</strong>
                <span>
                  Adicione os dados de anúncios e vendas da Shopee.
                </span>
              </span>

              <span className="step-arrow">→</span>
            </button>

            <button
              className="step-item"
              type="button"
              onClick={() => onOpenSection('products')}
            >
              <span className="step-number">2</span>

              <span className="step-information">
                <strong>Cadastre os custos</strong>
                <span>
                  Informe custo dos produtos, taxas e despesas.
                </span>
              </span>

              <span className="step-arrow">→</span>
            </button>

            <button
              className="step-item"
              type="button"
              onClick={() => onOpenSection('ai')}
            >
              <span className="step-number">3</span>

              <span className="step-information">
                <strong>Gere o diagnóstico</strong>
                <span>
                  Receba uma análise crítica da operação.
                </span>
              </span>

              <span className="step-arrow">→</span>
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

          <h2>Transforme métricas em decisões</h2>

          <p>
            A inteligência artificial mostrará problemas,
            oportunidades e ações prioritárias com base
            nos indicadores da operação.
          </p>

          <button
            className="secondary-button"
            type="button"
            onClick={() => onOpenSection('ai')}
          >
            Conhecer o módulo
          </button>
        </article>
      </section>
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

  const sectionContent = content[activeSection];

  return (
    <section className="section-placeholder">
      <div className="placeholder-icon">
        {sectionContent.abbreviation}
      </div>

      <span className="panel-eyebrow">
        Módulo em preparação
      </span>

      <h2>{title}</h2>

      <p>{sectionContent.message}</p>

      <span className="development-label">
        Estrutura visual concluída
      </span>
    </section>
  );
}

export default App;