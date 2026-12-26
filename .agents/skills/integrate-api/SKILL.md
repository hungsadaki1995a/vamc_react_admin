---
name: integrate-api
description: Wire or change a VAMC backend endpoint, DTO and TanStack Query hook for an admin feature.
---

# Integrate a VAMC endpoint

1. Confirm the method, path, fields, date format, paging, envelope and error codes against the supplied contract or a targeted symbol in `src/api/swagger.ts`. Surface unresolved contract conflicts. Avoid pulling the whole schema into context.
2. Look for the existing wrapper under `src/api/<domain>/` and all relevant callers. See sections 2–4 of `docs/api-integration.md`. Extend the domain module with the matching `api-utils` helper or wrap the generated SDK there.
3. Connect the feature's data hook. Include the applied search and page in list keys. Disable detail queries until the ID exists. Scope invalidation to data changed by the write. Compare `use-fees.ts` in `src/features/system/fee-management/` for action, download and schedule invalidation examples.
4. Verify the outgoing request and consumer behavior on success, missing data and business errors. Check how the wrapper handles empty fields, zero and false. Use a mock or an authorized test environment for writes.
