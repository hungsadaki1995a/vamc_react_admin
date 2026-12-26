---
name: create-screen
description: Build a VAMC admin screen from a ticket or design, including menu resolution, list state and requested popups.
---

# Create an admin screen

- Resolve menu code, component key and design ID using `docs/project-map.md`. Check if a pending menu or an existing board already covers the request. Treat a screenshot as evidence for presentation only.
- Read the relevant parts of `docs/development-guide.md`. Compare one sibling in the target domain. Use `src/features/system/fee-management/` for a system list. Check domain `_shared` boards for other lists.
- Place the screen at `src/features/<domain>/<screen>/index.tsx`. The registry discovers folders at that depth. Add an override only for a confirmed key mismatch. Check the E2E manifest when the actual menu tree changes.
- For paged lists, bind inputs to `draft`, send `applied` with `pageQuery`, and use applied filters for export. Reload when Search or Reset reports an unchanged key. Check repeated search and page reset.
- Implement only specified actions. Verify their permission source and label mechanism against a sibling. Exercise loading, empty, populated and read-only states relevant to the ticket.
