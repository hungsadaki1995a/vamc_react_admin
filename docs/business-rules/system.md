# System — Fee Management

Menu `A09010300`, registry `SYS020103SC`. Design IDs `VPA09010301` (list), `VPA090103P01` (item), `VPA090103P02` (schedule).

## Search and export

[The list](../../src/features/system/fee-management/index.tsx) queries and exports the applied filters. Editing a draft alone leaves export unchanged. Search and Reset reload even on page 1 with unchanged criteria. Fee types come from common code group `FEE_ARTCL_SE_CD`.

## Editing

[FeeModal](../../src/features/system/fee-management/FeeModal.tsx) gates edits on write permission.

- Fixed (`FXAMT`) requires a positive fee. Rate (`TRF`) requires a percentage in (0, 100] and a positive minimum amount when provided. Switching methods clears fields belonging to the previous method.
- Legacy brokerage (`MDT`) still appears in lists. Use the status patch for a Use change. A normal update rejects this category. Deletion can fail for in-use or referenced rows.
- [API and error codes](../../src/api/system/fee-api.ts) distinguish invalid type or method (`FEE004`), missing amount or rate (`FEE005`) and a schedule without items (`FEE007`).
