---
name: design-qlbt-tbi-ui
description: Review, design, implement, and test consistent user interfaces for the QLBT_TBI Google Apps Script application. Use for QLBT_TBI HTML screens, reports, full-screen modals, form validation, status/error/success messages, clickable record-code action menus, responsive tables, or visual consistency work in WebAppUI.html, _Utils.html, report views, and KTPT_*.html.
---

# QLBT_TBI UI Design

Use the application's established report and management screens as the visual baseline. Preserve existing workflows while making state, validation, and available actions obvious to Vietnamese operators.

## Workflow

1. Inspect `WebAppUI.html`, `_Utils.html`, and the closest established screen before editing.
2. Identify the screen state: normal, loading, needs review, invalid, success, or destructive confirmation.
3. Put the compact message in the owning page/modal header row, between the title and close/action control. On narrow screens, allow it to wrap within the header instead of creating a large body alert.
4. Mark individual fields that need review; do not replace field-level feedback with one large alert.
5. For record codes with multiple actions, open a compact text action menu on click. If there is only one safe action, direct navigation is acceptable.
6. Keep primary, secondary, and destructive actions visually distinct and in a consistent footer.
7. Test keyboard/mouse behavior, small screens, scroll position, and server-error behavior.
8. For imported data, compare each displayed field with the source document's business column before accepting parser or UI tests.

## Required Rules

- Use 12–13 px for compact status messages and 13–14 px for menu items and table cells.
- Keep modal messages on the same row as the modal title. Use colored text without a large alert background; never let a sticky alert or multi-line notice block cover form fields.
- For long report pages and long report modals, keep the report title/modal header fixed and scroll only the result body. In scrollable tables, keep the column header row fixed. Prefer the shared `qlbt-sticky-page-header`, `qlbt-scroll-modal`, `qlbt-scroll-modal-header`, `qlbt-scroll-modal-body`, and `qlbt-scroll-table` classes; scope custom behavior when an established screen already has an equivalent implementation.
- Assign the title, message, and close control to explicit header grid columns/areas. Hiding the message must never move the close control away from the far-right edge.
- Put a one-line operational hint in the modal header message area. Do not spend a separate body row on the same hint.
- Prefer field highlights, compact helper text, or clickable summary cards over repeating the same warnings in a body alert.
- When several result categories exist, use compact colored summary cards. Clicking one card must show only that category's detail; do not render every detail list at once.
- Size summary cards to their label and value instead of stretching every card across the full row. Center the card label and value. Put secondary explanations in a tooltip that appears on mouse hover and keyboard focus so the explanation remains accessible without increasing card height.
- In dense report tables, size columns from representative data rather than a long heading. When a heading is wider than its values, wrap it into at most two meaningful lines and center compact headings and values where that improves scanning; do not widen the whole table merely to keep every heading on one line.
- Give long result tables a bounded body that normally shows about 15–17 data rows on a desktop viewport, then scroll the rows while keeping the column headings fixed. Preserve horizontal scrolling only when semantic columns still cannot fit after sensible wrapping and width reduction.
- When a report selector changes the meaning of a helper note, update that note immediately on selection; do not leave guidance from the previous report visible while new data loads.
- Use pale amber for values imported or inferred but still requiring review. Use pale red only for invalid values that block continuation.
- Clear a field marker when the user changes that field, then validate again before save.
- Never show success if the server reports failure or a write was only partial.
- Disable repeated submission while a request is running.
- Use concise Vietnamese text that states the problem and the corrective action.
- Use compact modal footer buttons, approximately 34 px high with 13 px text. Order them Back, Close/Cancel, Primary.
- Conserve vertical space: place an input and its immediate action on the same row when they form one operation (for example, file selector plus `Đọc file và xem trước`). Put helper text on a short row below.
- Keep operational page roots close to the top of the host content area. Do not leave a large empty band above the page title; correct excessive host padding with a view-scoped rule instead of changing every screen.
- Display dates as `dd/MM/yyyy` and date-times as `dd/MM/yyyy HH:mm` throughout the Vietnamese UI. Technical ISO values may remain internal only.
- When one field controls derived dates or times, update dependent fields immediately while keeping them editable when the workflow permits manual correction.
- Use business action labels such as `Nhập kế hoạch`, not implementation labels such as `Mở modal`.
- Table headings and parsed values must preserve the source document's business meaning. Never relabel or shift `Phương án` into `Cầu`, or accept a row-count-only parser test as proof of correct mapping.
- A destructive action must use a separate confirmation modal with the exact affected record and scope.
- Clickable codes must look interactive: teal/blue, semibold, dotted underline or existing context-trigger styling.
- A code action menu must close on outside click and Escape, stay inside the viewport, and use text labels such as `Xem chi tiết`, `Sửa...`, `Xóa...`.

## References

Read [UI patterns](references/ui-patterns.md) when choosing exact placement, color, sizing, or interaction behavior.
