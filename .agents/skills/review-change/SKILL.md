---
name: review-change
description: Review a VAMC diff or PR for regressions, scope creep, permission mistakes and missing tests when the user asks for review.
---

# Review a change

Default to read-only. Use the requested range or paths. For working tree reviews inspect staged, unstaged and relevant untracked files, preserving the user's changes.

- Compare each changed behavior with the ticket. Trace only affected callers, especially for shared controls, API contracts and cache keys.
- For lists check applied vs. draft filters, repeated Search/Reset, paging, sorting and export. For modals check switching records, submit errors and stale detail data.
- Verify the action's real authority. Approval decisions can depend on the target menu. Server-provided trade actions can intentionally be empty. Check both locales when the feature uses translation keys.
- Prioritize reproducible problems. Give severity, file and line, triggering input, consequence and a focused fix. Separate assumptions and test gaps. If no findings, say so and identify coverage limits.
