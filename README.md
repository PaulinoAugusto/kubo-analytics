# Kubo Analytics

[![CI](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/ci.yml/badge.svg)](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/ci.yml)
[![Windows Build](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/windows-build.yml/badge.svg)](https://github.com/PaulinoAugusto/kubo-analytics/actions/workflows/windows-build.yml)

Plataforma local de analytics operacional para marketplaces, construída com Electron Forge, Vite, React e TypeScript.

## Desenvolvimento

```bash
npm ci
npm start
```

## Validação

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:coverage
```

## Build local

```bash
npm run package
npm run make
```

O build do workflow apenas publica artifacts internos do GitHub Actions. Releases, tags e instaladores públicos não são publicados automaticamente.
