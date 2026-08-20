// ====================================================================
// HÀM HỖ TRỢ ĐỌC DỮ LIỆU TỔNG HỢP CHO DASHBOARD
// ====================================================================

/**
 * Lấy các lượt tàu đang nằm trong khoảng cập/rời cầu tại thời điểm hiện tại.
 * Chỉ đọc KH_Tau; ưu tiên giờ thực tế và fallback giờ dự kiến theo quy tắc KT_PT.
 */
function getActiveVesselsForDashboard_(nowValue) {
    const now = nowValue instanceof Date ? new Date(nowValue.getTime()) : new Date();
    const rangeStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const rangeEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const rows = typeof KTPT_reportReadRows_ === 'function'
        ? KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, rangeStart, rangeEnd, 'Ma_CC')
        : getCachedSheetData(SHEET_NAMES.KH_TAU);
    const nowMs = now.getTime();
    const timeZone = Session.getScriptTimeZone();
    const formatDateTime = value => {
        const date = parseDateSafe(value);
        return isNaN(date.getTime()) ? '' : Utilities.formatDate(date, timeZone, "yyyy-MM-dd'T'HH:mm:ss");
    };

    return (rows || []).filter(row => {
        const tgCc = typeof KTPT_getTauTgCc_ === 'function' ? KTPT_getTauTgCc_(row) : (row.TG_CC || row.TG_CC_Du_Kien);
        const tgRc = typeof KTPT_getTauTgRc_ === 'function' ? KTPT_getTauTgRc_(row) : (row.TG_RC || row.TG_RC_Du_Kien);
        const startMs = parseDateSafe(tgCc).getTime();
        const endMs = parseDateSafe(tgRc).getTime();
        return !isNaN(startMs) && !isNaN(endMs) && startMs <= nowMs && nowMs < endMs;
    }).map(row => {
        const tgCc = row.TG_CC || row.TG_CC_Du_Kien || '';
        const tgRcDuKien = row.TG_RC_Du_Kien || row.TG_RC || '';
        return {
            maCc: String(row.Ma_CC || '').replace(/^'/, '').trim(),
            tenTau: String(row.Ten_Tau || '').trim(),
            cauCang: String(row.Cau_Cang || '').trim(),
            tgCc: formatDateTime(tgCc),
            tgRcDuKien: formatDateTime(tgRcDuKien),
            slXd: row.SL_XD === null || row.SL_XD === undefined ? '' : row.SL_XD,
            donViSl: String(row.Don_Vi_SL || '').trim()
        };
    }).sort((a, b) => {
        return String(a.cauCang).localeCompare(String(b.cauCang), 'vi') ||
            parseDateSafe(a.tgCc).getTime() - parseDateSafe(b.tgCc).getTime() ||
            String(a.tenTau).localeCompare(String(b.tenTau), 'vi');
    });
}

/**
 * Lấy dữ liệu trạng thái thiết bị và thống kê cho Dashboard.
 * @param {string} startDateString Ngày bắt đầu thống kê (YYYY-MM-DD).
 * @param {string} endDateString Ngày kết thúc thống kê (YYYY-MM-DD).
 * @param {string} userMaNV Mã NV của người dùng hiện tại.
 * @param {string} userRole Vai trò của người dùng hiện tại.
 * @returns {object} Dữ liệu Dashboard tổng hợp.
 */
