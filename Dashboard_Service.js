// ====================================================================
// HÀM HỖ TRỢ ĐỌC DỮ LIỆU TỔNG HỢP CHO DASHBOARD
// ====================================================================

const DASHBOARD_CACHE_TTL_SECONDS = 600;

function dashboardCacheDigest_(value) {
    const text = String(value || '');
    if (typeof digestToHex_ === 'function') return digestToHex_(text);
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

function makeDashboardCacheKey_(version, scope, sheetVersionToken, userRole, userMaNv, startDate, endDate) {
    const spreadsheet = typeof SPREADSHEET_ID === 'undefined' ? '' : SPREADSHEET_ID;
    const identity = JSON.stringify([spreadsheet, sheetVersionToken, userRole, userMaNv, startDate, endDate]);
    return `dashboard_${version}_${scope}_${dashboardCacheDigest_(identity)}`;
}

function dashboardRepairRangeDependencies_(startDate, endDate) {
    const sheets = [SHEET_NAMES.NK_SC];
    const currentYear = new Date().getFullYear();
    for (let year = parseDateSafe(startDate).getFullYear(), endYear = parseDateSafe(endDate).getFullYear(); year <= endYear && year < currentYear; year++) {
        sheets.push(SHEET_NAMES.NK_SC + '_' + year);
    }
    return sheets;
}

function parseDashboardPayload_(json) {
    // Apps Script HTML RPC requires dates to stay in their serialized form.
    const result = JSON.parse(json);
    const sections = [result?.statusSummary, result?.statsSummary, result?.preConversionAlerts?.counts];
    if (!sections.every(section => section && typeof section === 'object' && !Array.isArray(section))) {
        throw new Error('Dữ liệu Dashboard chưa đầy đủ.');
    }
    return result;
}

function readDashboardCache_(cache, key, parsePayload) {
    let raw;
    try {
        raw = cache.get(key);
    } catch (error) {
        Logger.log(`WARNING: Đọc cache Dashboard thất bại: ${error.message}`);
        return null;
    }
    if (!raw) return null;
    try {
        return parsePayload(raw);
    } catch (error) {
        try { cache.remove(key); } catch (ignore) {}
        Logger.log(`WARNING: Cache Dashboard không hợp lệ: ${error.message}`);
        return null;
    }
}

function logDashboardPerformance_(requestedScope, returnedScope, cacheState, startedAtMs, cacheWriteState) {
    const writeInfo = cacheWriteState ? ` cacheWrite=${cacheWriteState}` : '';
    Logger.log(
        `DASHBOARD_PERF requested=${requestedScope} returned=${returnedScope} ` +
        `cache=${cacheState} durationMs=${Date.now() - startedAtMs}${writeInfo}`
    );
}

function attachDashboardPerformanceDiagnostics_(result, requestedScope, returnedScope, cacheState, startedAtMs, cacheWriteState) {
    return Object.assign({}, result, {
        performanceDiagnostics: {
            requestedScope: requestedScope,
            returnedScope: returnedScope,
            cacheState: cacheState,
            ...(cacheWriteState ? { cacheWriteState } : {}),
            serverDurationMs: Date.now() - startedAtMs
        }
    });
}

function summarizeMaintenanceWarningsForDashboard_(rows) {
    const byPt = {};
    (Array.isArray(rows) ? rows : []).forEach(row => {
        const maPt = String(row && row.maPt || '').trim();
        const category = String(row && row.category || '').trim();
        if (!maPt || (category !== 'QUA_HAN' && category !== 'SAP_DEN_HAN')) return;
        if (category === 'QUA_HAN' || !byPt[maPt]) byPt[maPt] = category;
    });
    return Object.keys(byPt).reduce((summary, maPt) => {
        if (byPt[maPt] === 'QUA_HAN') summary.overdue++;
        else summary.upcoming++;
        return summary;
    }, { overdue: 0, upcoming: 0 });
}

function buildMaintenanceOverviewForDashboard_(rows) {
    const selectedDueByPt = {};
    const activeByPt = {};
    const duePriority = { QUA_HAN: 1, SAP_DEN_HAN: 2 };
    (Array.isArray(rows) ? rows : []).forEach(row => {
        const maPt = String(row && row.maPt || '').trim();
        const category = String(row && row.category || '').trim();
        if (!maPt) return;
        if (category === 'DANG_BAO_DUONG') {
            if (!activeByPt[maPt]) activeByPt[maPt] = row;
            return;
        }
        if (!duePriority[category]) return;
        const existing = selectedDueByPt[maPt];
        const remaining = Number(row.khoangCachDenHan);
        const existingRemaining = existing ? Number(existing.khoangCachDenHan) : NaN;
        if (!existing || duePriority[category] < duePriority[existing.category] ||
            (category === existing.category && Number.isFinite(remaining) &&
             (!Number.isFinite(existingRemaining) || remaining < existingRemaining))) {
            selectedDueByPt[maPt] = row;
        }
    });

    const result = { counts: { upcoming: 0, overdue: 0, active: 0 }, upcoming: [], overdue: [], active: [] };
    const appendRow = (maPt, row, key) => {
        result.counts[key]++;
        result[key].push({
            maPt: maPt,
            tenPt: String(row.tenPt || '').trim(),
            nhomPt: String(row.nhomPt || '').trim(),
            phanHe: String(row.phanHe || '').trim(),
            capKeTiep: String(row.capKeTiep || '').trim(),
            mocGioDenHan: row.mocGioDenHan == null ? null : Number(row.mocGioDenHan),
            ngayDenHan: row.ngayDenHan || '',
            chiSoHienTai: row.chiSoHienTai == null ? null : Number(row.chiSoHienTai),
            khoangCachDenHan: row.khoangCachDenHan == null ? null : Number(row.khoangCachDenHan),
            donViDenHan: String(row.donViDenHan || '').trim(),
            maNkBd: row.activeRecord ? String(row.activeRecord.maNkBd || '').trim() : '',
            maPhienBd: row.activeRecord && row.activeRecord.openSession ? String(row.activeRecord.openSession.maPhienBd || '').trim() : '',
            batDau: row.activeRecord && row.activeRecord.openSession ? row.activeRecord.openSession.batDau || '' : ''
        });
    };
    Object.keys(selectedDueByPt).forEach(maPt => {
        const row = selectedDueByPt[maPt];
        appendRow(maPt, row, row.category === 'QUA_HAN' ? 'overdue' : 'upcoming');
    });
    Object.keys(activeByPt).forEach(maPt => appendRow(maPt, activeByPt[maPt], 'active'));
    ['upcoming', 'overdue', 'active'].forEach(key => result[key].sort((a, b) =>
        a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true })
    ));
    return result;
}

