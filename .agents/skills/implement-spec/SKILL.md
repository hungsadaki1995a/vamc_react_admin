---
name: implement-spec
description: Translate a VAMC BA document, screen specification or annotated design into scoped frontend changes across related behaviors.
---

# Implement a specification

Identify the requested screens, popups and revision. Search by design ID and menu code using `docs/project-map.md`. For long specs read the relevant sections and their referenced shared rules.

Map each requested interaction to its role, initial state, input, expected outcome, data source and observable test. Use the approved spec for intended behavior and the API contract for transport. Treat `docs/business-rules/` as notes about current behavior. Flag material conflicts before implementing the disputed part.

Reuse the nearest screen or board. Preserve states and actions outside the requested revision. Verify acceptance criteria individually and report missing dependencies or unverified criteria.
