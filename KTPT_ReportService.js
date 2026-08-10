// ====================================================================
// KTPT_ReportService.js - Khung service bao cao KT_PT
// ====================================================================

function KTPT_getReportInitData() {
  return {
    success: true,
    reportTypes: [
      { value: 'DAP_UNG_KHAI_THAC', text: 'Đáp ứng khai thác' },
      { value: 'SC_PT_LAM_TAU', text: 'Sửa chữa PT khi làm tàu' },
      { value: 'PT_KHONG_BO_TRI', text: 'PT không bố trí vào tàu' },
      { value: 'NANG_SUAT_KHAI_THAC', text: 'Năng suất khai thác' }
    ],
    masterData: KTPT_getMasterDataInit()
  };
}

function KTPT_getReportData(params) {
  return {
    success: false,
    message: 'Báo cáo KT_PT sẽ được triển khai ở giai đoạn sau.',
    params: params || {}
  };
}

