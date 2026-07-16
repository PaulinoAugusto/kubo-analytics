# Marketplaces

A camada de marketplace e pequena e pratica: detector, parser, normalizacao, validacao, persistencia, deduplicacao e historico.

## Canais

- Shopee: suporte operacional para transacoes e pedidos.
- TikTok Shop: suporte inicial experimental com fixtures sinteticas.
- Consolidado: dashboard e relatorios podem agrupar canais.

## SKUs

O cadastro mestre mantem SKU interno separado de SKU externo. O sistema permite multiplos anuncios por produto e detecta:

- SKU externo sem produto interno;
- vinculo duplicado;
- conflito entre canais;
- sugestoes que precisam de revisao.

Vinculos automaticos inseguros por nome nao devem ser aplicados.