function getDashboardData(startDateString, endDateString) {
    const userSession = getCurrentUserSession();
    const userMaNV = userSession.maNv;
    const userRole = userSession.role;
    
    if (!userSession.isLoggedIn) {
        throw new Error("Bạn cần đăng nhập để truy cập Dashboard.");
    }
    
    // THÊM: Kiểm tra Service Cache cho Dashboard (Lưu ngắn hạn để tăng tốc đăng nhập)
    const cache = CacheService.getScriptCache();
    // THÊM: Sử dụng Phiên bản Cache (v2) để tránh dữ liệu cũ bị lệch mốc thời gian
    const APP_CACHE_VERSION = "v4_20260818_active_vessels";
    const dashboardVersionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_([SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.PHAN_CONG_PT, SHEET_NAMES.KH_TAU])
        : '0';
    const dashboardCacheKey = `dashboard_${APP_CACHE_VERSION}_${dashboardVersionToken}_${userRole}_${userMaNV}_${startDateString}_${endDateString}`;
    const cachedDashboard = cache.get(dashboardCacheKey);
    if (cachedDashboard) {
        safeLog(`Code.gs: Trả về Dashboard từ Cache Service cho ${userMaNV}.`);
        return JSON.parse(cachedDashboard, (key, value) => {
            // Khôi phục Date objects (nếu có)
            if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                return new Date(value);
            }
            return value;
        });
    }
    
    Logger.log("Code.gs: Recalculating Dashboard Data...");
    
    const nowLog = new Date();
    safeLog(`Code.gs: getDashboardData [${nowLog.toISOString()}] - Input: ${startDateString} to ${endDateString}`);
    // 1. Đọc tất cả dữ liệu cần thiết CHỈ MỘT LẦN (Sử dụng EXEC_DATA_CACHE của getCombinedDataByRange)
    const allNkScData = getCombinedDataByRange(SHEET_NAMES.NK_SC, startDateString, endDateString, 'Ngay_Gio_BD');
    const allNkScCurrentData = getCachedSheetData(SHEET_NAMES.NK_SC);
    const allLsGhCurrentData = getCachedSheetData(SHEET_NAMES.LS_GH);
    const allPhuongTien = getCachedSheetData(SHEET_NAMES.DM_PT); 
    const dmNvData = getCachedSheetData(SHEET_NAMES.DM_NV); 
    const pcPtData = getCachedSheetData(SHEET_NAMES.PHAN_CONG_PT); // ĐÃ SỬ DỤNG CACHE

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
    const statusReport = calculateEquipmentStatus(filteredPhuongTien, allNkScCurrentData, dmNvData, dashboardOpenRepairMap);

    // 3. Tính toán Thống kê (30 ngày gần nhất)
    const stats = calculateStatistics(startDateString, endDateString, allNkScData, filteredPhuongTien);
    const activeVessels = getActiveVesselsForDashboard_(new Date());
    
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
        // Dữ liệu chi tiết cho Modal "Đang Sửa chữa"
        repairingDetails: statusReport.repairing.map(r => ({
            maPt: r.maPt,
            tenPt: r.tenPt,
            maNk: r.activeRepairMaNk, 
            loaiSC: r.loaiSC, 
            moTaHh: r.moTaHh,
             tgBdSc: formatDateTime(r.tgBdSc),
            elapsedHoursFormatted: r.elapsedHoursFormatted
        })),
        // Dữ liệu cho Modal "Hư hỏng nhiều nhất"
        statsSummary: {
            mostFrequentBreakdownEquipment: stats.mostFrequentBreakdownEquipment,
            mostFrequentBreakdownMaPt: stats.mostFrequentBreakdownMaPt, 
            longestRepair: stats.longestRepair,
            breakdownChartData: stats.breakdownChartData
        },
        activeVessels: activeVessels,
        userRole: userRole,
        preConversionAlerts: preConversionAlerts,
        startDate: startDateString, // THÊM: Gửi lại ngày để Lazy Load sau này
        endDate: endDateString
    };
    
    // THÊM: Lưu kết quả vào Cache Service trước khi trả về
    try {
        const cache = CacheService.getScriptCache(); // Đảm bảo có cache object
        const dashboardCacheKey = `dashboard_${APP_CACHE_VERSION}_${dashboardVersionToken}_${userRole}_${userMaNV}_${startDateString}_${endDateString}`;
        cache.put(dashboardCacheKey, JSON.stringify(result), 90); // 90 giây để cân bằng tốc độ và độ tươi dữ liệu
        safeLog(`Code.gs: Đã lưu Dashboard vào Cache Service cho ${userMaNV}.`);
    } catch (e) {
        safeLog(`Code.gs: Không thể lưu Dashboard vào cache: ${e.message}`);
    }

    return result;
}

/**
 * Hàm Lazy Loading lấy chi tiết hư hỏng cho một phương tiện.
 * Giúp giảm tải dữ liệu ban đầu cho Dashboard.
 */
