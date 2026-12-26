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
| `pnpm test:rules`   | business rules in `tests/`, without a backend, browser or account                          |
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

## Working with Codex

Use the menu name as shown in the UI. If names repeat, include the parent, e.g. `NPL Platform Management > Fee Management`. Codex looks up identifiers using the [project map](docs/project-map.md). [AGENTS.md](AGENTS.md) defines scope and checks.

```text
Strict | Fee Management | Popup tạo phí
Đặt hai trường Method và Currency trên cùng một hàng.
Giữ nguyên thứ tự tab, validation và payload.
```

Prompt templates in Vietnamese cover [features](.agents/templates/feature.md), [bugs](.agents/templates/bugfix.md), [UI](.agents/templates/ui-change.md) and [APIs](.agents/templates/api-change.md).

Use a [project skill](.agents/skills/) when useful, e.g. `$review-change Review git diff của Fee Management, chỉ báo vấn đề.` Other skills include `$implement-spec`, `$create-screen`, `$create-modal`, `$integrate-api`, `$fix-bug` and `$verify-screen`.
