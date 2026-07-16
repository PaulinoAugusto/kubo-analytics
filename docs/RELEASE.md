# Release

Este repositorio nao publica release automaticamente.

## Fluxo Recomendado

1. Validar branch de feature.
2. Abrir pull request.
3. Rodar CI e Windows Build.
4. Revisar artifacts internos.
5. Fazer merge autorizado.
6. Definir versao.
7. Criar tag somente com autorizacao.
8. Publicar Release somente com autorizacao.

## Build

```bash
npm run package
npm run make
```

O package deve gerar executavel, `app.asar` e bundles main/preload/renderer. O make deve gerar `Setup.exe`, `full.nupkg` e `RELEASES`.

## Assinatura

Assinatura digital exige certificado valido. Nao desative segurancas do Windows para contornar assinatura ausente.
