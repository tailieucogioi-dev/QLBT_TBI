// ====================================================================
// HÀM HỖ TRỢ ĐỌC DỮ LIỆU TỔNG HỢP CHO DASHBOARD
// ====================================================================

const DASHBOARD_CACHE_TTL_SECONDS = 180;

function parseDashboardCache_(cachedValue) {
    return JSON.parse(cachedValue, (key, value) => {
        if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
            return new Date(value);
        }
        return value;
    });
}

function logDashboardPerformance_(requestedScope, returnedScope, cacheState, startedAtMs, cacheWriteState) {
    const writeInfo = cacheWriteState ? ` cacheWrite=${cacheWriteState}` : '';
    Logger.log(
        `DASHBOARD_PERF requested=${requestedScope} returned=${returnedScope} ` +
        `cache=${cacheState} durationMs=${Date.now() - startedAtMs}${writeInfo}`
    );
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
    const requestStartedAtMs = Date.now();
    const userMaNV = userSession.maNv;
    const userRole = userSession.role;
    const refreshRequested = forceRefresh === true;
    const requestedScope = String(loadScope || '').toUpperCase() === 'CORE' ? 'CORE' : 'FULL';
    const coreOnly = requestedScope === 'CORE';

    // Chỉnh sửa trực tiếp trên Google Sheet không đi qua các hàm ghi của app,
    // nên không tự xóa cache/tăng phiên bản dữ liệu. Nút Làm mới phải
    // vô hiệu hóa toàn bộ nguồn thực sự được Dashboard sử dụng.
    if (refreshRequested && typeof invalidateSheetCaches_ === 'function') {
        [
            SHEET_NAMES.NK_SC,
            SHEET_NAMES.LS_GH,
            SHEET_NAMES.DM_HU_HONG,
            SHEET_NAMES.DM_PT,
            SHEET_NAMES.DM_NV,
            SHEET_NAMES.PHAN_CONG_PT
        ].forEach(invalidateSheetCaches_);
    }
    
    // THÊM: Kiểm tra Service Cache cho Dashboard (Lưu ngắn hạn để tăng tốc đăng nhập)
    const cache = CacheService.getScriptCache();
    // THÊM: Sử dụng Phiên bản Cache (v2) để tránh dữ liệu cũ bị lệch mốc thời gian
    const APP_CACHE_VERSION = "v8_20260830_ktpt_cutover";

    // Khi màn hình yêu cầu CORE, ưu tiên trả cache FULL nếu đã có. Nhờ đó
    // lần mở Dashboard chỉ cần một lượt gọi máy chủ mà vẫn nhận đủ dữ liệu.
    if (coreOnly) {
        const fullDependencies = [
            SHEET_NAMES.NK_SC,
            SHEET_NAMES.LS_GH,
            SHEET_NAMES.DM_PT,
            SHEET_NAMES.PHAN_CONG_PT
        ];
        const fullVersionToken = typeof getSheetVersionToken_ === 'function'
            ? getSheetVersionToken_(fullDependencies)
            : '0';
        const fullCacheKey = `dashboard_${APP_CACHE_VERSION}_full_${fullVersionToken}_${userRole}_${userMaNV}_${startDateString}_${endDateString}`;
        const cachedFullDashboard = cache.get(fullCacheKey);
        if (cachedFullDashboard) {
            try {
                const fullResult = parseDashboardCache_(cachedFullDashboard);
                safeLog(`Code.gs: Trả về Dashboard FULL từ Cache Service cho ${userMaNV}.`);
                logDashboardPerformance_(requestedScope, 'FULL', 'HIT', requestStartedAtMs);
                return fullResult;
            } catch (cacheError) {
                cache.remove(fullCacheKey);
                Logger.log(`WARNING: Cache Dashboard FULL không hợp lệ, đã xóa (${userMaNV}): ${cacheError.message}`);
            }
        }
    }

    const dashboardDependencies = [SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_PT, SHEET_NAMES.PHAN_CONG_PT];
    const dashboardVersionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_(dashboardDependencies)
        : '0';
    const dashboardScopeKey = coreOnly ? 'core' : 'full';
    const dashboardCacheKey = `dashboard_${APP_CACHE_VERSION}_${dashboardScopeKey}_${dashboardVersionToken}_${userRole}_${userMaNV}_${startDateString}_${endDateString}`;
    const cachedDashboard = cache.get(dashboardCacheKey);
    if (cachedDashboard) {
        try {
            const cachedResult = parseDashboardCache_(cachedDashboard);
            safeLog(`Code.gs: Trả về Dashboard từ Cache Service cho ${userMaNV}.`);
            logDashboardPerformance_(requestedScope, requestedScope, 'HIT', requestStartedAtMs);
            return cachedResult;
        } catch (cacheError) {
            cache.remove(dashboardCacheKey);
            Logger.log(`WARNING: Cache Dashboard ${requestedScope} không hợp lệ, đã xóa (${userMaNV}): ${cacheError.message}`);
        }
    }
    
    Logger.log("Code.gs: Recalculating Dashboard Data...");
    
    const nowLog = new Date();
    safeLog(`Code.gs: getDashboardData [${nowLog.toISOString()}] - Input: ${startDateString} to ${endDateString}`);
    // 1. Đọc tất cả dữ liệu cần thiết CHỈ MỘT LẦN (Sử dụng EXEC_DATA_CACHE của getCombinedDataByRange)
    const allNkScData = coreOnly
        ? null
        : getCombinedDataByRange_(SHEET_NAMES.NK_SC, startDateString, endDateString, 'Ngay_Gio_BD');
    const allNkScCurrentData = getCachedSheetData_(SHEET_NAMES.NK_SC);
    const allLsGhCurrentData = getCachedSheetData_(SHEET_NAMES.LS_GH);
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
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
                assignedMaPts.add(String(pc.Ma_PT_Ref).trim());
            }
        }
        filteredPhuongTien = allPhuongTien.filter(pt => assignedMaPts.has(String(pt.Ma_PT).trim()));
    }
    // 2. Tính toán Trạng thái Thiết bị
    const dashboardOpenRepairMap = typeof buildOpenRepairMapByMaPt_ === 'function'
        ? buildOpenRepairMapByMaPt_(allNkScCurrentData)
        : {};
    const statusReport = calculateEquipmentStatus_(filteredPhuongTien, allNkScCurrentData, [], dashboardOpenRepairMap);

    // 3. Tính toán Thống kê (30 ngày gần nhất)
    const stats = coreOnly
        ? {
            mostFrequentBreakdownEquipment: '',
            mostFrequentBreakdownMaPt: null,
            longestRepair: '',
            breakdownChartData: [['Phương tiện', 'Số phiếu HH']],
            totalBreakdownTickets: 0
        }
        : calculateStatistics_(startDateString, endDateString, allNkScData, filteredPhuongTien);
    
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
    
    // THÊM: Lưu kết quả vào Cache Service trước khi trả về
    let cacheWriteState = 'FAILED';
    try {
        const cache = CacheService.getScriptCache(); // Đảm bảo có cache object
        const dashboardCacheKey = `dashboard_${APP_CACHE_VERSION}_${dashboardScopeKey}_${dashboardVersionToken}_${userRole}_${userMaNV}_${startDateString}_${endDateString}`;
        cache.put(dashboardCacheKey, JSON.stringify(result), DASHBOARD_CACHE_TTL_SECONDS);
        if (cache.get(dashboardCacheKey)) {
            cacheWriteState = 'OK';
            safeLog(`Code.gs: Đã lưu Dashboard vào Cache Service trong ${DASHBOARD_CACHE_TTL_SECONDS} giây cho ${userMaNV}.`);
        } else {
            Logger.log(`WARNING: Cache Dashboard không lưu được sau khi ghi (${dashboardScopeKey}, ${userMaNV}).`);
        }
    } catch (e) {
        cacheWriteState = 'ERROR';
        Logger.log(`WARNING: Ghi cache Dashboard thất bại (${dashboardScopeKey}, ${userMaNV}): ${e.message}`);
        safeLog(`Code.gs: Không thể lưu Dashboard vào cache: ${e.message}`);
    }

    logDashboardPerformance_(requestedScope, requestedScope, 'MISS', requestStartedAtMs, cacheWriteState);
    return result;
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
function calculateEquipmentStatus_(phuongTienList, allNkScData, dmNvData, precomputedOpenRepairMap) {
    const reportData = {
        summary: {
            total: 0,
            active: 0,
            reserve: 0,
            repairing: 0,
            damaged: 0
        },
        activeReserve: [],
        repairing: [], 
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

        // Báo cáo tình trạng hiện hành chỉ có hai trạng thái nghiệp vụ.
        if (trangThai === 'Hoạt động') {
            reportData.summary.total++;
            reportData.summary.active++;
            reportData.activeReserve.push({ maPt, tenPt, nhomPt: String(pt.Nhom_PT).trim(), trangThai });
        } else if (trangThai === 'Đang sửa chữa') {
            reportData.summary.total++;
            reportData.summary.repairing++;
            const activeRepair = openRepairMap[maPt] || null;

            let elapsedHoursFormatted = '';
            if (activeRepair && activeRepair.Ngay_Gio_BD) {
                const bdTime = parseDateSafe(activeRepair.Ngay_Gio_BD).getTime();
                const elapsedHours = (now - bdTime) / 36e5;
                elapsedHoursFormatted = formatHours(elapsedHours);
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
                activeRepairMaNk: activeRepair ? String(activeRepair.Ma_NK).trim() : 'N/A', 
                loaiSC: activeRepair ? String(activeRepair.Loai_SC).trim() : 'Lỗi dữ liệu',
                maHh: activeRepair ? String(activeRepair.Ma_HH_Ref || '').trim() : '',
                moTaHh: activeRepair ? String(activeRepair.Mo_Ta_HH).trim() : 'Không tìm thấy nhật ký',
                tgBdSc: activeRepair ? formatDate(activeRepair.Ngay_Gio_BD) : '',
                trangThai,
                nguoiBc: activeRepair ? (nvMap[String(activeRepair.Nguoi_BC_Ref).trim()] || String(activeRepair.Nguoi_BC_Ref).trim()) : '',
                elapsedHoursFormatted: elapsedHoursFormatted
            });
        }
    });
    
    // Cả hai danh sách đều sắp theo Nhóm PT, sau đó theo Mã PT.
    const compareByGroupAndCode = (a, b) =>
        String(a.nhomPt || '').localeCompare(String(b.nhomPt || ''), 'vi') ||
        String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi', { numeric: true });
    reportData.activeReserve.sort(compareByGroupAndCode);
    reportData.repairing.sort(compareByGroupAndCode);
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
function calculateStatistics_(startDateString, endDateString, allNkScData, filteredPhuongTien) {
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999); 

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return { message: 'Khoảng thời gian không hợp lệ.', mostFrequentBreakdownMaPt: null };
    }

    const ptNameMap = {};
    filteredPhuongTien.forEach(pt => ptNameMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim());
    const filteredMaPts = new Set(filteredPhuongTien.map(pt => String(pt.Ma_PT).trim()));

    const cache = CacheService.getScriptCache();
    const versionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_([SHEET_NAMES.NK_SC])
        : '0';
    const maPtsSorted = Array.from(filteredMaPts).sort().join('|');
    const maPtsHash = Utilities.base64EncodeWebSafe(maPtsSorted).substring(0, 32);
    const statsAggCacheKey = `stats_agg_v2_tickets_${versionToken}_${startDateString}_${endDateString}_${maPtsHash}`;

    let statsAgg = null;
    const cachedAggRaw = cache.get(statsAggCacheKey);
    if (cachedAggRaw) {
        try { statsAgg = JSON.parse(cachedAggRaw); } catch (e) { cache.remove(statsAggCacheKey); }
    }

    if (!statsAgg) {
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
