# Kubo Analytics

[![CI](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/ci.yml/badge.svg)](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/ci.yml)
[![Windows Build](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/windows-build.yml/badge.svg)](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/windows-build.yml)

Kubo Analytics e uma plataforma local de analytics operacional para marketplaces, construida com Electron Forge, Vite, React, TypeScript e SQLite.

## Modulos

- Importacao de relatorios Shopee e suporte inicial experimental para TikTok Shop.
- Custos, rentabilidade, historico de execucoes e diagnostico de importacoes.
- Cadastro mestre de produtos, SKUs internos e vinculos externos por marketplace.
- Estoque por movimentacoes, reposicao, risco de ruptura e planejamento de compras.
- Fornecedores, pedidos de compra, relatorios gerenciais, configuracoes locais e central de alertas.
- Preparacao segura para Bling e atualizacao automatica, ambas desabilitadas por padrao.

## Desenvolvimento

```bash
npm ci
npm start
```

## Validacao

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:coverage
```

Os testes devem usar bancos temporarios ou `KUBO_ANALYTICS_DB_PATH`. Nunca use o banco real em testes.

## Build Local

```bash
npm run package
npm run make
```

O build do workflow apenas publica artifacts internos do GitHub Actions. Releases, tags e instaladores publicos nao sao publicados automaticamente.

## Documentacao

A documentacao operacional fica em `docs/`:

- `docs/ARCHITECTURE.md`
- `docs/DATABASE.md`
- `docs/IMPORTS.md`
- `docs/COSTS.md`
- `docs/INVENTORY.md`
- `docs/PURCHASING.md`
- `docs/MARKETPLACES.md`
- `docs/BLING-INTEGRATION.md`
- `docs/BACKUPS.md`
- `docs/MIGRATIONS.md`
- `docs/RELEASE.md`
- `docs/TESTING.md`
- `docs/TROUBLESHOOTING.md`
- `docs/USER-GUIDE.md`
