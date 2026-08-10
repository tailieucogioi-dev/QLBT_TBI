// ====================================================================
// KTPT_ImportService.js - Khung import ke hoach KT_PT
// ====================================================================

function KTPT_getImportTemplateInfo() {
  return {
    success: true,
    templates: [
      {
        name: 'KH_Tau',
        sheetName: SHEET_NAMES.KH_TAU,
        requiredColumns: KTPT_getSheetDefinitions().KH_TAU.headers
      },
      {
        name: 'Bo_Tri_PT',
        sheetName: SHEET_NAMES.BO_TRI_PT,
        requiredColumns: KTPT_getSheetDefinitions().BO_TRI_PT.headers
      }
    ]
  };
}

