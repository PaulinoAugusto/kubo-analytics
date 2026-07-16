# Arquitetura

Kubo Analytics e uma aplicacao Electron Forge com Vite, React e TypeScript. O processo principal inicializa Electron, SQLite e IPCs; o preload expoe uma API minima para o renderer; o renderer consome apenas contratos compartilhados.

## Camadas

- `src/main.ts`: janela, seguranca Electron, schema SQLite e registro de IPCs.
- `src/preload.ts`: bridge tipada `window.kuboAPI`.
- `src/shared/`: contratos usados por main, preload e renderer.
- `src/services/`: regras de negocio, queries SQLite, parsers, calculos e adaptadores.
- `src/components/`: paineis React e fluxos de tela.

## Regras

- O renderer nao acessa Node ou SQLite diretamente.
- Queries usam parametros SQLite.
- Operacoes compostas usam transacao e rollback.
- Modulos externos ficam desabilitados por padrao quando dependem de credenciais.
- Dados reais, planilhas e bancos locais nao devem entrar em fixtures.

## Modulos Principais

- Importacoes: deteccao, parsing, persistencia, deduplicacao e historico.
- Custos e rentabilidade: formulas centralizadas em servicos.
- Produtos/SKUs: cadastro mestre e mapeamentos externos.
- Estoque: saldo calculado por movimentacoes.
- Reposicao: indicadores e alertas calculados por servico puro.
- Compras: fornecedores, pedidos e recebimentos auditados.
- Dashboard: consolidacao, rankings e central de alertas.
- Relatorios: exportacao CSV/JSON via dialog seguro do Electron.
- Configuracoes: valores locais versionados e auditados.
- Bling/Auto-update: contratos, status, dry-run e diagnostico.
