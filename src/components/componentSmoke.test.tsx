import {
  renderToStaticMarkup,
} from 'react-dom/server';
import {
  describe,
  expect,
  it,
} from 'vitest';

import AboutPanel from './AboutPanel';
import AutoUpdatePanel from './AutoUpdatePanel';
import ManagementReportsPanel from './ManagementReportsPanel';
import OperationalSettingsPanel from './OperationalSettingsPanel';
import OverviewDashboardPanel from './OverviewDashboardPanel';
import ProductMasterPanel from './ProductMasterPanel';

describe(
  'component smoke rendering',
  () => {
    it(
      'renderiza estados iniciais de carregamento sem acessar Node diretamente',
      () => {
        const overview =
          renderToStaticMarkup(
            <OverviewDashboardPanel />,
          );
        const settings =
          renderToStaticMarkup(
            <OperationalSettingsPanel />,
          );
        const about =
          renderToStaticMarkup(
            <AboutPanel />,
          );

        expect(overview).toContain('Carregando dashboard');
        expect(settings).toContain('Carregando configuracoes');
        expect(about).toContain('Kubo Analytics');
      },
    );

    it(
      'renderiza controles criticos de exportacao e atualizacao',
      () => {
        const reports =
          renderToStaticMarkup(
            <ManagementReportsPanel />,
          );
        const updates =
          renderToStaticMarkup(
            <AutoUpdatePanel />,
          );

        expect(reports).toContain('Relatorios gerenciais');
        expect(reports).toContain('CSV UTF-8');
        expect(reports).toContain('Exportar');
        expect(updates).toContain('Atualizacao automatica');
        expect(updates).toContain('Verificar manualmente');
      },
    );

    it(
      'renderiza cadastro de produto com estado vazio inicial',
      () => {
        const products =
          renderToStaticMarkup(
            <ProductMasterPanel />,
          );

        expect(products).toContain('Cadastro mestre');
        expect(products).toContain('Novo produto');
        expect(products).toContain('SKU, nome, marca ou categoria');
      },
    );
  },
);
