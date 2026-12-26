---
name: create-modal
description: Add a registration, edit or detail popup to an existing VAMC admin screen.
---

# Create an admin popup

Start with the parent screen and a sibling popup. Check the popup section of `docs/development-guide.md` and the domain's shared form controls.

- Distinguish closed, create and edit states. In Fee Management the parent holds `null` when closed, `{ feeId: null }` to create and an ID to edit. Key or reset the form so reopening cannot reuse another record's draft.
- Confirm defaults, required fields, conditional validation, server error mapping and write access from the spec. Keep detail views readable for read-only users. Check submit paths as well as button visibility.
- Connect the existing save hook and feedback mechanism. Keep the draft on failure. Check close/reopen, switching records, pending submission and list refresh on success.
