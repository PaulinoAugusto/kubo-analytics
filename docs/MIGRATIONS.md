# Migracoes

O schema atual e aplicado por funcoes `ensure*Schema`. Novas tabelas e indices devem ser idempotentes.

## Boas Praticas

- Use `CREATE TABLE IF NOT EXISTS`.
- Use `CREATE INDEX IF NOT EXISTS`.
- Colunas novas devem ser adicionadas com verificacao previa quando necessario.
- Operacoes destrutivas exigem backup e plano de rollback.
- Dados historicos devem permanecer compativeis.

## Validacao

Antes de concluir uma migration:

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:coverage
git diff --check
```
