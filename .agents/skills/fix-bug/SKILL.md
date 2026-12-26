---
name: fix-bug
description: Diagnose and fix a reported VAMC screen regression with a focused reproduction and regression check.
---

# Fix a VAMC regression

Identify the menu, role, initial state, user action, actual result and expected result. Reproduce with the smallest relevant scenario or trace the failing path if login or backend access is unavailable.

- Search or pagination — compare draft, applied state, normalized parameters, query key and actual request. Check repeated actions on page 1.
- Wrong tab or permission — trace the menu code through the registry, active tab and permission source. Check shared components for other callers before changing them.
- Stale edit data — inspect modal identity, detail query enablement, invalidation and reopen behavior.

Fix the cause within scope. Verify the original case and the closest unaffected case. Distinguish reproduced failures from hypotheses in the report.