/**
 * Lấy dữ liệu trạng thái thiết bị và thống kê cho Dashboard.
 * @param {string} startDateString Ngày bắt đầu thống kê (YYYY-MM-DD).
 * @param {string} endDateString Ngày kết thúc thống kê (YYYY-MM-DD).
 * @param {boolean} forceRefresh Có buộc đọc lại các nguồn Dashboard hay không.
 * @param {string} loadScope CORE để tải thẻ chính trước; mặc định/FULL để tải đủ thống kê.
 * @returns {object} Dữ liệu Dashboard tổng hợp.
 */
function getDashboardData(startDateString, endDateString, forceRefresh, loadScope) {
    const userSession = requireManagerSession_();
    const invoke = () => getDashboardDataMeasuredImpl_(userSession, startDateString, endDateString, forceRefresh, loadScope);
    return typeof withOperationPerformance_ === 'function' ? withOperationPerformance_(invoke) : invoke();
}

function getDashboardDataMeasuredImpl_(userSession, startDateString, endDateString, forceRefresh, loadScope) {
    const requestStartedAtMs = Date.now();
    const userMaNV = userSession.maNv;
    const userRole = userSession.role;
    const refreshRequested = forceRefresh === true;
    const requestedScope = String(loadScope || '').toUpperCase() === 'CORE' ? 'CORE' : 'FULL';
    const coreOnly = requestedScope === 'CORE';
    const measure = (stage, callback) => {
        try {
            return typeof operationPerformanceStage_ === 'function' ? operationPerformanceStage_(stage, callback) : callback();
        } catch (error) {
            if (/\bDEADLINE_EXCEEDED\b/i.test(String(error.message || error))) {
                Logger.log(`DASHBOARD_READ_ERROR stage=${stage} code=DEADLINE_EXCEEDED`);
            }
            throw error;
        }
    };
    const repairRangeSheets = dashboardRepairRangeDependencies_(startDateString, endDateString);

    // Nút Làm mới vô hiệu hóa cache nguồn mà không báo thay đổi nghiệp vụ.
    if (refreshRequested) {
        refreshSheetReadCaches_([
            ...repairRangeSheets,
            SHEET_NAMES.LS_GH,
            SHEET_NAMES.DM_HU_HONG,
            SHEET_NAMES.DM_PT,
            SHEET_NAMES.DM_NHOM_PT,
            SHEET_NAMES.DM_DAC_TINH_PT,
            SHEET_NAMES.DM_NV,
            SHEET_NAMES.PHAN_CONG_PT,
            SHEET_NAMES.KH_BD_PT,
            SHEET_NAMES.NK_BD,
            SHEET_NAMES.LS_PHIEN_BD,
            SHEET_NAMES.DM_CAP_BD,
            SHEET_NAMES.LS_GIO_HD,
            SHEET_NAMES.LS_GIO_DC
        ].filter(Boolean));
    }
    
    // THÊM: Kiểm tra Service Cache cho Dashboard (Lưu ngắn hạn để tăng tốc đăng nhập)
    const cache = CacheService.getScriptCache();
    // THÊM: Sử dụng Phiên bản Cache (v2) để tránh dữ liệu cũ bị lệch mốc thời gian
    const APP_CACHE_VERSION = "v13_20261111_manager_scope";
    // Managers see the same fleet. Keep the employee in the key for restricted scopes.
    const cacheUser = typeof ROLE_MANAGER !== 'undefined' && userRole === ROLE_MANAGER ? '' : userMaNV;

    const dashboardDependencies = [
        ...repairRangeSheets,
        SHEET_NAMES.LS_GH,
        SHEET_NAMES.DM_PT,
        SHEET_NAMES.PHAN_CONG_PT,
        SHEET_NAMES.DM_DAC_TINH_PT,
        SHEET_NAMES.KH_BD_PT,
        SHEET_NAMES.NK_BD,
        SHEET_NAMES.LS_PHIEN_BD,
        SHEET_NAMES.DM_CAP_BD,
        SHEET_NAMES.LS_GIO_HD,
        SHEET_NAMES.LS_GIO_DC,
        'CONFIG_CONVERSION_THRESHOLD',
        'CONFIG_ARCHIVE'
    ].filter(Boolean);
    const dashboardVersionToken = measure('dashboardVersionReadMs', () => typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_(dashboardDependencies)
        : '0');
    // A cached FULL result also satisfies a CORE request with the same data and access scope.
    if (coreOnly && !refreshRequested) {
        const fullCacheKey = makeDashboardCacheKey_(APP_CACHE_VERSION, 'full', dashboardVersionToken, userRole, cacheUser, startDateString, endDateString);
        const fullResult = measure('dashboardCacheReadMs', () => readDashboardCache_(cache, fullCacheKey, parseDashboardPayload_));
        if (fullResult) {
            logDashboardPerformance_(requestedScope, 'FULL', 'HIT', requestStartedAtMs);
            return attachDashboardPerformanceDiagnostics_(fullResult, requestedScope, 'FULL', 'HIT', requestStartedAtMs);
        }
    }

    const dashboardScopeKey = coreOnly ? 'core' : 'full';
    const dashboardCacheKey = makeDashboardCacheKey_(APP_CACHE_VERSION, dashboardScopeKey, dashboardVersionToken, userRole, cacheUser, startDateString, endDateString);
    const cachedResult = refreshRequested ? null
        : measure('dashboardCacheReadMs', () => readDashboardCache_(cache, dashboardCacheKey, parseDashboardPayload_));
    if (cachedResult) {
        logDashboardPerformance_(requestedScope, requestedScope, 'HIT', requestStartedAtMs);
        return attachDashboardPerformanceDiagnostics_(cachedResult, requestedScope, requestedScope, 'HIT', requestStartedAtMs);
    }
    
    Logger.log("Code.gs: Recalculating Dashboard Data...");
    
    const nowLog = new Date();
    safeLog(`Code.gs: getDashboardData [${nowLog.toISOString()}] - Input: ${startDateString} to ${endDateString}`);
    const { allNkScCurrentData, allLsGhCurrentData, allPhuongTien } = measure('dashboardCurrentSourcesMs', () => ({
        allNkScCurrentData: getCachedSheetData_(SHEET_NAMES.NK_SC),
        allLsGhCurrentData: getCachedSheetData_(SHEET_NAMES.LS_GH),
        allPhuongTien: getCachedSheetData_(SHEET_NAMES.DM_PT)
    }));
    // Chỉ người Điều khiển mới cần đọc phân công. Dashboard không
    // hiển thị tên người báo cáo nên không cần nạp DM_NV ban đầu.
    const pcPtData = userRole === ROLE_OPERATOR
        ? getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT)
        : [];

    let filteredPhuongTien = allPhuongTien;
    if (userRole === ROLE_OPERATOR) {
        const assignedMaPts = new Set();
        for (const pc of pcPtData) {
            if (String(pc.Ma_NV_Ref).trim() === String(userMaNV).trim()) {
                assignmentPtCodes_(pc.Ma_PT_Ref).forEach(code => assignedMaPts.add(code));
            }
        }
        const allowedByGroup=new Set(assignmentFilterStaffCodes_(userMaNV,Array.from(assignedMaPts),allPhuongTien));
        filteredPhuongTien = allPhuongTien.filter(pt => allowedByGroup.has(String(pt.Ma_PT).trim()));
    }
    // 2. Tính toán Trạng thái Thiết bị
    const dashboardOpenRepairMap = typeof buildOpenRepairMapByMaPt_ === 'function'
        ? buildOpenRepairMapByMaPt_(allNkScCurrentData)
        : {};
    const dashboardOpenMaintenanceMap = measure('dashboardOpenMaintenanceMs', () =>
        typeof buildOpenMaintenanceMapByMaPt_ === 'function' ? buildOpenMaintenanceMapByMaPt_() : {});
    const statusReport = calculateEquipmentStatus_(filteredPhuongTien, allNkScCurrentData, [], dashboardOpenRepairMap, dashboardOpenMaintenanceMap);
    let maintenanceWarnings = { overdue: 0, upcoming: 0 };
    let maintenanceOverview = { counts: { upcoming: 0, overdue: 0, active: 0 }, upcoming: [], overdue: [], active: [] };
    try {
        // Dashboard dùng mốc đến hạn và trạng thái, không cần tính ngày dự kiến của từng kế hoạch.
        const maintenancePlanData = measure('dashboardMaintenanceMs', () => typeof getMaintenancePlanDataMeasuredImpl_ === 'function'
            ? getMaintenancePlanDataMeasuredImpl_(false, '', true)
            : null);
        maintenanceWarnings = summarizeMaintenanceWarningsForDashboard_(maintenancePlanData && maintenancePlanData.rows);
        maintenanceOverview = buildMaintenanceOverviewForDashboard_(maintenancePlanData && maintenancePlanData.rows);
    } catch (maintenanceWarningError) {
        safeLog(`Dashboard: Không tổng hợp được cảnh báo bảo dưỡng (${maintenanceWarningError.message}).`);
        throw new Error('Không đọc được số liệu bảo dưỡng. Vui lòng tải lại Dashboard. ' + maintenanceWarningError.message);
    }

    // 3. Tính toán Thống kê (30 ngày gần nhất)
    const stats = coreOnly
        ? {
            mostFrequentBreakdownEquipment: '',
            mostFrequentBreakdownMaPt: null,
            longestRepair: '',
            breakdownChartData: [['Phương tiện', 'Số phiếu HH']],
            totalBreakdownTickets: 0
        }
        : measure('dashboardStatisticsMs', () => calculateStatistics_(startDateString, endDateString, () =>
            measure('dashboardRepairRangeMs', () => getCombinedDataByRange_(SHEET_NAMES.NK_SC, startDateString, endDateString, 'Ngay_Gio_BD')),
            filteredPhuongTien, refreshRequested));
    
    // ====================================================================
    // 4. TÍNH TOÁN CẢNH BÁO QUÁ HẠN (TÍCH HỢP LOGIC)
    // ====================================================================
    const THRESHOLD_HOURS = getConversionThreshold(); 
    const WARNING_THRESHOLD_HOURS = THRESHOLD_HOURS * 0.75; 
    const WARNING_THRESHOLD_MS = WARNING_THRESHOLD_HOURS * 36e5;
    const CONVERSION_THRESHOLD_MS = THRESHOLD_HOURS * 36e5;
    const now = new Date().getTime();
    const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
    
    // Hàm tiện ích định dạng giờ (Đã có trong Code.gs)
    const formatHours = (hours) => {
        const days = Math.floor(hours / 24);
        const remainingHours = (hours % 24).toFixed(2);
        return days > 0 ? `${days} ngày ${remainingHours} giờ` : `${remainingHours} giờ`;
    };

    let countDX = 0;
    let countCD = 0;
    let countKH = 0;
    const allAlerts = [];
    
    // Map Ngày KH KT hiện tại (bao gồm cả gia hạn)
    const lsGhMap = {};
    allLsGhCurrentData.forEach(ls => {
        const maNkRef = String(ls.Ma_NK_Ref).trim();
        const ghiNhanDate = new Date(ls.Ngay_Gio_Ghi_Nhan);
        if (!lsGhMap[maNkRef] || ghiNhanDate > new Date(lsGhMap[maNkRef].Ngay_Gio_Ghi_Nhan)) {
            lsGhMap[maNkRef] = {
                Ngay_KT_Moi: ls.Ngay_KT_Moi,
                Ngay_Gio_Ghi_Nhan: ls.Ngay_Gio_Ghi_Nhan
            };
        }
    });

    // Lặp qua TẤT CẢ các phiếu đang sửa chữa (từ NK_SC)
    const activeRepairsFromSheet = allNkScCurrentData.filter(nk => typeof isRepairRecordOpen_ === 'function' ? isRepairRecordOpen_(nk) : String(nk.Trang_Thai).trim() === 'Đang Sửa Chữa');

    const formatDateTime = (val) => {
        if (!val) return val;
        const d = parseDateSafe(val);
        if (isNaN(d.getTime())) return val;
        return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    };
    activeRepairsFromSheet.forEach(nk => {
        const loaiSC = String(nk.Loai_SC).trim();
        const bdTime = parseDateSafe(nk.Ngay_Gio_BD).getTime();
        const elapsedTimeMs = now - bdTime;
        const elapsedHours = (elapsedTimeMs / 36e5);
        const elapsedHoursFormatted = formatHours(elapsedHours); // ĐỊNH DẠNG THỜI GIAN
        
        let isAlert = false;
        let alertColor = ''; // Màu sắc cho Mã PT
        
        if (loaiSC === 'Đột xuất (Đang hoạt động)' || loaiSC === 'Chủ động (Không hoạt động)') {
            // Logic CẢNH BÁO ĐX/CĐ MỚI: Cảnh báo khi vượt 75% ngưỡng, và tiếp tục cảnh báo.
            if (elapsedTimeMs >= WARNING_THRESHOLD_MS) { 
                isAlert = true;
                if (elapsedTimeMs >= CONVERSION_THRESHOLD_MS) {
                    alertColor = 'red'; // > 100% Ngưỡng
                } else {
                    alertColor = 'green'; // 75% <= Thời gian < 100% Ngưỡng
                }
                
                if (loaiSC === 'Đột xuất (Đang hoạt động)') countDX++;
                else countCD++;
            }
        } else if (PLANNED_REPAIR_TYPES.includes(loaiSC)) {
            // Logic CẢNH BÁO KH: Ngày KH KT hiện tại < Ngày hiện tại
            let plannedEndDate = nk.Ngay_KH_KT_SC_BD ? parseDateSafe(nk.Ngay_KH_KT_SC_BD) : null;
            if (lsGhMap[String(nk.Ma_NK).trim()]) {
                plannedEndDate = parseDateSafe(lsGhMap[String(nk.Ma_NK).trim()].Ngay_KT_Moi);
            }
            
            if (plannedEndDate && !isNaN(plannedEndDate.getTime())) {
                plannedEndDate.setHours(23, 59, 59, 999); 
                if (plannedEndDate.getTime() < now) {
                    isAlert = true;
                    alertColor = 'purple'; // Quá hạn KH
                    countKH++;
                }
            }
        }
        
        if (isAlert) {
            allAlerts.push({
                maNk: String(nk.Ma_NK).trim(),
                maPt: String(nk.Ma_PT_Ref).trim(),
                loaiSc: loaiSC,
                ngayGioBD: formatDateTime(nk.Ngay_Gio_BD),
                moTaHh: String(nk.Mo_Ta_HH).trim(),
                elapsedHours: elapsedHoursFormatted, // DỮ LIỆU ĐÃ ĐỊNH DẠNG
                alertColor: alertColor // THÊM TRƯỜNG MÀU
            });
        }
    });

    const preConversionAlerts = {
        alerts: allAlerts,
        counts: { countDX, countCD, countKH },
        threshold: THRESHOLD_HOURS,
        warningThreshold: WARNING_THRESHOLD_HOURS
    };
    // ====================================================================
    // KẾT THÚC TÍNH TOÁN CẢNH BÁO
    // ====================================================================
    // TỐI ƯU: Loại bỏ việc nạp sẵn chi tiết hư hỏng (Chuyển sang Lazy Loading)
    // Dữ liệu này sẽ được lấy qua hàm getBreakdownDetails khi người dùng click vào xem.

    const result = {
        statusSummary: statusReport.summary,
        activeDetails: statusReport.activeReserve,
        // Dữ liệu chi tiết cho Modal "Đang Sửa chữa"
        repairingDetails: statusReport.repairing.map(r => ({
            maPt: r.maPt,
            tenPt: r.tenPt,
            nhomPt: r.nhomPt,
            maNk: r.activeRepairMaNk, 
            loaiSC: r.loaiSC, 
            maHh: r.maHh,
            moTaHh: r.moTaHh,
             tgBdSc: formatDateTime(r.tgBdSc),
            elapsedHoursFormatted: r.elapsedHoursFormatted
        })),
        maintenanceDetails: statusReport.maintenance.map(r => ({
            maPt: r.maPt,
            tenPt: r.tenPt,
            nhomPt: r.nhomPt,
            maNkBd: r.maNkBd,
            capBd: r.capBd,
            phanHe: r.phanHe,
            maPhienBd: r.maPhienBd,
            tgBd: r.tgBd,
            elapsedHoursFormatted: r.elapsedHoursFormatted
        })),
        maintenanceWarnings: maintenanceWarnings,
        maintenanceOverview: maintenanceOverview,
        statusMismatchDetails: statusReport.mismatch,
        // Dữ liệu cho Modal "PT có nhiều phiếu HH nhất"
        statsSummary: {
            mostFrequentBreakdownEquipment: stats.mostFrequentBreakdownEquipment,
            mostFrequentBreakdownMaPt: stats.mostFrequentBreakdownMaPt, 
            longestRepair: stats.longestRepair,
            breakdownChartData: stats.breakdownChartData,
            totalBreakdownTickets: stats.totalBreakdownTickets
        },
        userRole: userRole,
        preConversionAlerts: preConversionAlerts,
        supplementalPending: coreOnly,
        startDate: startDateString, // THÊM: Gửi lại ngày để Lazy Load sau này
        endDate: endDateString
    };
    
    // Use the same transport format whether the result comes from Sheets or cache.
    const serializedResult = JSON.stringify(result);
    const clientResult = parseDashboardPayload_(serializedResult);
    let cacheWriteState;
    try {
        cache.put(dashboardCacheKey, serializedResult, DASHBOARD_CACHE_TTL_SECONDS);
        cacheWriteState = 'PUT';
    } catch (e) {
        cacheWriteState = 'ERROR';
        Logger.log(`WARNING: Ghi cache Dashboard thất bại (${dashboardScopeKey}, ${userMaNV}): ${e.message}`);
        safeLog(`Code.gs: Không thể lưu Dashboard vào cache: ${e.message}`);
    }

    logDashboardPerformance_(requestedScope, requestedScope, 'MISS', requestStartedAtMs, cacheWriteState);
    return attachDashboardPerformanceDiagnostics_(clientResult, requestedScope, requestedScope, 'MISS', requestStartedAtMs, cacheWriteState);
}

