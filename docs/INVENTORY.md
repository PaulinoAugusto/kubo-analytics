# Estoque

O estoque e calculado por movimentacoes em `inventory_movements`, nunca por edicao direta de saldo.

## Tipos

- estoque inicial;
- entrada de compra;
- entrada de devolucao;
- saida de venda;
- saida por perda;
- saida por avaria;
- ajuste positivo;
- ajuste negativo;
- transferencia;
- reserva;
- liberacao de reserva;
- cancelamento.

## Regras

- Movimentos nao sao apagados silenciosamente.
- Reimportacao usa `source_key` para deduplicar.
- Estoque negativo e bloqueado por padrao.
- Permissao de estoque negativo exige configuracao explicita e alerta na interface.
- Reposicao usa saldo fisico, reservado e disponivel.

## Desempenho

A listagem cronologica usa indice por projeto, data e id. Cenarios sinteticos validam paginacao com milhares de movimentos.
