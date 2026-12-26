# VAMC NPL Admin

Reply in Vietnamese by default. Keep code and comments in English. Use pnpm.
Check `git status --short` before editing. Preserve work already in the tree.

## Scope

Follow the user's requested outcome and acceptance criteria. For analysis or review only, leave files untouched.

- **Normal** (default) — change only what the requested behavior and its verification require.
- **Strict** — stay within the named files or feature and behavior. If the task requires crossing that boundary, explain why and ask first.
- **Refactor** — restructure within the named area. Preserve observable behavior and contracts unless explicitly asked to change them.

Avoid unrelated cleanup, mass formatting, dependency churn and API regeneration.
When editing shared behavior, check affected callers. Resolve questions from the repo first.
Ask only about material ambiguity. Report unrelated issues separately.

## Find the smallest useful context

Use the visible menu name in prompts and replies. Resolve it in `e2e/support/screens.ts`
and derive the menu code and component key internally. Match the full leaf name and use
the parent path or task context to distinguish duplicates. If still ambiguous, ask which
menu path the user means. See `docs/project-map.md` for registry and fallback lookup.
Follow the relevant imports from `src/features/<domain>/<screen>/index.tsx` to the data hook and
`src/api/<domain>/*-api.ts`. Search generated types by symbol only. Keep secrets and full logs out of context.

Use the relevant sections on demand, skipping unrelated guides.

- Implementation, new names, styling — corresponding file under `.agents/rules/`.
- Screens and shared UI — `docs/development-guide.md`, `docs/components.md`. Reuse the domain's patterns. System reference is `src/features/system/fee-management/`.
- API and cache — `docs/api-integration.md`. Keep generated sources machine-owned.
- Menu, labels and permissions — `docs/i18n-and-permissions.md`. Business notes live in `docs/business-rules/`.
- Routing, tabs and stores — `docs/architecture.md`. Helpers — `docs/reference.md`.

## Verify

- For code or tooling changes run `pnpm check`. For docs alone check changed files with `pnpm exec oxfmt --check <paths>`.
- Run `pnpm test:rules` for covered business logic. For a screen use `pnpm e2e --project chromium -g "<menu code>"` when the backend and test account are available. See `e2e/README.md`. The workflow suite modifies data and needs an authorized disposable environment.
- Inspect the final diff including new files. Run `git diff --check`. Report the change, checks actually run, assumptions and remaining gaps briefly. Separate pre-existing failures from regressions.