/**
 * Hàm Lazy Loading lấy chi tiết hư hỏng cho một phương tiện.
 * Giúp giảm tải dữ liệu ban đầu cho Dashboard.
 */
function getBreakdownDetails(maPt, startDate, endDate) {
    requireManagerSession_();
    
    // Tận dụng getCombinedDataByRange đã có cache
    const allNkScData = getCombinedDataByRange_(SHEET_NAMES.NK_SC, startDate, endDate, 'Ngay_Gio_BD');
    const allLsGhData = getCombinedDataByRange_(SHEET_NAMES.LS_GH, startDate, endDate, 'Ngay_Ghi_Nhan');
    
    const reportData = getBreakdownReportData(startDate, endDate, 'INDIVIDUAL', maPt, false, { nkScData: allNkScData, lsGhData: allLsGhData });
    
    // THÊM: Lọc chỉ lấy Hư hỏng (Đột xuất/Chủ động) để khớp với Dashboard
    const breakdownOnly = reportData.details.filter(row => 
        row.loaiSC === "Đột xuất (Đang hoạt động)" || row.loaiSC === "Chủ động (Không hoạt động)"
    );
    
    return breakdownOnly;
}

/**
 * Hàm tính toán trạng thái thiết bị (Tách ra từ getEquipmentStatusReportData)
 * @param {Array<object>} phuongTienList Danh sách PT đã được lọc.
 * @param {Array<object>} allNkScData Dữ liệu NK_SC.
 * @param {Array<object>} dmNvData Dữ liệu DM_NV.
 * @returns {object} Dữ liệu báo cáo trạng thái.
 */
