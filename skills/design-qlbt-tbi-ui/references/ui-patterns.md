# QLBT_TBI UI Patterns

## Visual sources

- `WebAppUI.html`: global buttons, alerts, modals, context menus, and context-trigger cells.
- `_Utils.html`: `showMessage`, loading state, and shared context-menu helpers.
- `BreakdownReport.html`: compact header messages, filter sizing, tables, and record action menus.
- `KTPT_Plan.html`: full-screen two-step plan/allocation workflow.

## Message placement and size

Page-level and modal status share the header row with the title. Use approximately 12 px italic text, no filled alert background, and semantic text color. The preferred structure is title, flexible message, then close/action control:

```css
.modal-header {
  display: grid;
  grid-template-columns: minmax(180px, auto) minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}
.modal-header .message {
  background: none;
  border: 0;
  font-size: 12px;
  font-style: italic;
  margin: 0;
  padding: 0;
}
.modal-header .title { grid-column: 1; }
.modal-header .message { grid-column: 2; min-width: 0; }
.modal-header .close { grid-column: 3; justify-self: end; }
```

Do not rely on automatic grid placement. If `.message` is hidden, explicit columns keep `.close` at the far-right edge instead of moving it into the middle column. Verify the header visually in both message-visible and message-hidden states.

Keep text to one concise sentence where possible. On a narrow screen, let the message wrap or move to the next grid row within the header. Do not add a duplicate alert in the body and do not use a sticky message over a long form.

Use the established semantic palette:

- success: `#d4edda` / text `#155724`
- error: `#f8d7da` / text `#721c24`
- info: `#d1ecf1` / text `#0c5460`
- needs review: background `#fff7df`, border `#d49b22`
- invalid field: background `#fff0f0`, border `#c83f49`

## Forms and modals

- Full-screen operational modals may use `width: calc(100vw - 28px)` and `height: calc(100vh - 28px)`.
- Put `Quay lại` before `Đóng`; put the primary continuation/save button last.
- Imported or inferred values remain editable unless the business rule explicitly locks them.
- Highlight only the fields requiring review or correction.
- Loading text uses the same message area; disable the triggering button until completion.
- Modal footer buttons use about 34 px height, 13 px text, and compact horizontal padding.
- A short instruction such as “Chọn nhóm rồi chọn Mã PT” belongs in the header message area, not in a separate banner or body row.

## Long reports and fixed headers

When a report or modal contains a long list, users must not lose its context while scrolling:

- Keep the report page header fixed with `qlbt-sticky-page-header`.
- On a long modal, use `qlbt-scroll-modal` on the overlay, `qlbt-scroll-modal-header` for the fixed title/actions, and `qlbt-scroll-modal-body` for the only vertically scrolling region.
- Use `qlbt-scroll-table` on a scrollable table wrapper so its column headings remain visible.
- Do not give both the modal overlay and its content body independent vertical scrollbars. One visible body scrollbar is the target.
- Keep summary cards and primary modal actions fixed when they control the list being scrolled; place compact list actions on the same row as the cards and align them right when space permits.
- Preserve an established equivalent implementation instead of stacking the shared classes on top of another sticky/flex system.
- Verify with enough rows to overflow, at normal desktop width and a narrow viewport. Confirm that the page/modal title, close control, relevant actions, and table column headings remain visible while only the data rows move.

### Dense report tables

- On a normal desktop viewport, target roughly 15–17 visible data rows before the table body scrolls. The exact height may adapt to the screen, but avoid both a short 6–8-row viewport and an unbounded table that makes the whole page scroll.
- Keep the table header sticky inside the table's single vertical scrolling container. If horizontal scrolling is necessary, the header and data must move together.
- Determine column width from representative cell values and business importance. A long heading alone must not force a mostly empty, oversized column.
- Break a long heading into at most two meaningful lines, for example `Ngày tính` / `giờ HĐ` or `Chỉ số` / `hôm trước`. Keep words and business units together when splitting.
- Center compact dates, numeric indicators, status values, and their headings when this makes rows easier to compare. Keep long descriptions left-aligned.
- Before accepting horizontal scrolling, remove nonessential display-only columns, wrap headings, and reduce oversized columns. Do not remove data required for calculation or export merely to fit the screen.

## Compact input/action rows

When an input and button perform one operation, keep them on one row. A file import row should contain the file selector and `Đọc file và xem trước` button together; helper text sits below and spans the row. Use a responsive grid or flex layout that wraps only on narrow screens.

