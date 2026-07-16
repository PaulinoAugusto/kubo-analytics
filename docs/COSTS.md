# Custos

Custos sao tratados como historicos por SKU e vigencia. O sistema diferencia explicitamente:

- custo conhecido;
- custo zero conhecido;
- custo desconhecido.

## Regras

- `unit_cost = NULL` representa custo desconhecido.
- `unit_cost = 0` representa custo zero conhecido.
- Vigencias sobrepostas devem ser detectadas.
- Rentabilidade usa o custo aplicavel na data da venda.
- Compras nao alteram custos historicos de venda automaticamente.

## Validacao

Ao mexer em custos, execute testes de calculo, rentabilidade e regressao de vendas sem custo.
