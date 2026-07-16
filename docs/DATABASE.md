# Banco de Dados

O banco usa SQLite local. A aplicacao inicializa o schema em `src/services/database.ts` e delega tabelas especializadas para arquivos `*Schema.ts`.

## Tabelas

- Base: `app_metadata`, `projects`, `import_batches`, `import_sheets`.
- Shopee: `shopee_balance_transactions`, `shopee_orders`, `shopee_order_items`.
- Custos: `product_costs`, `operating_expenses`.
- Auditoria: `operation_logs`.
- Produtos: `products`, `product_external_mappings`, `product_audit_logs`.
- Estoque: `inventory_locations`, `inventory_movements`.
- Compras: `suppliers`, `purchase_orders`, `purchase_order_items`, `purchase_order_audit_logs`.
- Integracoes: `bling_integration_config`, `bling_sync_queue`.
- Dashboard: `dashboard_alert_reviews`, `dashboard_alert_review_history`.
- Configuracoes: `operational_settings`, `operational_settings_audit_logs`.
- Atualizacao: `auto_update_history`.

## Integridade

- `PRAGMA foreign_keys = ON`.
- Chaves unicas protegem reimportacao e duplicidades de SKU.
- Movimentacoes de estoque sao imutaveis; correcoes devem ser novos movimentos.
- Custos historicos nao sao alterados automaticamente por compras.

## Testes

Use bancos temporarios criados em `tmpdir()` ou caminho controlado por `KUBO_ANALYTICS_DB_PATH`. O banco real nunca deve ser aberto por testes automatizados.
