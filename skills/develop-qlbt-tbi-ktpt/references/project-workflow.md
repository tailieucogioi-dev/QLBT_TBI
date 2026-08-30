# KTPT Project Workflow Reference

## File map

- `KTPT_Config.js`: schema, enum, sheet names and phase constants.
- `KTPT_DataSource.js`: current/archive reads, writes, Ma_PT parsing and overlap checks.
- `KTPT_CodeGen.js`: Ma_CC and Ma_BT generation.
- `KTPT_PlanService.js`: plan creation, update, in-place edit and management data.
- `KTPT_AllocationService.js`: edit, cancel, split, add/remove and transfer equipment.
- `KTPT_Plan.html`: daily plan, yesterday update and edit/adjust modals.
- `KTPT_ImportService.js`: import phase.
- `KTPT_ReportService.js`, `KTPT_Report.html`: reporting phases.
- `KTPT_MasterDataService.js`, `KTPT_MasterData.html`: KTPT master data.

## Core sheets

- `KH_Tau`: one row per vessel call; primary key `Ma_CC`.
- `Bo_Tri_PT`: one equipment-group allocation per effective time range; primary key `Ma_BT`.
- Headers are on row 3; data starts at row 4.
- `Ma_PT` may contain comma-separated codes from the same `Nhom_PT`.
- `Nhu_Cau_Khai_Thac` is demand, not necessarily the selected-code count.

## Row lifecycle

- `KE_HOACH`: demand without assigned Ma_PT.
- `PHAN_CONG`: assigned Ma_PT for the initial effective range.
- `DIEU_CHINH`: assigned/demand state after a mid-range adjustment.
- `HIEU_LUC`: current effective row.
- `HET_HIEU_LUC`: historical row cut at an adjustment time.
- `HUY`: excluded from reports.

## Phase order

1. Foundation sheets, master data, code generation and overlap rules.
2. Create/update/edit/cancel/adjust TAU, BAI and KHAC plans.
3. Template import with validation, preview, row errors and explicit confirmation.
4. Shared filters and demand/repair/unallocated reports.
5. Productivity by vessel/cargo/equipment group, repair impact and TAN/TEU separation.
6. Regression with overlapping vessels, open repairs, BAI shifts, DEDICATED/SHARED and manual reconciliation.

Do not start a dependent phase while the preceding phase still changes the persisted history model.

## Client-server deployment set

For plan/edit/adjust changes, normally synchronize together:

- `KTPT_Plan.html`
- `KTPT_PlanService.js`
- `KTPT_AllocationService.js`
- `KTPT_DataSource.js`

Use `/dev` for latest saved project code. `/exec` may require a new deployment version.

## Test evidence levels

- Syntax OK: file parses only.
- Unit/mock OK: algorithm works against stubs only.
- Contract OK: client function names exist globally in local server source.
- Clasp status OK: intended project files are tracked and development artifacts are excluded.
- Apps Script integration OK: synchronized project exposes capabilities and calls succeed.
- Business test OK: UI result and Google Sheet mutations match expected row counts, IDs, states and time ranges.

Always state the highest level actually completed.