function getBreakdownDetails(maPt, startDate, endDate) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn) throw new Error("Phiên làm việc hết hạn.");
    
    // Tận dụng getCombinedDataByRange đã có cache
    const allNkScData = getCombinedDataByRange(SHEET_NAMES.NK_SC, startDate, endDate, 'Ngay_Gio_BD');
    const allLsGhData = getCombinedDataByRange(SHEET_NAMES.LS_GH, startDate, endDate, 'Ngay_Ghi_Nhan');
    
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
function calculateEquipmentStatus(phuongTienList, allNkScData, dmNvData, precomputedOpenRepairMap) {
    const reportData = {
        summary: {
            total: phuongTienList.length,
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

        // Cập nhật Summary
        if (trangThai === 'Hoạt động') reportData.summary.active++;
        else if (trangThai === 'Dự phòng') reportData.summary.reserve++;
        else if (trangThai === 'Đang sửa chữa') reportData.summary.repairing++;
        else if (trangThai === 'Hư hỏng') reportData.summary.damaged++;

        if (trangThai === 'Hoạt động' || trangThai === 'Dự phòng') {
            reportData.activeReserve.push({ maPt, tenPt, nhomPt: String(pt.Nhom_PT).trim(), trangThai });
        } else if (trangThai === 'Đang sửa chữa') {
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
                activeRepairMaNk: activeRepair ? String(activeRepair.Ma_NK).trim() : 'N/A', 
                loaiSC: activeRepair ? String(activeRepair.Loai_SC).trim() : 'Lỗi dữ liệu',
                maHh: activeRepair ? String(activeRepair.Ma_HH_Ref || '').trim() : '',
                moTaHh: activeRepair ? String(activeRepair.Mo_Ta_HH).trim() : 'Không tìm thấy nhật ký',
                tgBdSc: activeRepair ? formatDate(activeRepair.Ngay_Gio_BD) : '',
                trangThai,
                nguoiBc: activeRepair ? (nvMap[String(activeRepair.Nguoi_BC_Ref).trim()] || String(activeRepair.Nguoi_BC_Ref).trim()) : '',
                elapsedHoursFormatted: elapsedHoursFormatted
            });
        } else if (trangThai === 'Hư hỏng') {
            reportData.damaged.push({ maPt, tenPt, nhomPt: String(pt.Nhom_PT).trim(), trangThai });
        }
    });
    
    // Sắp xếp: nhóm Đang sửa chữa theo TG BĐ SC tăng dần; các nhóm khác theo Mã PT
    reportData.activeReserve.sort((a, b) => String(a.maPt).localeCompare(String(b.maPt)));
    reportData.repairing.sort((a, b) => {
        const tA = a.tgBdSc ? parseDateSafe(a.tgBdSc).getTime() : 0;
        const tB = b.tgBdSc ? parseDateSafe(b.tgBdSc).getTime() : 0;
        return tA - tB; // tăng dần: cũ nhất lên đầu
    });
    reportData.damaged.sort((a, b) => String(a.maPt).localeCompare(String(b.maPt)));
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
function calculateStatistics(startDateString, endDateString, allNkScData, filteredPhuongTien) {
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
    const statsAggCacheKey = `stats_agg_v1_${versionToken}_${startDateString}_${endDateString}_${maPtsHash}`;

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
            return { message: 'Không tìm thấy dữ liệu sửa chữa để thống kê.', mostFrequentBreakdownMaPt: null, breakdownChartData: [['Phương tiện', 'Số lần']] };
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
            longestRepair: longestRepair,
            topBreakdown: sortedBreakdownCounts
        };
        try { cache.put(statsAggCacheKey, JSON.stringify(statsAgg), 180); } catch (e2) {}
    }

    if (!statsAgg || !statsAgg.topBreakdown) {
        return { message: 'Không tìm thấy dữ liệu sửa chữa để thống kê.', mostFrequentBreakdownMaPt: null, breakdownChartData: [['Phương tiện', 'Số lần']] };
    }
    const mostFrequentMaPt = statsAgg.mostFrequentMaPt || null;
    const maxCount = statsAgg.maxCount || 0;
    const mostFrequentDisplayName = mostFrequentMaPt ? `${mostFrequentMaPt} (${maxCount} lần)` : 'N/A';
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
    const breakdownChartData = [['Phương tiện', 'Số lần hư hỏng']];
    (statsAgg.topBreakdown || []).forEach(([pt, count]) => {
        // ĐỊNH DẠNG TÊN HIỂN THỊ TRÊN BIỂU ĐỒ LÀ "Tên PT (Mã PT)"
        breakdownChartData.push([pt, count]);
    });

    return {
        mostFrequentBreakdownEquipment: mostFrequentMaPt ? `${mostFrequentMaPt}: ${maxCount} lần` : 'Chưa có dữ liệu',
        mostFrequentBreakdownMaPt: mostFrequentMaPt, 
        longestRepair: longestRepairDisplay, // SỬ DỤNG CHUỖI MỚI
        breakdownChartData: breakdownChartData,
    };
}
