# Integracao Bling

A integracao com Bling esta preparada, mas desabilitada por padrao. Nao ha OAuth real nem chamadas a APIs reais nesta base.

## Implementado

- Contratos compartilhados.
- Configuracao local de status.
- Adaptador com cliente falso para testes.
- Fila local de sincronizacao.
- Idempotencia, retry limitado, dry-run, diagnostico e registro de erro.

## Seguranca

Tokens nao devem ser salvos em texto puro no banco. Quando a integracao real for ativada, use armazenamento seguro do sistema operacional.

## Para completar

- Confirmar documentacao oficial e endpoints.
- Implementar OAuth com credenciais autorizadas.
- Definir fonte principal por dominio: estoque, produtos, custos e pedidos.
- Manter sincronizacao bidirecional desativada por padrao.
