# Compras e Fornecedores

Fornecedores e pedidos de compra ficam em tabelas proprias e nao substituem custos historicos.

## Fornecedores

Campos principais:

- nome, razao social, pais, moeda, contato, prazo medio, pedido minimo, observacoes, status e produtos fornecidos.

## Pedidos

Status suportados:

- rascunho;
- aprovado;
- enviado;
- em producao;
- em transito;
- parcialmente recebido;
- recebido;
- cancelado.

## Regras

- Recebimento gera movimentacao de estoque.
- Recebimento parcial e permitido.
- Recebimento acima do pedido exige confirmacao no contrato.
- Frete, impostos, seguro, despesas e descontos podem compor custo estimado/final.
- Auditoria registra alteracoes relevantes.
- Cambio e informado manualmente; nao ha busca externa automatica.
