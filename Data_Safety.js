/** Display/write safety and deletion relations; no changes to business calculations. */
function masterDataText_(value) { return value == null ? '' : String(value).trim(); }

function validateStaffInput_(input) {
  input = input || {};
  if (masterDataText_(input.Ten_NV).length < 2) return 'Tên NV không được để trống (ít nhất 2 ký tự).';
  if (!['Quản lý', 'Điều khiển', 'Vận hành'].includes(masterDataText_(input.Vai_Tro))) return 'Vai trò nhân viên không hợp lệ.';
  if (input.Trang_Thai && !['Đang làm việc', 'Nghỉ việc', 'Chuyển công tác'].includes(masterDataText_(input.Trang_Thai))) return 'Trạng thái nhân viên không hợp lệ.';
  return '';
}

function validateEquipmentInput_(input) {
  input = input || {};
  if (masterDataText_(input.Ten_PT).length < 2) return 'Tên PT không được để trống (ít nhất 2 ký tự).';
  if (!masterDataText_(input.Nhom_PT)) return 'Chưa chọn nhóm PT.';
  if (!['Hoạt động', 'Đang sửa chữa', 'Thanh lý', 'Chuyển đơn vị'].includes(masterDataText_(input.Trang_thai))) return 'Trạng thái phương tiện không hợp lệ.';
  const maxYear = new Date().getFullYear();
  for (const field of ['Nam_SX', 'Nam_Su_Dung']) {
    const value = masterDataText_(input[field]);
    if (value && (!/^\d{4}$/.test(value) || Number(value) < 1890 || Number(value) > maxYear)) return 'Năm sản xuất/sử dụng phải là năm hợp lệ từ 1890 đến ' + maxYear + '.';
  }
  if (input.Nam_SX && input.Nam_Su_Dung && Number(input.Nam_Su_Dung) < Number(input.Nam_SX)) return 'Năm sử dụng không được trước năm sản xuất.';
  return '';
}

/** Read the actual sheets under the deletion lock, including both archive files.
 * Missing optional modules are allowed; unreadable configured history is not.
 */
function hasMasterDataReference_(kind, code) {
  const relations = {
    equipment: {
      PHAN_CONG_PT: ['Ma_PT_Ref'], NK_SC: ['Ma_PT_Ref'], LS_GIO_HD: ['Ma_PT_Ref'], LS_GIO_DC: ['Ma_PT_Ref'],
      DM_DAC_TINH_PT: ['Ma_PT_Ref'], KH_BD_PT: ['Ma_PT_Ref'], NK_BD: ['Ma_PT_Ref'], LS_DAI_TU_DC: ['Ma_PT_Ref'],
      TON_DONG_PT: ['Ma_PT'], DM_CAP_BD: ['Pham_Vi_PT'], NDK_HO_SO: ['Ma_PT_Ref']
    },
    staff: {
      PHAN_CONG_PT: ['Ma_NV_Ref'], NK_SC: ['Nguoi_BC_Ref', 'Nguoi_HT_Ref'], LS_GH: ['Nguoi_Ghi_Nhan_Ref'],
      LS_CV_SC: ['Nguoi_Ghi_Nhan_Ref'], LS_GIO_HD: ['Nguoi_Ghi_Nhan_Ref'], LS_GIO_DC: ['Nguoi_Ghi_Nhan_Ref'],
      DM_DAC_TINH_PT: ['Nguoi_Duyet_Ref'], LS_PHIEN_BD: ['Ma_NV_BD', 'Ma_NV_KT'],
      DM_NHOM_PT: ['Nguoi_Tao'], LS_AUDIT_LOG: ['Ma_NV_Ref'], NDK_HO_SO: ['Ma_NV_Ref']
    },
    damage: { NK_SC: ['Ma_HH_Ref'] }
  }[kind];
  if (!relations) throw new Error('Loại danh mục không hợp lệ.');
  code = masterDataText_(code);
  if (!code) throw new Error('Mã danh mục không hợp lệ.');
  const stores = [getSS_()];
  const deep = getDeepSS_(); // throws when a configured store is inaccessible
  if (deep && deep.getId() !== stores[0].getId()) stores.push(deep);
  for (const ss of stores) {
    for (const sheet of ss.getSheets()) {
      const name = sheet.getName(), base = name.replace(/_\d{4}$/, ''), columns = relations[base];
      if (!columns || sheet.getLastRow() < 4) continue;
      const width = sheet.getLastColumn();
      const headers = sheet.getRange(3, 1, 1, width).getValues()[0].map(masterDataText_);
      const indices = columns.map(c => ({name:c, index:headers.indexOf(c)})).filter(c => c.index >= 0);
      if (!indices.length) throw new Error('Chưa kiểm tra được liên kết trong ' + name + ': thiếu cột tham chiếu.');
      const rows = sheet.getRange(4, 1, sheet.getLastRow() - 3, width).getValues();
      if (rows.some(row => indices.some(c => (c.name === 'Pham_Vi_PT' || base === 'PHAN_CONG_PT' && c.name === 'Ma_PT_Ref')
        ? masterDataText_(row[c.index]).split(base === 'PHAN_CONG_PT' ? /[,;]/ : /[,;\s]+/).map(value=>value.trim()).includes(code)
        : masterDataText_(row[c.index]) === code))) return true;
    }
  }
  return false;
}
