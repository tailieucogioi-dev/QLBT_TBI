const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const cells = {
  A4: 'Tên tàu', B4: 'Thời gian cập cầu', C4: 'Thời gian rời cầu', D4: 'Tổng thời gian chờ (giờ)', E4: 'Ghi chú',
  A5: 'TÀU A', B5: '09/08/2026 15:00', C5: '10/08/2026 01:00', D5: 1.5, E5: 'Chờ thủ tục',
  A6: 'TÀU A', B6: '09/08/2026 15:00', C6: '10/08/2026 01:00', D6: 10, E6: 'Dòng trùng',
  A7: 'TÀU KHÔNG CÓ', B7: '09/08/2026 16:00', C7: '10/08/2026 02:00', D7: 0, E7: '',
  A8: 'TÀU A', B8: '09/08/2026 17:00', C8: '09/08/2026 16:00', D8: -1, E8: 'Sai dữ liệu'
};

const context = {
  console,
  SHEET_NAMES: { KH_TAU: 'KH_Tau' },
  parseDateSafe(value) { return value instanceof Date ? value : new Date(value); },
  KTPT_getTauTgCc_(row) { return row && (row.TG_CC || row.TG_CC_Du_Kien); },
  KTPT_getTauTgRc_(row) { return row && (row.TG_RC || row.TG_RC_Du_Kien); },
  KTPT_importReadXlsx_(payload) { return { fileName: payload.fileName, sheets: { THOI_GIAN_CHO: cells } }; },
  KTPT_importCell_(sheetCells, address) { return Object.prototype.hasOwnProperty.call(sheetCells, address) ? sheetCells[address] : ''; },
  KTPT_importExcelDate_(value, fieldName) {
    if (value instanceof Date) return value;
    const match = String(value || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/);
    if (!match) throw new Error(fieldName + ' không hợp lệ');
    return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4]), Number(match[5]));
  }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_ReportService.js', 'utf8'), context, { filename: 'KTPT_ReportService.js' });
context.KTPT_reportReadRows_ = function() {
  return [{ Ma_CC: 'CC-A', Ten_Tau: 'TÀU A', TG_CC: new Date(2026, 7, 9, 15, 0), TG_RC: new Date(2026, 7, 10, 1, 0) }];
};

const result = context.KTPT_previewWaitingTimeImport({ fileName: 'MAU.xlsx', base64: 'stub' });
assert.strictEqual(result.success, true);
assert.strictEqual(result.previewOnly, true);
assert.deepStrictEqual(JSON.parse(JSON.stringify(result.summary)), { total: 4, matched: 1, needsReview: 3 });
assert.strictEqual(result.rows[0].Ma_CC, 'CC-A');
assert.strictEqual(result.rows[0].Trang_Thai, 'KHỚP');
assert.match(result.rows[1].Loi, /Trùng khóa/);
assert.match(result.rows[1].Loi, /nhỏ hơn toàn bộ/);
assert.match(result.rows[2].Loi, /Không khớp/);
assert.match(result.rows[3].Loi, /không âm/);
assert.match(result.rows[3].Loi, /không được trước/);
assert.strictEqual(result.proposedSchema.sheetName, 'KTPT_Thoi_Gian_Cho_Tau');
assert.deepStrictEqual(Array.from(result.proposedSchema.uniqueKey), ['Ten_Tau_Chuan_Hoa', 'TG_CC']);
assert.ok(!fs.readFileSync('KTPT_ReportService.js', 'utf8').includes('appendRow('), 'Preview endpoint không được ghi mù vào sheet.');
console.log('KTPT waiting-time preview tests: OK');
