# Solucao de Problemas

## Testes com EPERM

Em alguns ambientes Windows, `esbuild.exe` pode falhar com `spawn EPERM` quando executado dentro de sandbox. Rode novamente com permissao adequada sem alterar configuracoes de seguranca.

## Importacao Incompativel

Verifique:

- se o arquivo esta acessivel;
- se a aba possui cabecalhos esperados;
- se o relatorio corresponde ao marketplace;
- se nao houve importacao parcial com erro.

## Dashboard Vazio

Possiveis causas:

- periodo sem importacoes;
- marketplace filtrado sem dados;
- projeto sem produtos ou estoque;
- lote de importacao com erro.

## Estoque Divergente

Revise movimentacoes, `source_key`, pedidos reimportados e ajustes manuais. Correcoes devem ser novos movimentos auditados.
