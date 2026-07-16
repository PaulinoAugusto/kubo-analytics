# Importacoes

O fluxo de importacao detecta arquivos, identifica abas, executa parser especifico, valida registros e persiste lotes com historico.

## Shopee

Relatorios suportados:

- Transacoes de saldo.
- Pedidos e itens.

Os parsers normalizam datas, valores, status, taxas e identificadores estaveis. A persistencia usa hash de conteudo e chaves estaveis para evitar duplicidade em reimportacoes.

## TikTok Shop

O suporte inicial e experimental. Sem amostra real validada, o parser aceita aliases configuraveis e fixtures sinteticas. Colunas oficiais nao sao assumidas.

Campos esperados quando existirem no relatorio:

- Pedido, item, SKU, produto, quantidade, preco, desconto, taxas, frete, reembolso, cancelamento, status, datas, identificador externo, loja e moeda.

## Falhas

Arquivos incompativeis devem gerar problema de importacao, sem importacao parcial silenciosa. Dados pessoais de planilhas reais nao devem ser copiados para testes.
