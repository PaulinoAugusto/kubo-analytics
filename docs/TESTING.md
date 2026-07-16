# Testes

## Comandos

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:coverage
```

## Cobertura

Thresholds minimos:

- statements: 80%;
- lines: 80%;
- functions: 80%;
- branches: 70%.

## Escopo

Priorize:

- calculos;
- parsers;
- importacoes;
- deduplicacao;
- migrations;
- estoque;
- compras;
- dashboard;
- exportacoes;
- IPC e rollback.

## Banco

Use bancos temporarios e fixtures sinteticas. Nunca abra banco real em testes automatizados.
