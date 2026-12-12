/** Durable staging is a technical copy, never a business/history sheet. */
function archiveRecoverySheetName_(sheetName) { return '__QLBT_ARCHIVE_RECOVERY_' + sheetName; }

function archiveReadRows_(sheet, startRow, count, width) {
  if (!count) return [];
  const range = sheet.getRange(startRow, 1, count, width), values = range.getValues(), formulas = range.getFormulas();
  return values.map((row, i) => row.map((value, j) => formulas[i][j] || literalSheetText_(value)));
}

function archiveCellKey_(value) {
  if (value instanceof Date) return ['date', value.getTime()];
  // Leading apostrophe is the Sheets literal escape used by archiveReadRows_.
  return value == null ? '' : value;
}

function archiveRowsEqual_(left, right, headers, includeStt) {
  return left.length === right.length && left.every((value, i) =>
    !includeStt && headers[i] === 'STT' || JSON.stringify(archiveCellKey_(value)) === JSON.stringify(archiveCellKey_(right[i])));
}

function archiveAssertHeaders_(sheet, headers) {
  const actual = sheet.getLastRow() >= 3
    ? sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0].map(v => String(v || '').trim()) : [];
  if (actual.length !== headers.length || actual.some((v, i) => v !== headers[i])) throw new Error('Tiêu đề ' + sheet.getName() + ' không khớp nguồn; chưa dọn dữ liệu nguồn.');
}

function archiveMergeRows_(baseName, sourceRows, existingRows, headers) {
  const byKey = new Map(), pending = [];
  existingRows.concat(sourceRows).forEach((row, index) => {
    const key = getArchiveRowKey_(baseName, row, headers);
    if (!key) throw new Error('Sheet ' + baseName + ' có dòng không xác định được khóa.');
    if (byKey.has(key)) {
      if (!archiveRowsEqual_(byKey.get(key), row, headers, false)) throw new Error('Xung đột lưu trữ: ' + baseName + ', mã ' + key + ' có nội dung khác nhau. Dữ liệu nguồn được giữ để đối chiếu.');
      return;
    }
    byKey.set(key, row);
    if (index >= existingRows.length) pending.push(row.slice());
  });
  return pending;
}

function archiveVerifyRows_(baseName, sourceRows, targetSheet, headers) {
  const actual = archiveReadRows_(targetSheet, 4, Math.max(0, targetSheet.getLastRow() - 3), headers.length);
  archiveMergeRows_(baseName, sourceRows, actual, headers);
  const keys = new Set(actual.map(row => getArchiveRowKey_(baseName, row, headers)));
  sourceRows.forEach(row => {
    if (!keys.has(getArchiveRowKey_(baseName, row, headers))) throw new Error('Chưa đối chiếu đủ dữ liệu ' + targetSheet.getName() + ' trong kho lưu trữ.');
  });
}

function restoreInterruptedArchive_(ss, sheetName) {
  const staged = ss.getSheetByName(archiveRecoverySheetName_(sheetName));
  if (!staged) return false;
  const source = ss.getSheetByName(sheetName);
  if (!source) throw new Error('Thiếu sheet nguồn ' + sheetName + '; bản phục hồi vẫn được giữ.');
  const rows = staged.getLastRow(), cols = staged.getLastColumn();
  if (rows < 3 || !cols) throw new Error('Bản phục hồi ' + sheetName + ' chưa hợp lệ; chưa dọn nguồn.');
  staged.getRange(1, 1, rows, cols).copyTo(source.getRange(1, 1));
  if (source.getLastRow() > rows) source.getRange(rows + 1, 1, source.getLastRow() - rows, cols).clearContent();
  SpreadsheetApp.flush();
  const expected = archiveReadRows_(staged, 1, rows, cols), actual = archiveReadRows_(source, 1, rows, cols);
  if (!expected.every((r, i) => archiveRowsEqual_(r, actual[i], [], true))) throw new Error('Chưa phục hồi đủ ' + sheetName + '; giữ nguyên bản phục hồi để thử lại.');
  ss.deleteSheet(staged);
  invalidateSheetCaches_(sheetName);
  return true;
}

function compactArchiveSourceSafely_(ss, sheet, headers, originalRows, keepRows) {
  const name = sheet.getName(), recoveryName = archiveRecoverySheetName_(name);
  if (ss.getSheetByName(recoveryName)) throw new Error('Còn bản phục hồi lưu trữ ' + name + '; cần phục hồi trước.');
  const staged = sheet.copyTo(ss);
  // Verify the durable copy before the first destructive source operation.
  try {
    archiveAssertHeaders_(staged, headers);
    const saved = archiveReadRows_(staged, 4, originalRows.length, headers.length);
    if (staged.getLastRow() !== originalRows.length + 3 || !originalRows.every((row, i) => archiveRowsEqual_(row, saved[i], headers, true))) throw new Error('Bản phục hồi ' + name + ' không khớp; chưa dọn nguồn.');
  } catch (error) {
    // An unverified copy must never be selected for restoration on a later run.
    ss.deleteSheet(staged);
    throw error;
  }
  staged.setName(recoveryName);
  staged.hideSheet();
  try {
    if (keepRows.length) sheet.getRange(4, 1, keepRows.length, headers.length).setValues(keepRows);
    if (originalRows.length > keepRows.length) sheet.getRange(4 + keepRows.length, 1, originalRows.length - keepRows.length, headers.length).clearContent();
    SpreadsheetApp.flush();
    const actual = archiveReadRows_(sheet, 4, keepRows.length, headers.length);
    if (!keepRows.every((row, i) => archiveRowsEqual_(row, actual[i], headers, true)) || sheet.getLastRow() !== 3 + keepRows.length) throw new Error('Dữ liệu giữ lại chưa khớp ' + name + '.');
    ss.deleteSheet(staged);
  } catch (error) {
    try { restoreInterruptedArchive_(ss, name); }
    catch (restoreError) { throw new Error(error.message + ' ' + restoreError.message + ' Không xóa bản phục hồi.'); }
    throw error;
  }
  invalidateSheetCaches_(name);
}
