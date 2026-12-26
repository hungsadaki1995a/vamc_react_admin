# Finding a VAMC screen

A menu code identifies a navigation entry. A registry key resolves a React component. A design ID can identify a screen or popup. Keep these IDs separate when locating a change.

## Lookup

1. Search the menu name, e.g. `rg -n -i -F -C 3 "Fee Management" e2e/support/screens.ts`. The manifest uses English titles. Match the full leaf and any supplied parent path. For translated names, cross-check available labels or screen text. Read the menu code, component key and pending or hidden status from the matching entry.
2. The server's `MENU_URL_ADDR` takes precedence. [Menu fallback](../src/config/menu-component-fallback.ts) only fills a missing value. Check [registry overrides](../src/config/component-registry.tsx), then the folder name, its PascalCase form and normalized aliases under `src/features/*/*/index.tsx`.
3. For a design ID search feature and API comments, e.g. `rg -n "VPA09010301" src/features src/api/system`. For a fixed browser path check [route constants](../src/app/route-constants.ts).
4. Trace the actual screen imports. `content` uses API folder `contents`. Approval shares API code in `src/api/common`. Check the domain's `_shared` folder before modifying a common component.

## Worked example

`Fee Management` → `A09010300` → `SYS020103SC` → [screen](../src/features/system/fee-management/index.tsx) → [use-fees](../src/features/system/fee-management/use-fees.ts) → [fee-api](../src/api/system/fee-api.ts).

For a search issue inspect `toSearch`, `list.applied`, then the list query key. For a validation issue start in `FeeModal.tsx`. Use the menu code to filter Playwright scenarios.

## Business context

[Glossary](business-rules/glossary.md) · [System fees](business-rules/system.md) · [Trade and approval](business-rules/trade.md)

These notes describe observed frontend behavior. Check the current ticket and API contract before changing it.
