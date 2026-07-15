# Repository Guidelines

## Project Structure & Module Organization

This repository is an Electron Forge application using Vite, React, and TypeScript. Application code lives in `src/`: `main.ts` handles the Electron main process, `preload.ts` exposes bridge APIs, `renderer.tsx` starts the React renderer, and `App.tsx` coordinates the UI. Reusable UI panels are in `src/components/`, backend/database logic is in `src/services/`, and shared TypeScript contracts are in `src/shared/`. Utility and inspection scripts are in `scripts/`. Do not edit `node_modules/`, `.vite/`, `dist/`, `build/`, `coverage/`, or other generated outputs.

## Build, Test, and Development Commands

- `npm start`: runs the Electron app locally through Electron Forge.
- `npm run lint`: runs ESLint for `.ts` and `.tsx` files.
- `npx tsc --noEmit`: performs TypeScript type checking without writing `dist/`.
- `npm run package`: creates a local packaged Electron build.
- `npm run make`: creates distributable artifacts.

There is no configured test script in `package.json` at the moment. Some diagnostic Node scripts exist in `scripts/`, such as `node scripts/test-sqlite.cjs`, and should be used only when relevant to the change.

## Coding Style & Naming Conventions

Use TypeScript with `strict` mode enabled. Follow existing import style with single quotes and semicolons. Keep React components in PascalCase files, for example `CostsPanel.tsx`, and keep shared domain types in lower camelCase module files under `src/shared/`. Prefer explicit interfaces for data passed across Electron IPC boundaries. Preserve the current architecture: renderer UI in `components`, persistence and parsing logic in `services`, and API/type contracts in `shared`.

## Testing Guidelines

When modifying application code, run `npm run lint` and `npx tsc --noEmit`. For changes that affect runtime packaging or Electron/Vite configuration, also run `npm run package`. If adding tests later, place them near the related module or in a clearly named test directory, and use names that describe behavior, such as `costsQueries.test.ts`.

## Commit & Pull Request Guidelines

Recent commit messages are short, imperative Portuguese descriptions, for example `Adiciona interface de custos e despesas` and `Corrige classificacao dos status das transacoes`. Keep commits focused on one logical change. Pull requests should include a concise description, validation commands run, linked issues when applicable, and screenshots or screen recordings for visible UI changes.

## Security & Configuration Tips

Never commit secrets, tokens, credentials, private database files, or user data. Treat local SQLite data and imported marketplace reports as sensitive. Do not publish, deploy, create releases, or remove migrations/configuration without explicit authorization.
