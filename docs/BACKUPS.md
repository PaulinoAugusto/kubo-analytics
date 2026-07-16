# Backups

Backups protegem o banco local antes de operacoes de risco e ajudam a diagnosticar restauracoes.

## Regras

- Nunca sobrescrever backup valido sem politica de retencao.
- Nunca usar o banco real em testes.
- Operacoes destrutivas devem criar backup antes de migration destrutiva.
- Restauracao deve ser acao explicita, auditavel e validada.

## Retencao

A quantidade de backups mantidos e configuravel nas configuracoes operacionais. A coleta de diagnostico local nao deve incluir dados sensiveis sem decisao explicita.