Do not align a button against a column that also contains helper text: that pushes the button below its input and wastes a row.

## Page top spacing

- Start the page title close to the top edge of the application's content area; avoid a large empty band above it.
- If the shared host adds excessive padding, offset it only on the affected view root. Do not reduce global `content-area` spacing and unintentionally move unrelated screens.
- Keep a smaller safe offset on narrow screens so the title does not collide with navigation or viewport controls.

## Dates and dependent fields

- Display every date as `dd/MM/yyyy` and every date-time as `dd/MM/yyyy HH:mm`. Keep ISO values only in hidden/internal state.
- Format table cells and summaries through shared display helpers; do not use raw `YYYY-MM-DD` substrings.
- When `Thời điểm lập kế hoạch`, `Ngày ca`, or `Ca kế hoạch` controls the proposed working window, recalculate `Ngày ca`, `TGBĐ`, and `TGKT` consistently.
- Derived values remain editable when the user may need to reflect actual operating time. A later manual edit must not be overwritten unless the controlling field changes again.

## Labels and source-data mapping

- Use labels that describe the user's action: `Nhập kế hoạch` instead of `Mở modal`.
- A preview table must use the source document's real business columns. For the production-plan PDF, `Cầu` and `Phương án` are separate adjacent columns and must not be shifted.
- Parser verification must assert representative semantic values (vessel, cargo, berth, plan, arrival/departure, and equipment demand), not only the number of rows returned.

## Clickable summary cards

Use the compact `BreakdownReport.html` card pattern when a result has multiple categories.

- Keep cards in one wrapping or horizontally scrollable row with roughly `6px 12px` padding.
- Let each card use an intrinsic compact width based on its label and value; do not force all cards to consume equal full-width columns when their contents are short. Allow wrapping on narrow screens.
- Use an 11 px label and a 13-14 px count.
- Center the label and primary value. Keep the value visually close to its label.
- Hide secondary explanatory text from the normal card layout. Show it as a compact tooltip on both mouse hover and keyboard focus; do not implement a mouse-only explanation. The tooltip must not change card height or push nearby content.
- Give each category a stable semantic accent: new/success green, continued/info blue, warning amber, blocking error red.
- Clicking a card makes it active and renders only that category's detail panel.
- Do not repeat warnings inside a plan/action row when the corresponding fields are already highlighted in the edit modal.

## Clickable record codes and menus

The application already uses `.context-menu`, `.context-trigger-cell`, and `showContextMenu`. Reuse those primitives.

- If a record offers multiple actions, clicking its code opens a small text menu adjacent to the pointer.
- Select the record before opening the menu so each action has a stable target.
- Typical order: view/select, edit, operational action, separator, delete.
- Disable unavailable actions and explain why in a title or nearby message.
- Close on outside click and Escape.
- Keep destructive items red and separated from ordinary actions.

## Data safety reflected in UI

Client validation improves speed, but the server remains authoritative. The server must validate all rows before any write and commit related sheet changes atomically. If the server rejects a plan, keep the modal open, show the error at its top, highlight relevant fields where possible, and do not refresh as if a save succeeded.

## Review checklist

- Message shares the correct page/modal header row with the title.
- Close control remains at the far right with the message both visible and hidden.
- Error remains visible without covering inputs or creating a duplicate body alert.
- Needs-review and invalid fields are distinguishable.
- Summary categories are compact, clickable, and only one detail category is visible at a time.
- Buttons are ordered Back, Close/Cancel, Primary.
- Record codes with several actions open a text menu.
- Menu closes outside/Escape and does not leave stale selection.
- Mobile/narrow layout remains usable.
- Server failure produces no success state and no partial data.
- Input/action pairs share a compact row where practical.
- Dates use `dd/MM/yyyy`; date-times use `dd/MM/yyyy HH:mm`.
- Derived schedule fields synchronize after their controlling field changes and remain editable.
- Preview columns match the source document semantically, with exact-value parser tests.
- Long reports keep the page title visible; long modals keep their title/actions visible; scrollable table headers remain fixed, with only one vertical content scrollbar.
- Dense report tables show a useful desktop-sized row window (normally 15–17 rows), wrap oversized headings, and avoid columns made wide only by their headings.
- Summary cards fit their content, center label/value, and expose secondary help on both hover and keyboard focus without increasing their resting height.
- Report-specific helper text changes immediately when the report selection changes, including while the new result is still loading.
