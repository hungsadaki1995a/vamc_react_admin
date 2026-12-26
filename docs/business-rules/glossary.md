# VAMC terminology

| Term                | Meaning in this frontend                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Menu code           | Navigation and permission key, also used to select E2E tests.                                                                                          |
| Screen ID           | Check whether the identifier belongs to the component registry, a design document or the DB label lookup. See the [lookup example](../project-map.md). |
| Common code         | A value from a server-maintained group. Submit the code, display the supplied label.                                                                   |
| `useYn`             | Enabled (`Y`) or disabled (`N`). A blank list filter can select both.                                                                                  |
| `RD`, `WT`, `AL`    | Read, write including read, and all permissions for the active menu. See [useMenuPermission](../../src/hooks/use-menu-permission.ts).                  |
| `draft` / `applied` | Filter inputs vs. last submitted search in [usePagedList](../../src/hooks/use-paged-list.ts).                                                          |
| `tkcgEmpNo`         | Employee number of the assigned officer on a trade contract.                                                                                           |
| `atrzSttsCd`        | Approval status, separate from contract status `ctrtSttsCd`.                                                                                           |
