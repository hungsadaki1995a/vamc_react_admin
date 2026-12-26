# Trade and approval

## Contract actions

[contractActions](../../src/features/trade/_shared/contract-actions.ts) checks write access first. Without it the action set is empty. With it, server `availableActions` wins, including an empty list.

Only when that field is missing does the UI derive actions from the officer, contract and approval state. The fallback keeps officer reassignment available. It cannot infer who should approve. During `INPROGRESS` or for a different officer it offers no further actions.

Run `pnpm test:rules` to check [action precedence and fallback](../../tests/contract-actions.spec.ts) locally.

## Approval inbox

[Approval Management](../../src/features/approval/approval-management/use-approval-list.ts) currently loads the signed-in employee's inbox and filters locally. An empty result cannot establish that no other approvals exist. Check the backend contract before extending search to historical or other employees' items.

For a decision, `useCanDecide` checks the target menu's write permission when the menu code is supplied. With no target code it defers the check to the backend.

The [workflow suite](../../e2e/README.md#workflow-suite-writes-data) exercises transitions against a writable backend.
