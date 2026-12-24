# VAMC NPL Admin (frontend)

Admin web app for the VAMC NPL platform — React 19 + TypeScript + Vite, Ant Design 6, TanStack Query, Zustand.

## Quick start

```bash
corepack enable
pnpm install
cp .env.example .env.local      # set VITE_API_BASE_URL / VITE_API_PROXY_TARGET
pnpm dev                        # http://localhost:3000 (admin backend must be running)
```

| Command             |                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`          | dev server on :3000                                                                        |
| `pnpm build`        | `pnpm typecheck && vite build` → `dist/`                                                   |
| `pnpm typecheck`    | TypeScript type check (`tsrs -b`)                                                          |
| `pnpm lint`         | Oxlint with `tsrs` type-aware rules (`pnpm lint:fix` to auto-fix)                          |
| `pnpm format`       | format with Oxfmt (`pnpm format:check` to verify without writing)                          |
| `pnpm check`        | run `typecheck`, `lint`, and `format:check`                                                |
| `pnpm api:generate` | regenerate the OpenAPI client in `src/api/generated`                                       |
| `pnpm e2e`          | Playwright E2E tests on every screen + HTML report (setup: [e2e/README.md](e2e/README.md)) |
| `pnpm e2e:report`   | open the newest E2E report                                                                 |

## Documentation

| Doc                                                          | Content                                               |
| ------------------------------------------------------------ | ----------------------------------------------------- |
| [docs/architecture.md](docs/architecture.md)                 | stack, layout, tabs, stores, registry, folders, build |
| [docs/development-guide.md](docs/development-guide.md)       | how to add a screen, list / popup patterns            |
| [docs/api-integration.md](docs/api-integration.md)           | HTTP client, API files, data hooks, errors            |
| [docs/i18n-and-permissions.md](docs/i18n-and-permissions.md) | locale, DB labels, menu permissions, common codes     |
| [docs/components.md](docs/components.md)                     | shared components                                     |
| [docs/reference.md](docs/reference.md)                       | hooks, stores, utils, lib                             |

Coding rules: [.agents/rules/coding-convention.md](.agents/rules/coding-convention.md), [naming-convention.md](.agents/rules/naming-convention.md), [styling-convention.md](.agents/rules/styling-convention.md).
