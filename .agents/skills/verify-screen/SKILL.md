---
name: verify-screen
description: Run targeted Playwright verification of a VAMC menu screen, diagnose scenario failures and explain coverage.
---

# Verify a screen

Resolve a menu code using `e2e/support/screens.ts`. Hidden menus and pending entries have different coverage. Check which scenarios actually match before claiming validation.

```sh
pnpm test:e2e --list --project chromium -g "A09010300"
pnpm e2e --project chromium -g "A09010300"
```

Replace the example code with the target. Use the public project for login and password recovery. The wrapper checks credentials and backend availability. Read `e2e/README.md` for environment setup. Keep local credentials, session state and traces private.

The normal screen tests use `blockWrites`. They can establish client validation and navigation, not persistence. For workflow tests verify authorization and a disposable backend first. A listing or an empty selection does not prove a pass.

On failure isolate setup, menu lookup, UI assertion and backend errors. Inspect the failing step and relevant request before changing a selector. Report scenarios run, observed behavior and skipped checks.
