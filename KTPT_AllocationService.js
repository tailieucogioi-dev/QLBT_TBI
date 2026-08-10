// ====================================================================
// KTPT_AllocationService.js - Khung xu ly dieu chinh bo tri PT
// ====================================================================

function KTPT_getAllocationAdjustmentReasons() {
  return [
    { value: 'HU_HONG_THAY_THE', text: 'Phương tiện hư hỏng, thay phương tiện khác' },
    { value: 'HET_NHU_CAU', text: 'Hết nhu cầu khai thác' },
    { value: 'DIEU_SANG_TAU_KHAC', text: 'Thiếu phương tiện ở tàu khác, điều chuyển' },
    { value: 'BO_SUNG_NHU_CAU', text: 'Bổ sung theo nhu cầu khai thác' },
    { value: 'KHAC', text: 'Lý do khác' }
  ];
}

function KTPT_previewAllocationAdjustment(draft) {
  return {
    success: true,
    overlap: KTPT_checkAllocationOverlap(draft || {}),
    reasons: KTPT_getAllocationAdjustmentReasons()
  };
}