function calculateEquipmentStatus_(phuongTienList, allNkScData, dmNvData, precomputedOpenRepairMap, precomputedOpenMaintenanceMap) {
    const reportData = {
        summary: {
            total: 0,
            active: 0,
            reserve: 0,
            repairing: 0,
            maintenance: 0,
            mismatch: 0,
            damaged: 0
        },
        activeReserve: [],
        repairing: [],
        maintenance: [],
        mismatch: [],
        damaged: []
    };
    
    const nvMap = {};
    dmNvData.forEach(nv => {
        nvMap[String(nv.Ma_NV).trim()] = String(nv.Ten_NV).trim();
    });
    
    const ptNameMap = {};
    phuongTienList.forEach(pt => {
        ptNameMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim();
    });
    const openRepairMap = precomputedOpenRepairMap || (typeof buildOpenRepairMapByMaPt_ === 'function'
        ? buildOpenRepairMapByMaPt_(allNkScData)
        : {});
    const openMaintenanceMap = precomputedOpenMaintenanceMap || (typeof buildOpenMaintenanceMapByMaPt_ === 'function'
        ? buildOpenMaintenanceMapByMaPt_()
        : {});
    // Hàm tiện ích định dạng giờ (Đã có trong Code.gs)
    const formatHours = (hours) => {
        const days = Math.floor(hours / 24);
        const remainingHours = (hours % 24).toFixed(2);
        return days > 0 ? `${days} ngày ${remainingHours} giờ` : `${remainingHours} giờ`;
    };
    const now = new Date().getTime();

    phuongTienList.forEach(pt => {
        const maPt = String(pt.Ma_PT).trim();
        const trangThai = String(pt.Trang_thai).trim();
        const tenPt = ptNameMap[maPt] || maPt;

        const activeRepair = openRepairMap[maPt] || null;
        const activeMaintenance = openMaintenanceMap[maPt] || null;
        // Thứ tự ưu tiên loại trừ trùng: sửa chữa > bảo dưỡng > hoạt động.
        if (activeRepair) {
            reportData.summary.total++;
            reportData.summary.repairing++;
            let elapsedHoursFormatted = '';
            if (activeRepair.Ngay_Gio_BD) {
                const bdTime = parseDateSafe(activeRepair.Ngay_Gio_BD).getTime();
                elapsedHoursFormatted = formatHours((now - bdTime) / 36e5);
            }
            const formatDate = (val) => {
                if (!val) return '';
                const d = parseDateSafe(val);
                return isNaN(d.getTime()) ? String(val) : Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
            };
            reportData.repairing.push({
                maPt,
                tenPt,
                nhomPt: String(pt.Nhom_PT).trim(),
                activeRepairMaNk: String(activeRepair.Ma_NK || '').trim(),
                loaiSC: String(activeRepair.Loai_SC || '').trim(),
                maHh: String(activeRepair.Ma_HH_Ref || '').trim(),
                moTaHh: String(activeRepair.Mo_Ta_HH || '').trim(),
                tgBdSc: formatDate(activeRepair.Ngay_Gio_BD),
                trangThai,
                nguoiBc: nvMap[String(activeRepair.Nguoi_BC_Ref || '').trim()] || String(activeRepair.Nguoi_BC_Ref || '').trim(),
                elapsedHoursFormatted
            });
        } else if (activeMaintenance) {
            reportData.summary.total++;
            reportData.summary.maintenance++;
            const record = activeMaintenance.record || {};
            const session = activeMaintenance.session || {};
            const start = parseDateSafe(session.Ngay_Gio_BD);
            reportData.maintenance.push({
                maPt,
                tenPt,
                nhomPt: String(pt.Nhom_PT).trim(),
                maNkBd: String(record.Ma_NK_BD || '').trim(),
                capBd: String(record.Cap_BD || '').trim(),
                phanHe: String(record.Phan_He || '').trim(),
                maPhienBd: String(session.Ma_Phien_BD || '').trim(),
                tgBd: start && !isNaN(start.getTime()) ? Utilities.formatDate(start, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss") : '',
                elapsedHoursFormatted: start && !isNaN(start.getTime()) ? formatHours((now - start.getTime()) / 36e5) : '',
                trangThai: 'Đang bảo dưỡng'
            });
        } else if (trangThai === 'Hoạt động') {
            reportData.summary.total++;
            reportData.summary.active++;
            reportData.activeReserve.push({ maPt, tenPt, nhomPt: String(pt.Nhom_PT).trim(), trangThai });
        } else if (trangThai === 'Đang sửa chữa') {
            reportData.summary.total++;
            reportData.summary.mismatch++;
            reportData.mismatch.push({ maPt, tenPt, nhomPt: String(pt.Nhom_PT).trim(), trangThai, reason: 'PT ở trạng thái Đang sửa chữa nhưng không có NK-SC hoặc phiên bảo dưỡng đang mở.' });
        }
    });
    
    // Cả hai danh sách đều sắp theo Nhóm PT, sau đó theo Mã PT.
    const compareByGroupAndCode = (a, b) =>
        String(a.nhomPt || '').localeCompare(String(b.nhomPt || ''), 'vi') ||
        String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi', { numeric: true });
    reportData.activeReserve.sort(compareByGroupAndCode);
    reportData.repairing.sort(compareByGroupAndCode);
    reportData.maintenance.sort(compareByGroupAndCode);
    reportData.mismatch.sort(compareByGroupAndCode);
    return reportData;
}

/**
 * Hàm tính toán thống kê (Tách ra từ generateStatistics)
 * @param {string} startDateString Ngày bắt đầu.
 * @param {string} endDateString Ngày kết thúc.
 * @param {Array<object>} allNkScData Dữ liệu NK_SC.
 * @param {Array<object>} filteredPhuongTien Danh sách PT đã được lọc.
 * @returns {object} Dữ liệu thống kê.
 */
function calculateStatistics_(startDateString, endDateString, repairRowsOrLoad, filteredPhuongTien, forceRefresh = false) {
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999); 

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return { message: 'Khoảng thời gian không hợp lệ.', mostFrequentBreakdownMaPt: null };
    }

    const filteredMaPts = new Set(filteredPhuongTien.map(pt => String(pt.Ma_PT).trim()));

    const cache = CacheService.getScriptCache();
    const versionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_([...dashboardRepairRangeDependencies_(startDateString, endDateString), 'CONFIG_ARCHIVE'])
        : '0';
    const maPtsSorted = Array.from(filteredMaPts).sort().join('|');
    const spreadsheet = typeof SPREADSHEET_ID === 'undefined' ? '' : SPREADSHEET_ID;
    const statsAggCacheKey = 'stats_agg_v3_tickets_' + dashboardCacheDigest_(JSON.stringify([spreadsheet, versionToken, startDateString, endDateString, maPtsSorted]));

    let statsAgg = forceRefresh ? null : readDashboardCache_(cache, statsAggCacheKey, JSON.parse);

    if (!statsAgg || !Array.isArray(statsAgg.topBreakdown)) {
        const allNkScData = typeof repairRowsOrLoad === 'function' ? repairRowsOrLoad() : repairRowsOrLoad;
        const nkScData = allNkScData.filter(nk => {
            if (!nk.Ngay_Gio_BD) return false;
            const bdDate = parseDateSafe(nk.Ngay_Gio_BD);
            const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
            return filteredMaPts.has(maPt) && !isNaN(bdDate.getTime()) && bdDate.getTime() >= startDate.getTime() && bdDate.getTime() <= endDate.getTime();
        });

        if (nkScData.length === 0) {
            return { message: 'Không tìm thấy dữ liệu sửa chữa để thống kê.', mostFrequentBreakdownMaPt: null, totalBreakdownTickets: 0, breakdownChartData: [['Phương tiện', 'Số phiếu HH']] };
        }

        const breakdownCounts = {};
        const repairDurations = [];
        for (const nk of nkScData) {
            const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
            const maNk = nk.Ma_NK ? String(nk.Ma_NK).trim() : '';
            const ngayGioBD = parseDateSafe(nk.Ngay_Gio_BD);
            let ngayGioHT = nk.Ngay_Gio_HT && nk.Ngay_Gio_HT !== 'Đang sửa chữa' ? parseDateSafe(nk.Ngay_Gio_HT) : null;
            let isOngoing = false;

            const isBreakdown = (nk.Loai_SC === "Đột xuất (Đang hoạt động)" || nk.Loai_SC === "Chủ động (Không hoạt động)");
            if (maPt && isBreakdown) {
                breakdownCounts[maPt] = (breakdownCounts[maPt] || 0) + 1;
            }
            if (!ngayGioHT || isNaN(ngayGioHT.getTime())) {
                if (String(nk.Trang_Thai).trim() === 'Đang Sửa Chữa') {
                    ngayGioHT = new Date();
                    isOngoing = true;
                }
            }
            if (ngayGioHT && !isNaN(ngayGioHT.getTime())) {
                const durationMs = ngayGioHT.getTime() - ngayGioBD.getTime();
                const durationHours = durationMs / (1000 * 60 * 60);
                repairDurations.push({ maPt: maPt, maNk: maNk, duration: durationHours, isOngoing: isOngoing });
            }
        }

        let mostFrequentMaPt = null;
        let maxCount = 0;
        for (const pt in breakdownCounts) {
            if (breakdownCounts[pt] > maxCount) {
                maxCount = breakdownCounts[pt];
                mostFrequentMaPt = pt;
            }
        }
        repairDurations.sort((a, b) => b.duration - a.duration);
        const longestRepair = repairDurations.length > 0 ? repairDurations[0] : { maPt: '', maNk: '', duration: 0 };
        const sortedBreakdownCounts = Object.entries(breakdownCounts).sort(([,a],[,b]) => b - a).slice(0, 5);
        statsAgg = {
            mostFrequentMaPt: mostFrequentMaPt,
            maxCount: maxCount,
            totalBreakdownTickets: Object.values(breakdownCounts).reduce((sum, count) => sum + count, 0),
            longestRepair: longestRepair,
            topBreakdown: sortedBreakdownCounts
        };
        try { cache.put(statsAggCacheKey, JSON.stringify(statsAgg), 180); } catch (e2) {}
    }

    if (!statsAgg || !statsAgg.topBreakdown) {
        return { message: 'Không tìm thấy dữ liệu sửa chữa để thống kê.', mostFrequentBreakdownMaPt: null, totalBreakdownTickets: 0, breakdownChartData: [['Phương tiện', 'Số phiếu HH']] };
    }
    const mostFrequentMaPt = statsAgg.mostFrequentMaPt || null;
    const maxCount = statsAgg.maxCount || 0;
    let longestRepair = statsAgg.longestRepair || { maPt: '', maNk: '', duration: 0 };
    let longestRepairDisplay = 'Chưa có dữ liệu';
    if (longestRepair.maPt) {
        const durationHours = longestRepair.duration;
        const days = Math.floor(durationHours / 24);
        const hours = Math.round(durationHours % 24);
        
        let timeDisplay = '';
        if (days > 0) {
            timeDisplay = `${days} ngày ${hours} giờ`;
        } else {
            timeDisplay = `${durationHours.toFixed(2)} giờ`;
        }
        // Định dạng mới: Ma_PT: Ma_NK (X ngày Y giờ)
        longestRepairDisplay = `${longestRepair.maPt}: ${longestRepair.maNk} (${timeDisplay})`;
    }
    const breakdownChartData = [['Phương tiện', 'Số phiếu HH']];
    (statsAgg.topBreakdown || []).forEach(([pt, count]) => {
        // ĐỊNH DẠNG TÊN HIỂN THỊ TRÊN BIỂU ĐỒ LÀ "Tên PT (Mã PT)"
        breakdownChartData.push([pt, count]);
    });

    return {
        mostFrequentBreakdownEquipment: mostFrequentMaPt ? `${mostFrequentMaPt}: ${maxCount} phiếu` : 'Chưa có dữ liệu',
        mostFrequentBreakdownMaPt: mostFrequentMaPt, 
        longestRepair: longestRepairDisplay, // SỬ DỤNG CHUỖI MỚI
        totalBreakdownTickets: Number(statsAgg.totalBreakdownTickets || 0),
        breakdownChartData: breakdownChartData,
    };
}
