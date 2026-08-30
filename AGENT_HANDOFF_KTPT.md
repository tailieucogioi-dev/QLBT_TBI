# Agent Handoff - Module Khai Thac Va Bo Tri Phuong Tien

## 94. Xóa dữ liệu KT_PT khỏi file QLBT_TBI ngày 30/08/2026

- Sau khi người dùng xác nhận dữ liệu đã chuyển sang file mới, đã xóa khỏi `QLBT_TBI` đúng 7 sheet do app KT_PT sở hữu: `KH_Tau`, `Bo_Tri_PT`, `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`, `KTPT_Xac_Nhan_KTPT`.
- Trước khi xóa đã xác nhận file `KTPT_STANDALONE` có đủ 7 sheet và `QLBT_TBI_BACKUP_LATEST` còn tồn tại. Sau khi xóa, cả 7 sheet vẫn còn trong file KTPT mới và không còn trong file QLBT_TBI.
- Các sheet tham chiếu của app KT_PT vẫn giữ nguyên trong QLBT_TBI: `DM_PT`, `DM_NV`, `DM_HU_HONG`, `NK_SC` và các dữ liệu bảo trì khác.
- Smoke test deployment QLBT_TBI `@HEAD` mở được màn hình đăng nhập sau khi xóa sheet. Không `clasp push`, không deploy, không commit hoặc push GitHub trong thao tác dữ liệu này.

## 93. Dời mã nguồn KT_PT ra khỏi repository QLBT_TBI ngày 30/08/2026

- App độc lập đã dời từ `standalone/KTPT_STANDALONE` sang thư mục ngang cấp `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`.
- Đã xóa 12 file `KTPT_*.js/html` khỏi thư mục gốc QLBT_TBI; bản nghiệp vụ hoạt động chỉ còn trong app độc lập. `KTPT_DataSource.js` của app độc lập giữ bản định tuyến hai nguồn và guard chống ghi nhầm.
- Đã chuyển 16 test nghiệp vụ/runtime KTPT sang `KTPT_STANDALONE/tests`; hai test cắt tách tiếp tục nằm trong QLBT_TBI và tham chiếu thư mục ngang cấp.
- Trước khi dọn, đã đối chiếu trực tiếp Apps Script API: mã nguồn QLBT_TBI local khớp `54/54` file online, online có `0` file `KTPT_*`.
- Không `clasp push`, không deploy, không xóa sheet/dữ liệu và không thay đổi quyền chia sẻ trong bước dọn local này.

## 91. Chốt tách KT_PT thành app riêng ngày 30/08/2026

- Người dùng đồng ý tách toàn bộ Kế hoạch khai thác và Bố trí PT khỏi QLBT_TBI thành app riêng + file dữ liệu riêng.
- Đã kiểm kê file, API, sheet, menu, Dashboard và trigger liên quan trong `KTPT_APP_SEPARATION_20260830.md`.
- Đã tạo bộ mã nguồn app độc lập; vị trí hiện tại là thư mục ngang cấp `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`. Các file nghiệp vụ giữ mốc đã nghiệm thu, riêng `KTPT_DataSource.js` được điều chỉnh tối thiểu để định tuyến hai file và chặn xóa nguồn tham chiếu.
- Đã có `KTPT_StandaloneConfig.js`, `KTPT_StandaloneCore.js`, `KTPT_StandaloneAuth.js`, shell `KTPT_Index.html`, manifest và kiểm thử hợp đồng độc lập.
- `.claspignore` của QLBT_TBI loại `KTPT_*.js/html`; app mới nằm ngoài repository nên không thể bị `clasp push` nhầm lên project cũ.
- Dữ liệu sở hữu của app mới: `KH_Tau`, `Bo_Tri_PT`, `KTPT_Xac_Nhan_KTPT` và danh mục KT_PT. Nguồn QLBT_TBI chỉ đọc: `DM_PT`, `NK_SC`, `DM_HU_HONG`, `DM_NV`.
- Nội dung trên là trạng thái chuẩn bị ban đầu; trạng thái cắt project mới nhất được ghi ở mục 92 cuối tài liệu.
- Kiểm thử local đã đạt: cú pháp toàn bộ JavaScript standalone, định tuyến hai nguồn, guard ghi, hợp đồng giao diện - máy chủ và test KT_PT hiện có. Hai harness PDF actual/batch vẫn cần fixture JSON qua stdin như tài liệu handoff đã ghi.
- Đợt tiếp theo đã được người dùng cho phép và triển khai theo mục 92.

Cap nhat: 23/08/2026
Workspace: `D:\ĐỘI TBI\LẬP TRÌNH\Codex\03-08-2026(524)`
Repository: `https://github.com/tailieucogioi-dev/QLBT_TBI.git`
Branch: `main`
Commit KT_PT moi nhat: xem `HEAD`/`origin/main` sau lan dong bo ngay 23/08/2026

## 90. Hoan tat giai doan 3C va 3D ngay 23/08/2026

- Backup Controller doc lap do tai khoan B so huu: Script ID `1sVAOznJu2C7qIWmekxSytS4cRwnqvAkmObM2-UMpUQYbSKaFxKhv5aOi`.
- Snapshot dau `QLBT_TBI_BACKUP_20260823_232049_6H` da tao va verify thanh cong; co dung 1 trigger `DR_runScheduledBackup` moi 6 gio.
- Recovery Sheet ID `1MMHREgiQDemJLZbUdjuRyIhn0C3fTPPKBNf2WYi1Pq0`; Recovery Script ID `15JfoYtkzVEPkwf-l-C1iEwdoGqO4DDdCehIP5EvfTW-Dm7qhipPmLZpQ`.
- Recovery Web App version 3: `https://script.google.com/macros/s/AKfycbyhBnBVviLGwuTGEcPJUOPabOugzg_vdzgPAl3QMAWhRyaNessYVbvDS63Y0pCnFhBiFA/exec`.
- Dashboard Recovery dang nhap/tai du lieu dat; Checklist dat 8/8; co dung 2 trigger `KTPT_scanPendingConfirmations`; email, auto-import va archive tu dong van tat.
- Deployment khoi tao tam da xoa. Production version 529 khong bi push/deploy/sua du lieu, property hay trigger.
- Chi tiet van hanh va ID tai `DR_RUNBOOK_3C_3D_20260823.md`.

## 89. Hoan tat code va deployment Test giai doan 3B ngay 23/08/2026

- Theo phe duyet cua nguoi dung, da trien khai co che cau hinh moi truong fail-closed; khong thay doi cong thuc, logic nghiep vu, schema sheet hay du lieu.
- `Code.js` doc ba Script Properties bat buoc `QLBT_ENVIRONMENT`, `QLBT_DATA_SPREADSHEET_ID`, `QLBT_EXPECTED_SCRIPT_ID`; doi chieu Script ID va Spreadsheet ID truoc khi Web App khoi dong. TEST/RECOVERY bi chan neu dung ID Production.
- `System_Diagnostics.js` version `2026.08.23-stage3b` tra them chan doan moi truong an toan, khong lo ID du lieu ra client.
- Them `tests/environment_config_stage3b.test.js`, cap nhat `tests/diagnostics_stage5.test.js`; 28/28 bo test thuong va syntax JavaScript goc dat local.
- Test project tai khoan B da luu dung ba Script Properties va deployment hien co da cap nhat tu version 2 len version 3, giu nguyen deployment ID/URL.
- Smoke test version 3 dat: trang dang nhap tai thanh cong va hien nhan `MOI TRUONG TEST — KHONG PHAI PRODUCTION`.
- Production version 529, 47 Script Properties, 9 trigger va du lieu Production khong bi thay doi. Chua dong bo cac thay doi 3B len Production.
- Nguoi dung da nghiem thu tich hop Test dat; giai doan 3C va 3D sau do cung da hoan tat.

## 88. Chot moc audit va dong bo GitHub buoc 1 ngay 23/08/2026

- Nguoi dung dong y thuc hien buoc 1 cua ke hoach audit: xac dinh ro ban Test/Production, dong bo ma nguon hien tai len GitHub va luu moc khoi phuc Production; khong thay doi Production hay logic nghiep vu.
- Ma nguon local da doi chieu trung khop 65/65 tep voi Apps Script `HEAD`. Toan bo 27/27 bo test thuong dat; 26 tep JavaScript goc dat kiem tra cu phap; `git diff --check` khong co loi noi dung.
- Ma nguon va test hien tai da dong bo len `main` tai commit `ed59395d725f53d21b927e2c23c5d3dfe54bbd8c`.
- Production van la deployment co dinh Apps Script version `528`; Test la deployment `HEAD`. Khong chay `clasp push`, khong tao version/deployment moi va khong ghi du lieu Google Sheet trong buoc nay.
- Da luu dung 65/65 tep nguon cua Production version 528 tai nhanh `codex/production-v528-baseline`, commit `da122f609eae05c93bfbbe18491cc40f71b799a0`, va tag `apps-script-production-v528`. Muc dich la doi chieu/khoi phuc; khong merge nhanh nay vao `main`.
- Tai khoan B do nguoi dung cung cap chi danh cho buoc tao ban Test doc lap tiep theo; chua su dung va khong luu dia chi tai khoan vao ma nguon/cau hinh ung dung.

## 87. Hoan tat cac diem an toan du lieu con lai sau nghiem thu giai doan 7

- Nguoi dung xac nhan giai doan 7 test dat va yeu cau thuc hien cac muc con lai; khong sua file `KTPT_*` hay logic Ke hoach/Bo tri PT.
- `Core_Cache.js` co giao dich ghi muc ung dung: giu ScriptLock, chup dong (giu ca cong thuc), theo doi dong them/xoa va rollback neu mot buoc loi. Cac helper append/update/delete tu tai su dung transaction dang hoat dong, khong lay lock long nhau.
- Cac luong bat dau SC, ket thuc mot/nhieu phieu, sua nhanh, xoa phieu va du lieu lien quan, chuyen doi phieu va dong bo chuoi gia han da duoc dat trong transaction. Ham sinh ma va Audit Log nhan biet transaction de tranh deadlock; sua loi Audit Log tham chieu sai bien `PkValue`.
- `submitQuickEdit` doi chieu `Ma_NK` tai `sheetRowNumber` truoc khi ghi. Auto Checklist doi chieu `Ma_LSGH` cua moi dong batch truoc khi cap nhat, dung lai neu sheet da thay doi vi tri.
- Checklist khong con tu ghi truong hop nghi thay dong ho. Ung vien duoc luu tam trong Script Properties, khong them sheet/cot; Quan ly xu ly tai modal `Xac nhan thay dong ho`, co the xac nhan hoac tu choi. Server kiem tra lai du lieu cung ngay va chi so truoc; khi xac nhan moi ghi loai `Thay moi dong ho gio HD` va Audit Log.
- `Kiem tra nhanh tinh trang he thong` hien them so truong hop Checklist cho xac nhan. Cache view tang server `v15`, client `V42`.
- Them `tests/data_safety_stage8.test.js`; tong 22/22 bo test thuong dat local, syntax cac file thay doi va HTML Checklist dat. Chua `clasp push`/deploy, chua commit/push GitHub; can test Apps Script/Google Sheet that sau khi dong bo.

## 86. Hoan tat tron bo lo trinh nang cap 7 giai doan ngay 20/08/2026

- Theo yeu cau nguoi dung, da hoan tat lien tuc cac giai doan con lai va chot trang thai phat trien `7/7`; nguoi dung se kiem tra gop sau khi hoan thanh giai doan 7.
- Giai doan 1-5 da duoc nguoi dung test dat. Giai doan 6-7 da hoan tat code local, dang cho nguoi dung test nghiem thu chung tren ban Apps Script sau khi dong bo.
- Giai doan 6 bo sung doi chieu KPI co moc; giai doan 7 ra soat hop dong 99 API ngoai KT_PT, bo sung cac guard nhay cam va loai Spreadsheet ID khoi ket qua chan doan xuat log.
- Khong sua file `KTPT_*`, logic Ke hoach/Bo tri PT, cong thuc nghiep vu, schema sheet hay du lieu. Giai doan 6 chi luu moc/ket qua doi chieu trong Script Properties, khong phat sinh sheet/cot.
- Kiem tra hop nhat dat: 21/21 bo test thuong (loai hai harness PDF can dau vao stdin), 14 file JavaScript chinh dat syntax va `git diff --check` dat.
- Chua `clasp push`/deploy, chua commit/push GitHub trong buoc chot nay; can dong bo tron bo cac file app dang thay doi cung luc de tranh lech phien ban giua cac giai doan.

## 85. Giai doan 7 ra soat an toan va san sang phat hanh ngay 20/08/2026

- Lo trinh nang cap chung duoc chot 7 giai doan. Giai doan 1-5 da duoc nguoi dung test dat; giai doan 6 da code local va dang cho test; giai doan 7 la giai doan phat trien cuoi.
- Theo yeu cau, khong sua bat ky file `KTPT_*`, logic Ke hoach/Bo tri PT, cong thuc hay du lieu nghiep vu.
- Ra soat 99 API ngoai KT_PT duoc goi bang `googleScriptRunPromise`: tat ca deu co ham server tuong ung.
- Bo sung guard: `generateNewMaHH`, `getAgeFactorConfig`, `getConversionThreshold` chi cho Quan ly; `diagnoseExportToLog` yeu cau phien Quan ly/Dieu khien va khong con tra Spreadsheet ID ra client.
- Tach `getSessionConfig_` cho luong noi bo truoc/sau dang nhap; API cong khai `getSessionConfig` yeu cau Quan ly. Cach tinh timeout/cache va gia tri cau hinh khong doi.
- Them `tests/release_readiness_stage7.test.js` khoa hop dong 99 API, cac guard nhay cam, danh sach endpoint shell va viec luong noi bo khong goi nham wrapper co guard.
- Chua `clasp push`/deploy, chua GitHub push va chua test Apps Script sau giai doan 7.

## 84. Test dat chan doan va nang cap doi chieu KPI giai doan 6 ngay 20/08/2026

- Nguoi dung xac nhan chan doan stage 5.1 doc header dong 3 da test dat.
- Giai doan 6 khong quay lai sua Ke hoach KT_PT; bo sung doi chieu ky thuat cho Dashboard, Bao cao thoi gian sua chua va Bao cao hieu suat phuong tien tai view `ClearCache`.
- Lan bam `Doi chieu KPI` dau tien tao moc cho thang da ket thuc gan nhat. Cac lan sau tinh lai cung ky va bao ro nhom nao thay doi; thay doi la trang thai can kiem tra, khong tu ket luan so lieu sai.
- Nut `Tao lai moc KPI` co xac nhan rieng va chi dung sau khi nguoi dung da xac nhan thay doi so lieu la hop le. Moc/ket qua chi luu trong Script Properties, khong ghi sheet nghiep vu.
- Sua `fingerprintPerformanceSummaryData_` doc dung `result.reportData`; truoc day truyen doi tuong ket qua lam fingerprint hieu suat rong va khong doi chieu duoc bao cao that.
- Cache view tang server `v14`, client `V41`. Them `tests/regression_stage6.test.js` cho tao moc, doi chieu dat, phat hien thay doi hieu suat va tao lai moc.
- Chua `clasp push`/deploy, chua GitHub push va chua test tich hop Apps Script sau giai doan 6.

## 83. Sua chan doan bao sai thieu cot ngay 20/08/2026

- Phan hoi test that: chan doan bao `DM_PT` thieu `Ma_PT` du cot dang ton tai.
- Nguyen nhan: `System_Diagnostics.js` doc header o dong 1, trong khi app QLBT dung header dong 3 va du lieu tu dong 4.
- Da doi chan doan doc dung dong 3 bang `getValues`, cung quy uoc voi `getSheetDataOptimized`/`getSheetHeaders`; thong bao loi cung neu ro `dong tieu de 3`.
- Regression `tests/diagnostics_stage5.test.js` nay mo phong dong 1 la tieu de trang va dong 3 la header that, dong thoi bat buoc moi lan doc header phai dung dong 3.
- Khong sua sheet/cot, du lieu, cong thuc hay logic bao cao. Can dong bo lai `System_Diagnostics.js` va test tren Apps Script.

## 82. Test dat giai doan 4 va bo sung chan doan van hanh giai doan 5 ngay 20/08/2026

- Nguoi dung xac nhan test giai doan 4 dat. Giai doan 5 bo sung `System_Diagnostics.js` va khu vuc `Kiem tra nhanh tinh trang he thong` trong view `ClearCache` danh cho Quan ly.
- Chan doan chi chay khi bam nut, khong tu goi luc dang nhap/mo view. Ham chi doc phien, cau hinh, Script Properties va dong header cua 7 sheet loi; khong tao sheet/cot, khong ghi du lieu nghiep vu va khong tu chay cac bao cao/benchmark nang.
- Ket qua gom ket noi file du lieu, sheet/cot dinh danh bat buoc, cau hinh phien, cache va dau thoi gian benchmark/regression gan nhat. Loi/canh bao hien gon tren cung trang quan tri.
- Cac getter lich su benchmark/regression va thao tac xoa lich su da yeu cau phien Quan ly, tranh doc/xoa ket qua chan doan khi khong du quyen.
- Cache view tang server `v13`, client `V40`. Them `tests/diagnostics_stage5.test.js` khoa phan quyen, tinh huong thieu sheet/cot va nguyen tac chan doan khong ghi Script Properties.
- Chua `clasp push`/deploy, chua GitHub push va chua test tich hop Apps Script sau giai doan 5.

## 81. Test so bo dat giai doan 3, sua login va toi uu hieu nang giai doan 4 ngay 20/08/2026

- Nguoi dung xac nhan test so bo giai doan 3 dat; anh test login cho thay `Dang dang nhap...` bi lap tren nut va trong hop message ben duoi.
- Nguyen nhan: `setLoginPending` da hien loading tren nut, nhung `handleLogin`/`handleForceLogin` tiep tuc chen mot loading message thu hai. Da bo message loading thu hai; `#loginMessage:empty` tu an, con loi/xung dot phien van hien nhu cu.
- Giai doan 4 chi toi uu lich request nen, khong sua API nghiep vu, cong thuc, cache key bao cao, schema hay gia tri tra ve.
- Manager truoc day prefetch 24 view bang 3 worker va goi them 5 API prewarm sau login. Nay chi prefetch 8 view thuong dung bang 1 worker khi browser idle; tam dung khi view dang tai, tab an hoac global hydration dang chay. Hover menu van prefetch view nguoi dung sap mo.
- Data prewarm khong can thiet duoc tat. Global data hydrate truc tiep `full` mot lan sau view dau tien, cho ca view lay tu cache va view tai server; bo chuoi `lite -> full` lien tiep.
- Cache view tang server `v12`, client `V39`. Them `tests/performance_stage4.test.js` khoa login mot loading, so worker/prefetch, idle scheduling va single hydration.
- Nguoi dung da xac nhan test giai doan 4 dat. Chua `clasp push`/deploy hoac GitHub push tu workspace local.

## 80. Test dat giai doan 2 va nang cap do on dinh giai doan 3 ngay 20/08/2026

- Nguoi dung xac nhan test dat giai doan 2 (phan quyen API sua chua, gio hoat dong, Dashboard va bao cao).
- Giai doan 3 khong sua cong thuc, dieu kien ngay/chi so, cach phan bo thoi gian sua chua, ket qua bao cao hay schema sheet.
- Cac nut ghi Bat dau SC, Ket thuc SC mot/nhieu phieu, nhap gio HD va sua nhieu ban ghi gio co co chong gui lap; loading luon duoc giai phong trong `finally`, ke ca khi server loi.
- Loi client duoc chuan hoa qua `getErrorMessage`; loi lam moi giao dien sau khi server da luu khong con bi thong bao nham thanh loi ghi du lieu.
- `updateHourLogsBatch` kiem tra het lo truoc khi ghi, doi chieu lai `Ma_LSGH` voi so hang client, khoa luc commit va rollback cac hang da ghi neu mot hang tiep theo loi. Logic rang buoc chi so cu giu nguyen.
- Cache view server/client tang `v11`/`V38`. Them `tests/stability_stage3.test.js` kiem tra khong ghi truoc validation, khong ghi nham do rowNumber cu va rollback khi loi giua lo.
- Tat ca test KTPT thuong, TDR, Dashboard, bao cao cu, auth, stability va syntax dat local. Chua `clasp push`/deploy, chua GitHub push va chua test tich hop Apps Script/Google Sheet cho giai doan 3.

## 79. Test dat giai doan 1 va nang cap phan quyen API giai doan 2 ngay 20/08/2026

- Nguoi dung xac nhan test dat giai doan 1 (dang nhap, xung dot phien, view allow-list va cac API quan tri danh muc/cau hinh).
- Giai doan 2 bo sung kiem tra phien/vai tro tai dau cac API sua chua: khoi tao bat dau/ket thuc, tao phieu, ket thuc mot/nhieu phieu, xoa phieu, gia han va cong viec SC-KH. Khong sua cac rang buoc ngay gio, Loai_SC, phan bo thoi gian, trang thai PT hay cach ghi sheet.
- `getGlobalInitData` chi tra danh muc sau khi co phien Quan ly/Dieu khien. Nhap/sua/xoa gio hoat dong va import gio chi cho Quan ly, dung nhu menu hien tai.
- Dashboard va cac bao cao quan ly kiem tra vai tro truoc khi doc cache/du lieu. Bao cao Dieu khien chi cho vai tro Dieu khien; danh sach PT duoc phep duoc tinh lai o server truoc cache, khong tin `allowedMaPts` do client gui.
- Cac endpoint legacy cua Bao tri, loi lap lai, chi tiet phieu, tim nhanh, bieu do gio va xu huong deu yeu cau Quan ly.
- Moi guard dung execution-cache cua `getCurrentUserSession`; cac loi goi long nhau trong cung request khong doc lai DM_NV. Khong thay doi khoa cache bao cao hay cach tinh ket qua.
- Mo rong `tests/auth_session.test.js` de khoa role matrix va kiem tra dong operator khong the tu chen `allowedMaPts`. Toan bo test KTPT/TDR/dashboard/bao cao/auth va syntax dat local.
- Chua `clasp push`/deploy, chua GitHub push va chua test tich hop Apps Script cho giai doan 2.

## 78. Nang cap dang nhap, phien va phan quyen - giai doan 1 ngay 20/08/2026

- Giu dang nhap bang `Ma NV`; khong bat buoc email, khong them sheet/cot va khong thay doi cong thuc/logic du lieu sua chua hay KT_PT.
- `loadView` dung allow-list theo vai tro va chan ten view la/khong khai bao. Quan ly van duoc dung cac luong Dieu khien; `DamageGroupReport` duoc khoa trong danh sach de bao toan menu hien tai.
- Login dung script lock de tranh hai request cung mo mot Ma NV. Xung dot phien tra token mot lan, ton tai 180 giay; `forceLogoutSession` bat buoc dung dung token va Ma NV.
- UI xung dot phien dung DOM/textContent, khong chen Ma NV vao HTML/onclick; khoa input/nut khi request dang chay.
- Moi request phien doi chieu lai trang thai/vai tro tu `DM_NV`; logout van xoa phien neu ghi Audit Log loi.
- Cac endpoint quan tri danh muc, cau hinh he so, luu tru, trigger email va xoa cache da yeu cau phien Quan ly; fallback danh muc ma hu hong cho Dieu khien yeu cau phien hop le.
- Cache view tang V37. Them `tests/auth_session.test.js`; tat ca test KTPT, TDR, dashboard, bao cao cu, auth, syntax va clasp status dat local.
- Chua `clasp push`/deploy va chua test tich hop Apps Script sau thay doi nay. Can dong bo dong thoi cac file auth/UI/master data/Code va Ctrl+F5 tren `/dev`.

## 77. Nguoi dung test dat va dong bo GitHub ngay 20/08/2026

- Nguoi dung xac nhan test dat sau khi sua formatter Loai_SC, bo cuc modal chi tiet nhom hu hong va vi tri card Tau dang khai thac.
- Loai_SC trong `NK_SC` tiep tuc giu gia tri day du de bao toan du lieu/logic; ten rut gon chi la nhan hien thi tren app va bao cao.
- Moc hien tai duoc kiem tra local, commit va push len `origin/main` truoc khi bat dau dot nang cap tiep theo.
- Khong thuc hien `clasp push` hoac tao deployment Apps Script trong buoc dong bo GitHub nay.

## 76. Sua phan hoi test formatter, modal va vi tri card ngay 18/08/2026

- Test that bao `formatRepairTypeLabel is not defined` o hai bao cao cu. Da them fallback o WebAppUI va alias fallback trong tung view, tranh phu thuoc shell/helper cache cu; khong doi Loai_SC luu trong sheet.
- Nut quay lai danh sach nhom da chuyen tu body len header modal `Chi tiet nhom hu hong`, cung hang title va truoc nut dong.
- Card `Tau dang khai thac` chuyen ra ngoai cung ben phai; logic doc KH_Tau va cach dem khong doi.
- Cache view V36; cap nhat regression UI/contract. Chua clasp push/deploy; can dong bo va Ctrl+F5 test Apps Script lai.

## 75. Ket noi KH_Tau vao Dashboard ngay 18/08/2026

- Dashboard them card `Tau dang khai thac`, dem dong `KH_Tau` theo khoang thoi gian hieu luc `TG_CC <= hien tai < TG_RC`; uu tien moc thuc te, fallback moc du kien.
- Click card dung modal chi tiet hien Ten tau, Cau cang, TG cap, TG roi du kien va SL_XD kem don vi. Luong nay chi doc KH_Tau, khong sua KT_PT va khong can Bo_Tri_PT.
- Card `Hu hong nhieu nhat (30 ngay)` doi nhan tu `Ten PT (Ma PT) (n lan)` thanh `Ma_PT: n lan`; phep dem khong doi.
- Dashboard cache them version token KH_Tau, cache view tang V35. Test `tests/dashboard_vessels.test.js`, test report UI va syntax dat local; chua clasp push/deploy va chua test Apps Script/Google Sheet that.

## 74. Doi chieu ten tau va thoi gian TDR ngay 18/08/2026

- TDR trong `Cong viec cho xac nhan` tiep tuc khoa theo `Ma_CC` dang chon. Server doi chieu them ten tau bang ba cach: chinh xac, viet tat co kiem soat va bang bi danh co dinh. Da ho tro `F.FREIGHTER` voi `FORTUNE FREIGHTER`; alias `DB MARINER` voi `BIEN DONG MARINER`.
- ATB cung ngay ke hoach duoc chap nhan du lech gio. Neu khac ngay, chi chap nhan qua nua dem khi chenh khong qua 3 gio; qua 3 gio thi chan. ATD khong dung de loai luot tau vi gio roi co the thay doi.
- Neu ATB/ATD lech ke hoach, UI hien hai ten tau, cach khop, gio ke hoach/thuc te va so phut lech; nguoi dung phai tich xac nhan thoi gian rieng. Xac nhan khac biet nhom cau van la checkbox doc lap.
- `KTPT_confirmTerminalDepartureReport` doc va doi chieu lai file o server, bat buoc `Xac_Nhan_Thoi_Gian_TDR=true` khi co lech. Client khong the bo qua quy tac chi bang cach sua payload xem truoc.
- Cache view tang `VIEW_HTML_CACHE_20260818_KTPT_TDR_MATCH_V33_`. Test TDR bo sung ten viet tat, alias, cung ngay lech gio, qua nua dem trong 3 gio va khac ngay qua 3 gio.
- Thay doi hien chi o local; chua clasp push/deploy va chua test Apps Script/Google Sheet that.

## 73. Chuyen TDR vao Cong viec cho xac nhan ngay 17/08/2026

- Nguoi dung chot TDR la buoc xac nhan nghiep vu cua tau container, khong phai thao tac lap bao cao.
- `KTPT_getPendingVesselTimeConfirmations` tra them loai hang, don vi va co `La_Tau_Container`. Chon tau container trong tab `Thoi gian tau` moi hien nut `Doc Terminal Departure Report`; tau khac giu luong nhap CC/RC thu cong.
- Modal TDR da chuyen sang `KTPT_Plan.html`, khoa doi chieu theo chinh `Ma_CC` dang chon. Xem truoc van hien ATB/ATD, cont dau/cuoi, SL_XD CONT, Stop 1-3 va nhom cau; xac nhan van dung hai API parser/ghi trong `KTPT_ReportService.js`.
- Sau khi ghi thanh cong, client tai lai ca hang doi thoi gian tau va dieu dong PT. Vi vay nhom cau khac ke hoach xuat hien ngay trong tab Dieu dong PT.
- `KTPT_Report.html` da bo nut/modal va ma goi TDR; Bao cao nang suat chi doc du lieu da xac nhan.
- Cache view tang `VIEW_HTML_CACHE_20260817_KTPT_TDR_CONFIRM_V32_`; regression confirmation/contract/report UI duoc cap nhat. Chua clasp push/deploy va chua test Apps Script/Google Sheet that.

## 72. Terminal Departure Report va 6 cong thuc nang suat ngay 17/08/2026

- `KH_Tau` bo sung `TG_Cont_Dau_Tien`, `TG_Cont_Cuoi_Cung`, `TG_Cho_Hu_Hong_PT_Gio`, `TG_Cho_Ly_Do_Khac_Gio`. Foundation setup tu them cot thieu, khong xoa/doi vi tri cot cu.
- Don vi san luong container chot la `CONT` (moves), khong dung TEU. Setup chuyen `TEU -> CONT` chi cho dong loai hang Container/Cont trong `DM_Loai_Hang_Hoa` va `KH_Tau`; cac don vi TAN/khac giu nguyen.
- `KTPT_ReportService.js` them parser Terminal Departure Report theo nhan nghiep vu, khong khoa vao ten sheet: Vessel, ATB, ATD, Commenced discharge, Completed loading, Grand Total/Total (conts), Stop 1-3 va CRANES PRODUCTIVITY.
- Anh xa cau: `GC/QC -> Can cau Gantry`, `GW/LB -> Can cau bo di dong`. Moi nhom lay Start som nhat va End tre nhat. File khong co GC/QC thi khong phat sinh nhom Gantry.
- Khi danh sach cau trung app va khong xung dot, xac nhan TDR cap nhat thoi gian nhom tai cho va danh dau da xac nhan. Neu khac danh sach, co nhieu dong nhom hoac anh huong bo tri khac, khong ghi de; sau xac nhan cua nguoi dung, nhom duoc dua vao `Cong viec cho xac nhan` de xu ly bang luong dieu chinh/dieu chuyen PT hien co.
- UI Bao cao bo nut/modal `Nhap thoi gian cho`; thay bang `Xac nhan TDR`: chon file -> xem truoc thong so -> xac nhan cap nhat. Stop 1 ghi vao cho hu hong PT; Stop 2 + Stop 3 ghi vao cho ly do khac.
- Bao cao nang suat mot dong/Ma_CC, hien ATB/ATD, cont dau/cuoi, hai loai cho, tong cho va 6 chi tieu moves/gio: theo CC-RC va theo cont dau-cuoi; moi nhom co khong tru cho, tru Stop 1, tru Stop 1+2+3. Mau so <= 0 hoac thieu moc cont tra rong/bao chua du du lieu.
- Da doi chieu hai file that: BIEN DONG MARINER (1000 cont, chi GW) va FORTUNE FREIGHTER (487 cont, GC02 + GW02/GW05). Test moi `tests/ktpt_tdr.test.js`; report/UI/contract/TDR va script syntax dat local.
- Chua clasp push, chua deploy, chua test ghi tren Google Sheet that. Hai test PDF actual/batch can du lieu stdin rieng, nen lenh chay tat ca file test truc tiep bao `Unexpected end of JSON input`; khong lien quan thay doi TDR.

## 71. Hang doi xac nhan chung va xac nhan dieu dong PT ngay 14/08/2026

- Nguoi dung chot phan cong dau ca chi la gia dinh. Neu tong nhu cau vuot so PT hien co, app cho luu thieu/khong gan `Ma_PT`; phan con thieu o trang thai cho dieu dong, khong duoc xem la loi chan luu.
- Hop nhat queue thoi gian tau va dieu dong PT vao `KTPT_Xac_Nhan_KTPT`: `Loai_Xac_Nhan`, `Ma_Doi_Tuong`, `Noi_Dung_Can_Xac_Nhan`, `Lan_Dau_Phat_Hien`, `Lan_Quet_Gan_Nhat`, `Trang_Thai`. Khoa luu la `Loai_Xac_Nhan|Ma_CC` hoac `Loai_Xac_Nhan|Ma_BT_Goc`.
- Setup tu dong chuyen dong cu tu `KTPT_Xac_Nhan_Thoi_Gian_Tau` sang queue chung, sau khi ghi thanh cong moi xoa sheet cu. Bo_Tri_PT them `Trang_Thai_Xac_Nhan`, `Thoi_Diem_Xac_Nhan_Thuc_Te`; du lieu lich su duoc backfill `DA_XAC_NHAN`, dong moi la `CHO_XAC_NHAN`.
- Trigger chung `KTPT_scanPendingConfirmations` luc 07:00/19:00 quet ca TG_CC/TG_RC va ky bo tri da ket thuc. Ten handler cu `KTPT_scanPendingVesselTimes` van la wrapper tuong thich; setup trigger se thay trigger cu bang handler chung.
- Neu xac nhan TG_CC/TG_RC lam thay doi TG_BD/TG_KT cua Bo_Tri_PT, cac dong bi anh huong duoc dua lai ve `CHO_XAC_NHAN`; lan quet ke tiep se tao viec dieu dong PT de nguoi dung chot dien bien thuc te.
- UI doi nut thanh `Cong viec cho xac nhan`, mot modal hai tab `Thoi gian tau` va `Dieu dong PT`. Dieu dong co ba ket qua: giu nguyen phan cong gia dinh, cap nhat dieu chuyen thuc te, khong duoc dieu dong bo sung.
- Khi cap nhat nhieu su kien sau ca, server sap xep theo thoi gian, dung lai `KTPT_adjustAllocation`, va snapshot/rollback toan sheet Bo_Tri_PT neu mot su kien loi. Khong co bo may ghi lich su thu hai.
- Bao cao dap ung va nang suat them trang thai `Tam tinh: chua xac nhan dieu dong` cho cac dong co bo tri chua xac nhan.
- Test moi `tests/ktpt_confirmation.test.js`; cap nhat vessel-time/contract/report. Chua GitHub push, chua clasp push, chua test Google Sheet/trigger that.

## 70. Xac nhan TG cap/roi thuc te ngay 14/08/2026

- Nguoi dung chot schema gon: `KH_Tau` them `TG_CC_Du_Kien`, `TG_RC_Du_Kien`, `Thoi_Diem_Xac_Nhan`; queue `KTPT_Xac_Nhan_Thoi_Gian_Tau` co 5 cot. Du lieu cu copy TG thuc te sang du kien va duoc xem da xac nhan.
- Them `KTPT_VesselTimeService.js`: quet cho xac nhan, trigger 07:00/19:00, API danh sach va API xac nhan. CC muon/RC som cat bien; CC som/RC muon do nguoi dung chon giu hay mo rong. Bo tri cap nhat tai cho, giu Ma_BT; khong append dong Bo_Tri_PT.
- `KTPT_Plan.html` them modal xac nhan; `KTPT_ReportService.js/KTPT_Report.html` fallback thoi gian du kien, ghi trang thai tam tinh va to vang TG_CC/TG_RC. Import, codegen, quan ly ke hoach dung helper thoi gian hieu luc.
- Cache view `KTPT_VESSEL_TIME_V29`. Them `tests/ktpt_vessel_time.test.js`, cap nhat contract/import/report/waiting-time. Tat ca test KTPT lien quan va syntax dat local; chua push/deploy/test Sheet that.

## 43. Khoi phuc day du dong nhap PDF/Excel khi thieu TG_CC ngay 13/08/2026

- PDF `KH_03` co cac dong thieu ghi chu gio cap: server van tra plan/canh bao nhung status `CHUA_XAC_DINH`; UI chi hien `TAO_MOI`/`TIEP_TUC`, vi vay 0 dong co nut nhap. Excel `12.8` cung chi hien 2 dong co `3H/4H Cap` va an cac dong con lai.
- Da them `pendingPlans` va the UI `Can bo sung`; dong thieu TG_CC van hien day du va mo modal duoc. Nguoi dung nhap TG_CC trong o vang, sau do client goi `KTPT_resolveSourcePlanMatch` de phan loai moi/tiep tuc truoc khi sang bo tri.
- Khong quay lai logic cu lay `D kien lam` lam TG_CC. Parser PDF hai layout va parser Excel multiline van dung chung normalization V4.
- `WebAppUI.html` cache prefix tang `VIEW_HTML_CACHE_20260813_KTPT_IMPORT_V21_`. Them regression PDF/Excel thieu TG_CC khong mat dong; can dong bo cung luc `KTPT_ImportService.js`, `KTPT_Plan.html`, `WebAppUI.html`.
- Chua GitHub/clasp push trong thay doi nay.

## 42. Sua parser bo qua header Excel xuong dong ngay 13/08/2026

- Test `/dev` sau khi sua MIME doc duoc file nhung tra 0 ke hoach. Doi chieu truc tiep `12.8.xlsx`, `Sheet1!A1:V47`: header tai dong 6/31 luu `DKIEN\nLAM`, `DKIEN\nROI` trong mot o.
- Nguyen nhan: parser tim `dkien lam`/`dkien roi` nhung `KTPT_normalizeText_` khong gom ky tu xuong dong thanh dau cach, nen danh dau section khong du cot bat buoc va bo qua.
- Them `KTPT_importSourceHeaderText_` gom moi whitespace thanh mot dau cach; regression mo phong dung header va vi tri cot A:V cua file that. Contract `KTPT_SOURCE_PLAN_V3_20260813`.
- Khong sua file Excel nguon. Chua GitHub/clasp push; can dong bo `KTPT_ImportService.js` roi Ctrl+F5 test lai `12.8.xlsx` tren `/dev`.

## 41. Sua ContentType khi giai nen XLSX ngay 13/08/2026

- Anh test `/dev` voi `12.8.xlsx` bao `ContentType phai thuoc loai application/zip`. Nguyen nhan: `KTPT_importReadXlsx_` tao blob MIME Excel roi truyen vao `Utilities.unzip`, trong khi Apps Script chi nhan blob ZIP.
- Da doi blob tam sang `application/zip`; van bat buoc ten file `.xlsx`, gioi han 5 MB va parse Open XML nhu cu.
- Them regression trong `tests/ktpt_import.test.js` mo phong `Utilities.unzip` tu choi MIME sai va doc workbook toi thieu; contract test khoa chuoi `application/zip`.
- Chua push GitHub/clasp trong thay doi nay; can dong bo `KTPT_ImportService.js` truoc khi test lai `/dev`.

## 40. Sua anh xa thoi gian khi doc Ke hoach san xuat ngay 13/08/2026

- `KTPT_ImportService.js` tach dung ba moc: `D kien lam` tao `TG_BD`; `D kien roi` tao `TG_RC`; `TG_CC` chi doc tu ghi chu dang `3H Cap`/`3H30 Cap` (co the kem ngay). Khong con lay nham `D kien lam` lam `TG_CC`.
- Neu `D kien roi` chi co ngay, app giu gio goi y theo ca, canh bao va danh dau `TG_RC` can kiem tra. Neu khong co ghi chu gio cap, `TG_CC` de trong, canh bao/to vang de nguoi dung nhap trong modal.
- Ca dem: gio cap sau nua dem duoc chuyen sang ngay ke tiep. Ghi chu `Thay BD Navigator`, `Thay VIMC Pioneer`, `Thay Punta` duoc giu nguyen de doi chieu vi tri cau; khong tao nghiep vu thay PT.
- Quy tac noi tiep hien hanh van la `Ten_Tau + ngay TG_CC`, khong so gio. Cung ten khac ngay la luot moi; trung nhieu dong thi bao loi thay vi tu doan.
- Excel va PDF di qua cung parser chuan hoa. Luong van chi preview/dien modal, khong ghi truc tiep; `SL_XD`, `Ma_PT` va cac moc thieu do nguoi dung xac nhan.
- Contract nguon `KTPT_SOURCE_PLAN_V2_20260813`. `node tests/ktpt_import.test.js`, `node --check KTPT_ImportService.js` va `git diff --check` dat local. Chua commit, GitHub push hay clasp push.

## 39. Sua dropdown luot tau, dieu chinh sau ca va thong bao ngay 12/08/2026

- Anh test `/dev` cho thay dropdown tau hien `[object Object]`: lop select tuy bien da nhan doi tuong `{Ma_CC, Ten_Tau, TG_CC}` nhung co nhanh ep truc tiep doi tuong thanh chuoi. `KTPT_Report.html` nay chuan hoa rieng moi vessel choice, chap nhan object/JSON/du lieu cu, value la `Ma_CC`, label la `Ten_Tau - dd/MM/yyyy HH:mm`; khong con render object truc tiep.
- Dieu chinh PT duoc phep khi dong `HIEU_LUC` da bat dau, bao gom ca dang chay va ca/tau da ket thuc. Ca chua bat dau dung `Sua bo tri`; dong `HUY` bi chan; dong `HET_HIEU_LUC` da co dong thay the thi yeu cau chon dong dieu chinh moi nhat.
- Voi ca da ket thuc, form mac dinh `TG_KT - 1 phut` va yeu cau nguoi dung sua ve dung moc phat sinh thuc te trong ca. Server van bat buoc moc nam trong `TG_BD < moc < TG_KT` de giu lich su dung.
- Menu/nut khong thuc hien duoc khong con im lang: hien ro ly do o menu va message header khi click. Da bo `pointer-events:none` tren menu disabled de click co the phat thong bao.
- Message KTPT co timer rieng: info/success khoang 4,5 giay; warning/error khoang 7 giay; loading message van do `setLoadingState` quan ly va khong bi timer xoa giua request.
- Cache view tang V20. Regression report UI/UI behavior/contract/allocation va cac test KTPT lien quan dat local. Chua GitHub push, chua clasp push, chua test Apps Script/Sheet that sau thay doi nay.

## 38. Phan biet luot tau va sua triet de dieu chinh PT trong ca ngay 12/08/2026

- Bo loc tau cua BC1, BC2 va BC4 khong con dung `Ten_Tau` lam gia tri khoa. Server tra tung doi tuong `{Ma_CC, Ten_Tau, TG_CC}`; client hien nhan `Ten tau - Thoi gian cap cau` va gui danh sach `Ma_CC`. Cung mot tau cap lai nhieu lan duoc xem la cac lua chon doc lap.
- Report service loc `KH_Tau` va `Bo_Tri_PT` theo `Ma_CC`; van chap nhan payload `Ten_Tau` cu de tuong thich. Tieu de dieu kien loc co Ten tau, TG cap cau va Ma_CC.
- Nguyen nhan chinh cua loi `Dieu chinh PT trong ca` voi ke hoach lich su: form gan thoi diem hien tai, nam ngoai `TG_BD - TG_KT`, nen client/server tu choi. Form nay tu chon moc hop le ben trong dong: hien tai neu dang trong ca, hoac truoc TGKT mot phut neu ca da ket thuc.
- Click `Ma_BT` da chan event noi bot de context menu khong dong ngay. Ly do dieu chinh quyet dinh loai nghiep vu; server kiem tra PT rut/bo sung, cat dong cu, sinh dong `DIEU_CHINH` va giu `Ma_BT_Goc`.
- Ghi dieu chinh co rollback: neu tao dong moi loi sau khi da cat dong cu/noi nhan, server khoi phuc `TG_KT` va `Trang_Thai_Dong` ban dau; dong moi da ghi mot phan (neu co) duoc danh dau `HUY`.
- Regression them cho hai luot cung `Ten_Tau` khac `Ma_CC/TG_CC`, payload loc `Ma_CC`, moc dieu chinh lich su, mapping ly do va rollback. Report V1.8, cache view V19. Chua GitHub push, chua clasp push, chua test Apps Script/Sheet that.

## 37. Dieu chinh bo cuc filter, modal detail va menu Ma_BT ngay 12/08/2026

- Ten tau, Nhom PT va cum nut Xem bao cao/Dat lai cung mot hang tren man hinh rong; cac field can theo dau control, khong bi lech do helper text xuong dong. Da bo panel `Nhap bo loc...` ben duoi.
- Modal chi tiet BC2/BC3 bo cot Ket qua SC ca tren UI va payload detail. Modal rong toi da 1500px, nam gan dau viewport, bang co gian theo be rong va khong dung scroll ngang tren man hinh desktop.
- Nguyen nhan click Ma_BT khong hien menu: listener click toan trang dong menu ngay sau listener tren ma. `showKtptContextMenu` nay goi `stopPropagation()` truoc khi mo, menu giu mo de chon `Dieu chinh PT trong ca`.
- Report V1.8, cache view V19. Syntax HTML/server, report/UI/async, allocation, plan UI va contract tests dat local. Chua GitHub push, chua clasp push.

## 36. Chuan hoa modal chi tiet sua chua va khoi phuc luong dieu chinh PT ngay 12/08/2026

- Message trong modal ket qua Bao cao da dung dung skill: chu 12px nghieng, mau theo trang thai, khong nen/khung lon; header giu ba cot title-message-close va responsive hai dong tren man hinh hep.
- Repair_Details cua BC2/BC3 them `HD_Truoc_SC`, `Ket_Qua_SC`, `Thoi_Gian_SC_Gio`. Gio sua chua chi tinh khi co TG hoan thanh hop le: `(Ngay_Gio_HT - Ngay_Gio_BD)/3600000`; phieu chua hoan thanh de trong TGHT va gio SC.
- Ra soat cho thay `Dieu chinh PT trong ca` van co trong local Plan/Allocation nhung nhom file nay chua nam trong commit GitHub report-only gan nhat. Da doi nut thanh `Sua / dieu chinh ke hoach da nhap`, them huong dan click Ma_BT, tu dong goi y loai theo ly do va validate PT rut/bo sung ca client/server.
- Server van cat dong cu thanh `HET_HIEU_LUC`, tao dong `DIEU_CHINH` moi va giu `Ma_BT_Goc`; test khoa viec phai co thay doi PT that va khong duoc rut ma khong thuoc dong hien tai.
- Report version V1.6, cache view V17. Syntax client/server va report/UI/async/allocation/plan UI/contract tests dat local. Chua GitHub push, chua clasp push.

## 35. Dieu chinh giao dien va chi tiet Bao cao KT_PT ngay 12/08/2026

- Phan hoi test moi thay the quy tac ket qua nam duoi bo loc: ket qua nay mo trong modal lon co bang cuon noi bo, trang chinh khong bi day dai va khong mat vi tri bo loc.
- Ten tau va Nhom PT da doi tu select `size=5` liet ke san sang dropdown da chon thu gon. Click moi xo danh sach checkbox; ho tro Tat ca/mot/nhieu va hien tom tat so muc da chon.
- Bao cao Sua chua PT khi lam tau gom mot dong theo tau + PT. Modal chi tiet co tieu de `Ten tau - Ma PT - Nhom PT` va bang rieng Ma NK, Ma HH, Mo ta hu hong, bat dau/hoan thanh sua chua.
- Bao cao PT khong bo tri vao tau co tieu de modal `Ma PT - Nhom PT`; hien phieu sua chua va chi tiet bo tri bai neu co. Modal Nang suat tam giu noi dung hien tai theo quyet dinh cua nguoi dung.
- Da bump report server V1.5 va cache view V16. Syntax client/server, report logic, UI, async, waiting-time va contract tests dat local. Chua GitHub push, chua clasp push.

## 34. Sua crash khoi tao Bao cao KT_PT ngay 12/08/2026

- Anh test thuc te cho thay Loai bao cao da co gia tri nhung bo loc phu khong hien va nut Xem bao cao khong chay.
- Nguyen nhan trong `KTPT_Report.html`: `syncTypeFilters(false)` goi `clearMessage`, nhung helper nay chi nam trong view Ke hoach. JavaScript dung sau khi nap danh sach loai va truoc khi gan handler `onchange`/`onclick`.
- Da them helper noi bo `clearReportMessage`, thay hai loi goi phu thuoc sai, va tang cache view trong `WebAppUI.html` tu V14 len V15.
- Regression `ktpt_report`, `ktpt_report_ui`, `ktpt_report_async`, `ktpt_contract` deu dat local.
- Chua `clasp push`, chua GitHub push. Can dong bo dong thoi `KTPT_Report.html` va `WebAppUI.html`, sau do Ctrl+F5 va test lai `/dev`.

## 1. Muc Tieu Va Nguyen Tac Lam Viec

Module moi quan ly ke hoach tau/bai/khac, bo tri phuong tien theo khoang thoi gian, dieu chinh phuong tien trong ca va cac bao cao khai thac lien quan.

Tai lieu nghiep vu chinh:

- `THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md`
- Doc dac biet cac muc 10.5-10.8, 16, 18, 20, 21 va cac muc cap nhat 23-30.

Yeu cau lam viec cua nguoi dung:

- Khong lam lai cac phan da test dat.
- Trien khai theo tung giai doan, cho nguoi dung test va phan hoi.
- Moi giai doan hoan thanh, ket qua test va thay doi phai cap nhat vao file thiet ke.
- Phan biet ro:
  - `Cap nhat ke hoach`: giu `Ma_CC`, khong tao dong `KH_Tau` moi; co the tao them dong bo tri cho khoang moi.
  - `Sua ke hoach`: sua tai cho dong da nhap, khong tao dong moi.
  - `Dieu chinh PT`: cat dong bo tri cu va tao dong `DIEU_CHINH` moi de giu lich su.
- Trao doi va huong dan bang tieng Viet.

## 2. Tinh Trang Git Va Workspace

- Commit `36ac513` da push thanh cong len `origin/main`.
- `HEAD` va `origin/main` da duoc xac nhan trung nhau sau khi push.
- Worktree con mot thay doi khong lien quan: `StartRepair.html` dang modified.
- Khong sua, stage, commit hoac huy thay doi `StartRepair.html` neu khong co yeu cau rieng cua nguoi dung.
- File handoff nay duoc tao sau commit `36ac513`, hien chua nam trong commit do.

## 3. Cac Giai Doan Da Hoan Thanh

### Giai doan 1 - Nen du lieu va danh muc

Da hoan thanh va da duoc nguoi dung test dat tu 30/07/2026:

- Sheet `KH_Tau`, `Bo_Tri_PT` va cac sheet danh muc KT_PT.
- Cau truc cot, sinh `Ma_CC`, sinh `Ma_BT`.
- Doc/ghi qua `KTPT_DataSource.js`.
- Kiem tra nhom PT, danh sach `Ma_PT`, trung lich `DEDICATED/SHARED`.
- Danh muc cau cang, loai hang, loai bo tri, nhom PT khai thac.

### Giai doan 2 - Nhap, cap nhat, sua va dieu chinh ke hoach

Phan tao moi/cap nhat ke hoach da duoc nguoi dung test dat den ngay 10/08/2026:

- Hai modal lon: thong tin ke hoach va bo tri phuong tien.
- Tao ke hoach TAU/BAI/KHAC.
- Cap nhat tau tu `Ke hoach ngay hom qua`, giu `Ma_CC`, khong sinh dong `KH_Tau` moi.
- Nap lai `Ma_PT`, nhu cau va ghi chu tu bo tri gan nhat.
- `TGBD/TGKT` theo khoang thoi gian, gioi han theo thoi gian tau o cau.
- Danh sach chon chi hien PT dang hoat dong; cho phep nhap bo sung PT dang sua chua du kien hoan thanh.
- Tieu de modal va thong bao da duoc dat dung theo ngu canh.

Code moi cho `Sua/dieu chinh ke hoach` da hoan thanh, nhung chua duoc nguoi dung test nghiep vu thanh cong tren Apps Script:

- Nut `Sua/dieu chinh ke hoach` va modal loc du lieu.
- Sua tai cho `KH_Tau`, giu `Ma_CC`, khong tao dong moi.
- Sua tai cho `Bo_Tri_PT`, giu `Ma_BT`, khong tao dong moi.
- Huy logic bang `Trang_Thai_Dong = HUY`, khong xoa vat ly.
- Dieu chinh PT: cat dong cu, chuyen thanh `HET_HIEU_LUC`, tao dong `DIEU_CHINH` moi.
- Rut PT, bo sung PT, thay doi nhu cau.
- Chuyen PT sang `Ma_BT` noi nhan: cat ca hai dong cu, tao hai dong moi va gan `Ma_BT_Lien_Quan` hai chieu.
- Kiem tra trung lich da sua de thay ca dong bat dau truoc khoang xet nhung van con giao thoi gian.

## 4. Loi Tich Hop Gan Nhat Va Cach Xu Ly

Ket qua test gan nhat cua nguoi dung:

```text
Khong tai duoc du lieu: Ham Server-side khong ton tai: KTPT_getPlanManagementData
```

Chan doan:

- Giao dien `KTPT_Plan.html` moi da xuat hien tren web app.
- Server Apps Script dang chay chua co cung phien ban `KTPT_PlanService.js`.
- Day la loi client/server khong dong bo, khong phai loi cu phap cua ham local.
- Test Node truoc do chi kiem tra thuat toan mo phong, nen ket qua `OK` khong chung minh code da duoc push/deploy len Apps Script.

Da bo sung de ngan loi lap lai:

- `KTPT_getPlanInitData` tra:
  - `serverVersion = KTPT_PHASE2_20260810`
  - `serverCapabilities.planManagement = true`
- `KTPT_Plan.html` kiem tra capability truoc khi goi ham quan ly.
- Neu server cu, modal se bao can dong bo server thay vi goi ham khong ton tai.
- Them test hop dong client-server: `tests/ktpt_contract.test.js`.
- Them `.claspignore`; thu muc `tests` va tai lieu local khong duoc push len Apps Script.

Quan trong: GitHub da duoc dong bo, nhung chua co xac nhan `clasp push`/Apps Script project da duoc cap nhat sau commit `36ac513`.

## 5. File Chinh Cua Module

- `KTPT_Config.js`: sheet, cot, enum va cau hinh.
- `KTPT_DataSource.js`: doc/ghi, archive, tach `Ma_PT`, kiem tra giao thoi gian.
- `KTPT_CodeGen.js`: sinh `Ma_CC`, `Ma_BT`.
- `KTPT_PlanService.js`: tao/cap nhat/sua ke hoach va du lieu modal.
- `KTPT_AllocationService.js`: sua, huy, rut/bo sung/chuyen PT.
- `KTPT_Plan.html`: giao dien ke hoach va modal sua/dieu chinh.
- `KTPT_ImportService.js`: hien moi la khung Giai doan 3.
- `KTPT_ReportService.js`, `KTPT_Report.html`: hien moi la khung Giai doan 4-5.
- `KTPT_MasterDataService.js`, `KTPT_MasterData.html`: danh muc nen da co, CRUD day du van can doi chieu thiet ke neu trien khai tiep.

Luu y ky thuat:

- `KTPT_PlanService.js` co nhieu ham override trung ten do qua trinh dieu chinh lap lai; Apps Script dung khai bao sau cung.
- Khong nen refactor lon cac override trong luc Giai doan 2 dang cho test, tru khi co test hoi quy day du va nguoi dung dong y.

## 6. Cac Ham Server Moi Can Co Tren Apps Script

```text
KTPT_getPlanInitData
KTPT_getPlanManagementData
KTPT_updateTauPlan
KTPT_updateBoTriPlan
KTPT_adjustAllocation
KTPT_cancelBoTriPlan
```

Test hop dong local se that bai neu mot trong cac ham tren khong o pham vi global.

## 7. Lenh Kiem Tra Local Bat Buoc

Chay tai workspace root:

```powershell
node --check KTPT_AllocationService.js
node --check KTPT_DataSource.js
node --check KTPT_PlanService.js
node tests/ktpt_allocation.test.js
node tests/ktpt_contract.test.js
clasp.cmd status
```

Ket qua gan nhat:

```text
KTPT allocation tests: OK
KTPT client-server contract tests: OK
KTPT_Plan.html script: OK
```

`clasp.cmd status` phai hien `tests\` trong `Untracked files`, khong nam trong `Tracked files`.

## 8. Cach Dong Bo Apps Script Truoc Khi Test Lai

Neu dung `clasp`:

```powershell
clasp.cmd status
clasp.cmd push
```

Khong chay `clasp pull` khi worktree dang co thay doi chua commit, vi co the ghi de file local.

Neu cap nhat thu cong trong Apps Script editor, phai cap nhat cung luc:

- `KTPT_Plan.html`
- `KTPT_PlanService.js`
- `KTPT_AllocationService.js`
- `KTPT_DataSource.js`

Sau khi dong bo:

- Mo URL `/dev`.
- Nhan `Ctrl + F5`.
- Neu dung `/exec`, co the can tao/cap nhat deployment version.

## 9. Huong Dan Test Giai Doan 2

1. Mo `Sua/dieu chinh ke hoach`.
   - Phai hien hai bang `Ke hoach tau` va `Bo tri phuong tien`.
   - Khong duoc bao thieu `KTPT_getPlanManagementData`.
2. Sua mot tau:
   - Ghi lai so dong `KH_Tau`.
   - Click `Ma_CC`, sua ghi chu, luu.
   - `Ma_CC` va so dong phai giu nguyen.
3. Sua mot bo tri:
   - Click `Ma_BT`, chon `Sua du lieu da nhap`.
   - Sua ghi chu/nhu cau.
   - `Ma_BT` va so dong phai giu nguyen.
4. Dieu chinh PT:
   - Chon thoi diem nam trong `[TGBD, TGKT]`.
   - Rut/bo sung PT va chon ly do.
   - Dong cu bi cat va thanh `HET_HIEU_LUC`; dong moi la `DIEU_CHINH`, co `Ma_BT_Goc`.
5. Huy dong:
   - Dong van ton tai, `Trang_Thai_Dong = HUY`.
6. Chuyen PT:
   - Chon `Ma_BT` noi nhan dang hieu luc va giao thoi gian.
   - Hai dong cu bi cat, hai dong moi co `Ma_BT_Lien_Quan` hai chieu.

Cap nhat ket qua test vao muc moi trong `THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md`.

## 10. Cong Viec Tiep Theo

Thu tu de nghi:

1. Dong bo Apps Script va hoan tat test Giai doan 2 o muc 9.
2. Sua cac loi nghiep vu phat sinh; khong chuyen giai doan neu lich su dieu chinh chua dung.
3. Khi nguoi dung xac nhan Giai doan 2 dat:
   - Giai doan 3: file mau/import, validate, preview, loi theo dong, xac nhan ghi.
   - Giai doan 4: bo loc va ba bao cao nen tang.
   - Giai doan 5: nang suat, PT-gio, anh huong sua chua, tach TAN/TEU.
   - Giai doan 6: kiem thu hoi quy theo danh sach trong muc 21 cua file thiet ke.
4. Quan ly danh muc hien van la giao dien nen; neu trien khai CRUD, phai kiem tra lien ket truoc khi cho xoa.

Khong duoc ghi de du lieu lich su khi dieu chinh. Bao cao sau nay phai bo qua dong `HUY`, van tinh khoang lich su cua dong `HET_HIEU_LUC`, va chi tinh `PHAN_CONG`/`DIEU_CHINH` cho gio bo tri thuc te.

## 11. Skill Tai Su Dung

Da tao skill `develop-qlbt-tbi-ktpt` tai hai vi tri:

- Ban nguon trong project: `skills/develop-qlbt-tbi-ktpt`.
- Ban cai dat cho Codex: `C:\Users\LENOVO\.codex\skills\develop-qlbt-tbi-ktpt`.

Goi skill trong yeu cau moi bang:

```text
Use $develop-qlbt-tbi-ktpt to continue the KT_PT project from the current handoff.
```

Skill yeu cau doc file handoff va thiet ke truoc khi hanh dong, giu dung thu tu giai doan, chay thang kiem thu local/client-server/clasp/Apps Script, va cap nhat tai lieu sau moi moc.

## 12. Cap Nhat Moi Nhat Ngay 10/08/2026 - Phase 3 Ky Ke Hoach

- Da duoc nguoi dung phe duyet va da xuat code local cho cau truc ky ke hoach tai muc 31-33 cua file thiet ke.
- `Bo_Tri_PT`: them `Ma_KH_Ca`, `Thoi_Diem_Lap_KH`, `Ca_KH`, `Loai_Dieu_Chinh`; doi `Ngay` thanh `Ngay_Ca` va co migration/backfill tu dong.
- Luong quan ly hien co: sua thong tin ke hoach, sua bo tri tai cho, dieu chinh PT trong ca co lich su, huy dong, xoa vat ly ke hoach co modal xac nhan.
- Dieu chinh PT trong ca chi chon duoc sau `TG_BD`, nhung cho phep nhap muon sau khi ca ket thuc; server kiem tra lai dieu kien nay.
- UI tim theo ten tau/ngay cap/cau/ma, hien ten tau noi bat; noi nhan khi chuyen PT la danh sach co nhan de hieu, loc dung nhom va giao thoi gian.
- Da sua race khi mo modal quan ly trong luc init man hinh chinh chua xong.
- Test local/cau truc da dat; chua dong bo Apps Script va chua test Google Sheet that.
- Buoc tiep theo: xem `git diff`, chay lai toan bo test va `clasp status`; neu nguoi dung yeu cau dong bo thi push day du client/server, sau do test theo muc 33 cua file thiet ke.

## 13. File Mau Excel Ngay 11/08/2026

- Da tao `outputs/ktpt-template-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT.xlsx` bang artifact-tool.
- Workbook gom `HUONG_DAN`, `KIEM_TRA`, `NHAP_KE_HOACH`, `NHAP_BO_TRI_PT`, `DANH_MUC`, `VI_DU`.
- File chi phuc vu hai luong: `TAO_KE_HOACH_MOI` va `CAP_NHAT_KY_MOI`; khong import sua/xoa/huy/dieu chinh trong ca.
- `Ma_Dong_KH` la khoa lien ket cuc bo trong file; cac ma he thong `Ma_CC`, `Ma_KH_Ca`, `Ma_BT` do server sinh.
- Danh muc da snapshot tu `QLBT_TBI.xlsx`: 5 cau cang, 4 loai hang, 6 nhom PT, 53 PT, trong do 46 PT dang hoat dong.
- PT dang hoat dong co dropdown rieng; PT bo sung cho phep chon ca PT dang sua chua du kien san sang.
- Da kiem tra cong thuc va render 6 sheet. File mau chua kem code import; can nguoi dung duyet cau truc truoc khi trien khai upload/preview/ghi sheet.

## 14. Cap Nhat Ngay 11/08/2026 - Mau Compact Va Import Excel

- Nguoi dung da duyet mau gon; muc 35-36 trong file thiet ke thay the workbook nhieu sheet o muc 34.
- File mau cuoi cung co hai sheet nhap `KE_HOACH`, `BO_TRI_PT`; `DANH_MUC` la sheet ky thuat an.
- `KTPT_ImportService.js` da duoc trien khai doc `.xlsx` truc tiep bang `Utilities.unzip`, khong can Drive API.
- API moi: `KTPT_getImportTemplateInfo`, `KTPT_previewImportFile`, `KTPT_confirmImport`.
- Preview khong ghi sheet, validate lai danh muc va lich hien hanh, hien loi/canh bao theo dong. Token hop le song 10 phut; confirm validate lai truoc khi ghi.
- PT dang sua chua la canh bao; sai danh muc/nhom/thoi gian/trung lich nghiem ngat la loi.
- Dong PT trong file duoc gom theo STT ke hoach + nhom + TGBD/TGKT; danh sach ma ghi vao mot dong `Bo_Tri_PT`.
- `KY TIEP` giu `Ma_CC`, khong tao `KH_Tau`; tao ky `Bo_Tri_PT` moi.
- UI `KTPT_Plan.html` co nut va modal import, tat ca thong bao nam trong modal.
- `KTPT_PlanService.js` tra capability `fileImport` voi version `KTPT_PHASE3_IMPORT_20260811`.
- Test moi `tests/ktpt_import.test.js`; contract test da bao gom ba API import.
- Da xac nhan file xlsx cuoi an `DANH_MUC`, parser doc lai dung file thuc, toan bo test local dat va `clasp status` nhan `KTPT_ImportService.js` la file duoc theo doi.
- Chua push Apps Script/GitHub trong dot nay. Khi nguoi dung yeu cau dong bo, push day du cac file KTPT dang thay doi; khong ghi de thay doi khong lien quan trong `StartRepair.html`. Test tich hop theo muc 36 cua file thiet ke.

## 15. Sua File Excel Khong Mo Duoc Ngay 11/08/2026

- Ban xuat dau co `xl/workbook.xml` sai cu phap do script an `DANH_MUC` chen thuoc tinh sau dau `/` cua the tu dong; Excel tu choi mo.
- `outputs/ktpt-template-20260811/work/hide_catalog_sheet.ps1` da doi sang `System.Xml.XmlDocument`, khong con sua XML bang regex.
- Da tai xuat va thay the ca ban trong `outputs/ktpt-template-20260811` va ban tai nhanh o thu muc goc.
- File cuoi dat Microsoft Open XML Validator voi `0` loi; checksum hai ban trung nhau; parser import doc lai dat.
- Khi sua/xuat lai file mau, bat buoc chay Open XML Validator sau moi buoc hau xu ly metadata.

## 16. File Vi Du Tu PDF Va Quy Uoc Cot Ngay 11/08/2026

- Da tao `MAU_VI_DU_KH_03_08_2026.xlsx` tu ca dem ngay 03/08/2026 trong `KH_03-8-2026.pdf`: 4 ke hoach `MOI/TAU`, 13 dong bo tri.
- `STT KH` chi la khoa lien ket cuc bo trong file giua `KE_HOACH` va `BO_TRI_PT`; khong duoc ghi nhu `Ma_CC`, `Ma_KH_Ca` hay `Ma_BT`.
- `MOI` tao lan tau cap/cong viec moi; `KY TIEP` giu lan tau cap va `Ma_CC` da co, chi tao ky bo tri moi.
- `P/A khai thac` cua app chi nhan `TAU`, `BAI`, `KHAC`. Gia tri `PHUONG AN` chi tiet trong PDF duoc giu o ghi chu, khong dua truc tiep vao cot nay.
- Ma PT trong file la vi du tu danh muc; nhu cau lay theo PDF. `SL_XD` de trong; gio roi 18:00 la gia dinh co ghi chu cho cac dong PDF chi co ngay roi.
- Kiem tra cuoi: render deu `HOP LE`, parser import doc 4 ke hoach/13 dong, validate 0 loi/0 canh bao, Open XML Validator 0 loi va `DANH_MUC` an.
- Danh muc hien hanh chua co cau `T1`; chua tu y bo sung. Can thong nhat danh muc neu muon nhap dong PDF tai T1.

## 17. Mau Tau Nhieu Ngay Ngay 11/08/2026

- `SAN SANG` va `HOP LE` trong workbook la cong thuc kiem tra nhanh cua Excel, khong phai ket qua app ghi sau upload. Server bo qua cot ket qua nay va validate lai toan bo du lieu dau vao.
- Da tao chuoi ba file cho VIMC PIONEER o K12A, TG cap 09/08/2026 15:00, TG roi 10/08/2026 23:30:
  1. `MAU_TAU_NHIEU_NGAY_01_MOI_CA_DEM_09_08.xlsx`: `MOI`, ca dem 09/08, 18:00-06:00.
  2. `MAU_TAU_NHIEU_NGAY_02_KY_TIEP_CA_NGAY_10_08.xlsx`: `KY TIEP`, ca ngay 10/08, 06:00-18:00.
  3. `MAU_TAU_NHIEU_NGAY_03_KY_TIEP_CA_DEM_10_08.xlsx`: `KY TIEP`, ca dem 10/08, 18:00-23:30 theo gio tau roi.
- Chuoi minh hoa mot `Ma_CC` duoc giu qua nhieu ky; chi file 01 tao `KH_Tau`, file 02-03 tao ky/bo tri moi va thay doi PT theo ca.
- Moi file co 1 ke hoach, 6 dong PT gom thanh 4 nhom; parser/validator 0 loi, 0 canh bao; Open XML Validator 0 loi va `DANH_MUC` an.

## 18. Mau Nhap Thang V2 Ngay 11/08/2026

- Da xuat `outputs/ktpt-template-monthly-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT_THANG.xlsx`; chi co hai sheet nhap hien thi `KE_HOACH`, `BO_TRI_PT`; `DANH_MUC` la sheet ky thuat an.
- Mau V2 giu header app; chi thay `Ma_CC` bang `Mã kế hoạch` than thien. Mot ke hoach nhap mot lan, sau do chi them bo tri moi theo `Ngay_Ca` va `Ca_KH` cho den khi `HOAN_THANH`.
- `BO_TRI_PT` chi giu cot nghiep vu: `Mã kế hoạch`, `Ngay_Ca`, `Ca_KH`, `Nhom_PT`, `Ma_PT`, `Khu_Vuc`, `TG_BD`, `TG_KT`, `Nhu_Cau_Khai_Thac`, `Ghi_Chu`; khong dua cac ma/cot ky thuat tu sinh vao file.
- `TG_BD/TG_KT` la cong thuc goi y ca `NGAY` 06:00-18:00, ca `DEM` 18:00-06:00 hom sau, duoc gioi han theo `TG_CC/TG_RC` va cho phep nguoi dung ghi de.
- Da render hai sheet, scan cong thuc, an `DANH_MUC` va kiem tra Microsoft Open XML Validator: 0 loi.
- Chua sua ma app trong dot nay. Import contract hien tai van theo mau cu; sau khi nguoi dung duyet V2, can cap nhat `KTPT_ImportService.js` va UI/preview de doc header moi, anh xa `Mã kế hoạch`, suy ra `Loai_Bo_Tri` va validate lai danh muc/trang thai PT.

## 19. Import V2 Da Trien Khai Local Ngay 11/08/2026

- Nguoi dung da duyet va cho phep viet code. `KE_HOACH` V2 khong con `Nghiep_Vu`; app tu suy ra tao moi/tiep tuc.
- Them `Ma_Ke_Hoach`, `Trang_Thai_Ke_Hoach` vao `KH_Tau` va `Bo_Tri_PT`; khong dung `Ma_KH_Ca` lam mapping tong.
- `Mã kế hoạch` co the de trong: dung dung mot tau cung ten dang mo; khong co thi sinh `Ma_CC` moi va dung chinh ma do; nhieu tau dang mo cung ten thi preview chan va yeu cau nhap ma.
- Import mot tau nhieu ngay/ca chi tao mot `KH_Tau/Ma_CC`; moi `Ngay_Ca + Ca_KH` tao ky moi. Dong bo tri trung hoan toan duoc bo qua, khong ghi trung lich su.
- Gio `TG_BD/TG_KT` da sua duoc giu nguyen; ngoai `[TG_CC,TG_RC]` la loi, server khong ghi de.
- Preview chan ghi khi mapping sai/mat, ke hoach hoan thanh, nhieu tau trung ten, sai danh muc/PT/trang thai, gio sai hoac trung lich.
- File V2 da tai xuat tai `outputs/ktpt-template-monthly-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT_THANG.xlsx`; khong con cot Nghiep vu, Open XML Validator 0 loi.
- Test local dat: syntax tat ca KTPT JS, HTML script, allocation, codegen, import V2, client-server contract; parser doc dung file V2 that; `clasp status` dat.
- Chua push Apps Script va chua test Google Sheet that. Can dong bo `KTPT_Config.js`, `KTPT_PlanService.js`, `KTPT_ImportService.js`, `KTPT_Plan.html` cung luc; sau do test schema migration va so dong/ma tren sheet.

## 20. Luong Doc Ban Ke Hoach San Xuat Excel/PDF Ngay 11/08/2026

- Yeu cau moi cua nguoi dung thay the import truc tiep V2: app doc ban `Ke hoach san xuat`, hien preview, sau do mo hai modal hien co de nguoi dung kiem tra va luu. Preview tuyet doi khong ghi sheet.
- Nguon nhan `.xlsx` va `.pdf`. PDF duoc trich token/toa do tren client bang PDF.js; Excel duoc doc Open XML tren server.
- File nguon khong co `SL_XD`; modal bat buoc nguoi dung nhap san luong. Nhu cau nhom PT duoc gan san, `Ma_PT` de nguoi dung chon.
- Anh xa nhu cau:
  - Dau keo -> Xe Dau keo.
  - RTG -> Can cau RTG.
  - Xe nang -> Xe nang.
  - Chup rong + Chup hang -> Xe nang container.
  - GW + LB -> Can cau bo di dong.
  - QC -> Can cau Gantry/QC.
- Doi chieu lan cap bang `Ten_Tau` da chuan hoa + phan ngay `TG_CC`:
  - trung ca hai -> giu `Ma_CC`, cap nhat dong `KH_Tau` hien co neu nguoi dung sua/nhap `SL_XD`, tao ky bo tri moi;
  - khac ten hoac trung ten nhung khac ngay -> tao lan cap moi;
  - nhieu dong trung ca ten va ngay -> bao loi, khong tu doan.
- Da bo `Ma_Ke_Hoach`, `Trang_Thai_Ke_Hoach` khoi schema thu nghiem; `Ma_CC` la khoa noi bo cua lan cap.
- File da sua: `KTPT_Config.js`, `KTPT_PlanService.js`, `KTPT_ImportService.js`, `KTPT_Plan.html`, `tests/ktpt_import.test.js`, `tests/ktpt_pdf_actual.test.js`, `tests/ktpt_contract.test.js`, tai lieu thiet ke va handoff.
- Test ca 5 PDF that dat: `KH_01`, `KH_03`, `KH_04`, `KH_09`, `KH_10` doc dung 10, 8, 10, 6, 10 dong tau va nhan du hai ca. Test chi tiet `KH_10`: VIMC PIONEER co nhu cau 2 can cau bo di dong, 6 dau keo, 6 xe nang container va 4 RTG theo file.
- Parser Excel da test voi bo cuc ke hoach san xuat mo phong. Chua co file `.xlsx` nguon that; can test lai ngay khi nguoi dung cung cap.
- Chua `clasp push`, chua test Apps Script/Google Sheet that. Khi dong bo phai push cung luc bon file app tren va test theo muc 42 cua tai lieu thiet ke.

## 21. Sua Loi Test Luong File Va Chuan UI Ngay 11/08/2026

- `KTPT_Plan.html` co nut quay lai preview file, gan mac dinh `TG_BD/TG_KT` dung ca ngay/dem, to vang truong can kiem tra va to do truong sai.
- So `Ma_PT` tick/nhap bo sung khong duoc vuot `Nhu_Cau_Khai_Thac`; client chan som va server kiem tra lai.
- Da sua loi ghi do dang: ban cu them `KH_Tau` truoc khi build/validate het `Bo_Tri_PT`. Ban moi validate toan bo truoc, sau do goi `KTPT_commitPlanEntriesAtomic_`; neu ghi loi thi hoan tac dong vua them/cap nhat.
- Thong bao modal khong con sticky che form, font 13px, loi cuon modal ve dau. Quan ly ke hoach co menu chu khi click `Ma_CC/Ma_KH_Ca` va `Ma_BT`, dung pattern context menu cua bao cao.
- Skill moi `design-qlbt-tbi-ui`:
  - ban nguon: `skills/design-qlbt-tbi-ui`;
  - ban cai dat: `C:\Users\LENOVO\.codex\skills\design-qlbt-tbi-ui`.
- Test moi `tests/ktpt_plan_save.test.js`; import/contract test da bo sung cac quy tac tren. Can chay toan bo test va `clasp status` truoc khi dong bo.
- Chua `clasp push`, chua test Google Sheet that. Sau khi deploy, test loi thoi gian va xac nhan so dong `KH_Tau`, `Bo_Tri_PT` khong thay doi khi server bao loi.

## 22. Chuan Hoa UI Import/Tao Moi/Quan Ly Ngay 12/08/2026

- Nguoi dung xac nhan giao dien truoc chua ap dung dung mau `BreakdownReport.html`; quy tac moi duoc ghi tai muc 44 cua tai lieu thiet ke.
- `KTPT_Plan.html` da chuyen thong bao cua modal doc file, tao ke hoach, bo tri PT, quan ly va xoa len cung hang voi tieu de. Thong bao la chu mau 12px, khong con alert body nhieu dong.
- Preview file chi con bon the nho click de loc: `KH moi`, `KH tiep tuc`, `Canh bao`, `Loi khong xu ly`. Moi luc chi hien mot bang/nhom chi tiet; canh bao khong lap trong cot thao tac.
- Cac nut trong modal da thu gon ve font 13px/cao 34px. Modal tao moi va bo tri giu field highlight; modal quan ly dung context menu tren ma thay cho cum nut thao tac lap lai.
- Skill `design-qlbt-tbi-ui` da cap nhat tai ca project va `C:\Users\LENOVO\.codex\skills`; hai ban qua validator va checksum trung nhau.
- `tests/ktpt_contract.test.js` da co regression cho header message, bon the import, mot detail panel, nut gon va noi dung skill.
- Toan bo test local KTPT ngay 12/08/2026 dat. Chua `clasp push`; can dong bo `KTPT_Plan.html` cung cac service KTPT dang thay doi truoc khi test `/dev`.

## 23. Sua PDF, Ngay Ca Va Header Modal Ngay 12/08/2026

- Nguoi dung chot quy tac: thoi diem lap ke hoach ngay D + ca DEM -> Ngay_Ca D; ngay D + ca NGAY -> Ngay_Ca D+1.
- `KTPT_Plan.html` da dong bo `Thoi_Diem_Lap_KH -> Ngay_Ca -> TG_BD/TG_KT`; doi ca cung tinh lai ngay/khung gio, con sua Ngay_Ca thi tinh lai khung gio. Cac o gio van cho phep sua.
- Header nam modal da khoa ba cot ro rang, nen nut `x` khong con chay vao giua khi message an. Hint bo tri PT nam tren header, khong con dong body rieng.
- O file va nut doc file da cung hang; preview dung nhan `Nhap ke hoach`, ca hien ten ca + `dd/MM/yyyy`.
- Loi PDF duoc xac dinh la lech cot giua hai bo cuc Letter 792 pt va A4 ngang ~842 pt. `KTPT_ImportService.js` da tach hai bo ranh gioi.
- Test nam PDF that dat ca so dong va gia tri nghiep vu. KH_04 da xac nhan F.NAVIGATOR doc dung CONT, K12B, TAU/BAI, gio va nhu cau; KH_10 tiep tuc dat VIMC PIONEER.
- `tests/ktpt_import.test.js`, `tests/ktpt_pdf_actual.test.js`, `tests/ktpt_pdf_batch.test.js`, `tests/ktpt_contract.test.js` da co regression moi.
- `check_ktpt.ps1`, codegen, import, atomic save va `clasp status` dat. Chua clasp push/deploy va chua test UI/Google Sheet that.

## 24. Nguoi Dung Xac Nhan Import Va Audit UI Con Lai Ngay 12/08/2026

- Nguoi dung da test thanh cong luong import va xac nhan giao dien/logic sau muc 23 dung nhu yeu cau.
- Audit theo `design-qlbt-tbi-ui` cho thay `Tao ke hoach moi` da dat cac tieu chi chinh: header thong bao, nut gon, field review/invalid, dong bo ngay-ca-gio, khoa nut khi request va luu nguyen tu.
- `Quan ly ke hoach da nhap` da co header moi, loading state, context menu va modal xoa, nhung con bon viec UI:
  1. bo giay khoi ngay gio hien thi (`HH:mm:ss` -> `HH:mm`);
  2. map loi luu vao field invalid va xoa marker khi sua;
  3. disable/giai thich ngay trong menu neu `Dieu chinh PT trong ca` chua du dieu kien;
  4. xoa hoac danh dau ket qua cu khi lan tim kiem moi bi loi.
- Luot nay chi ra soat va cap nhat tai lieu, chua sua app. Contract, atomic-save, allocation test va `clasp.cmd status` dat.

## 25. Hoan Thien Hai Chuc Nang Theo Skill UI Ngay 12/08/2026

- Nguoi dung da duyet bon dieu chinh con lai cho `Tao ke hoach moi` va `Quan ly ke hoach da nhap`; ma da cap nhat trong `KTPT_Plan.html`.
- Ngay gio quan ly hien `dd/MM/yyyy HH:mm`; khong con giay.
- Form sua/bo tri/dieu chinh co validate client, to do truong sai, anh xa loi server ve truong lien quan va xoa marker khi nguoi dung sua lai.
- Context menu vo hieu hoa `Dieu chinh PT trong ca` neu chua bat dau hoac dong khong con `HIEU_LUC`, dong thoi hien ly do ngan trong menu.
- Moi lan tim kiem quan ly xoa bang/editor cu truoc request; request loi khong de lai du lieu cu.
- Them `tests/ktpt_ui.test.js`; mo rong `tests/ktpt_contract.test.js`. Cac test `allocation`, `contract`, `ui`, `plan_save`, `codegen`, `import`, kiem tra cu phap server/client va `git diff --check` deu dat.
- `check_ktpt.ps1` bi treo o `clasp status`; chua push/deploy Apps Script va chua test Google Sheet that. Khong dong cham/sua lai thay doi khong lien quan trong `StartRepair.html`.

## 26. Day Man Hinh Ke Hoach KT_PT Len Cao Ngay 12/08/2026

- Theo test giao dien cua nguoi dung, `KTPT_Plan.html` da them offset rieng cho `.ktpt-page`: desktop `-20px`, man hinh hep `-12px`.
- Khong sua `WebAppUI.html`/`content-area`, nen cac man hinh khac khong bi thay doi vi tri.
- Contract test khoa ca hai muc offset; script HTML, contract test va UI behavior test dat.
- Skill `design-qlbt-tbi-ui` tai project va ban cai dat chung da bo sung quy tac khoang trong dau trang; checksum hai ban trung nhau. `quick_validate.py` chua chay do Python thieu PyYAML.
- Chua `clasp push`/deploy va chua test truc quan thay doi nay tren Apps Script. `StartRepair.html` van la thay doi khong lien quan, khong duoc sua.

## 27. Bao Cao KT_PT Da Trien Khai Local Ngay 12/08/2026

- `KTPT_ReportService.js` khong con la placeholder; da co bon bao cao: dap ung khai thac, sua chua PT khi lam tau, PT khong bo tri vao tau va nang suat khai thac.
- Service dung bo loc ngay/loai/vi tri/nhom/Ma_PT, doc ca sheet hien hanh va archive, bo `HUY`, giu lich su `HET_HIEU_LUC`, dem Ma_PT duy nhat va tach san luong theo don vi.
- `KTPT_Report.html` da hoan thien theo `design-qlbt-tbi-ui`: view offset rieng, message cung hang tieu de, 4 the bao cao, KPI, bang responsive, ma click mo modal chi tiet va nut gon.
- Them `tests/ktpt_report.test.js`; mo rong `tests/ktpt_contract.test.js`; script `skills/develop-qlbt-tbi-ktpt/scripts/check_ktpt.ps1` va ban skill cai dat chung da bao gom ReportService/Report.html/report test.
- Kiem tra dat: `node --check`, script HTML, allocation test, report test, contract test va script tong `check_ktpt.ps1`. Cac test KTPT doc lap con lai (`codegen`, `import`, `plan_save`, `ui`) cung dat; hai test PDF batch/actual la harness nhan JSON qua stdin, khong chay truc tiep bang `node file`.
- Chua `clasp push`, chua deploy, chua test Apps Script/Google Sheet that. Buoc tiep theo: dong bo day du neu nguoi dung yeu cau, sau do test 4 bao cao tren `/dev` va doi chieu so lieu voi sheet.
- Bao toan `StartRepair.html`: day la thay doi khong lien quan, khong sua/khong hoan tac.

## 28. Toi Uu Tai Man Hinh Bao Cao Ngay 12/08/2026

- Phan hoi nguoi dung: click `Bao cao KT_PT` cham truoc ca khi chay bao cao.
- Nguyen nhan: API init cu goi toan bo `KTPT_getMasterDataInit`, doc 5 sheet danh muc; report chi dung 2 sheet.
- `KTPT_getReportInitData` da doi thanh API khong doc sheet. Them global API `KTPT_getReportFilterData`, chi doc `DM_PT` + `DM_CAU_CANG`, suy ra nhom PT va cache ket qua 1 gio theo sheet-version.
- `KTPT_Report.html` render 4 loai bao cao/bo loc co ban ngay, tai danh muc nen. Loi danh muc khong chan nguoi dung chay bao cao tong hop.
- Regression report xac nhan: init 0 sheet-read; cold filter load 2 sheet-read; warm filter load 0 sheet-read. Tat ca test KTPT doc lap va `check_ktpt.ps1` dat.
- Can dong bo cung luc `KTPT_ReportService.js` va `KTPT_Report.html`, sau do `Ctrl+F5` va do lai cam nhan lan mo dau/lan mo thu hai. Chua `clasp push`/deploy trong luot nay.
- Tiep tuc bao toan thay doi khong lien quan trong `StartRepair.html`.


## 30. Báo cáo KT_PT — cập nhật 12/08/2026

- `KTPT_Report.html`: đã thay 4 thẻ/bộ lọc cố định bằng ba trường chính và bộ lọc phụ động theo từng báo cáo. Đổi loại báo cáo xóa bộ lọc không liên quan; `Đặt lại` xóa ngày, loại, bộ lọc và kết quả.
- `KTPT_ReportService.js`: nhận bộ lọc `Ten_Tau` và `Cau_Cang` (vẫn tương thích `Cau_Cang_Khu_Vuc` cũ).
- Báo cáo 3 dùng riêng `Trang_Thai` và `Ghi_Chu`; có các trạng thái sẵn sàng, làm bãi, sửa chữa, tàu khác và công việc khác.
- Báo cáo 4 trả đúng một dòng cho mỗi `Ma_CC`; năng suất hiện tính `SL_XD / (TG_RC - TG_CC)`. Chưa loại được thời gian chờ vì schema chưa có nguồn dữ liệu thời gian chờ/làm hàng thực tế độc lập.
- Test: `tests/ktpt_report_ui.test.js`, `tests/ktpt_report.test.js`, `tests/ktpt_contract.test.js`.
- Trạng thái đồng bộ: thay đổi đang ở local; chưa `clasp push`, chưa push GitHub trong lượt này.

## 31. Chốt Báo cáo KT_PT A-G ngày 12/08/2026

- Đã sửa local KTPT_ReportService.js và KTPT_Report.html: giới hạn ngày client/server, filter động chọn nhiều, tàu theo kỳ, bỏ Cầu cảng, whitelist payload, BC3 loại PT từng làm tàu và chỉ ba trạng thái/cột chốt, BC4 một dòng/Ma_CC theo SL_XD/(TG_RC-TG_CC), tiêu đề kết quả dưới filter.
- Đã cập nhật tests/ktpt_report.test.js, tests/ktpt_report_ui.test.js, tests/ktpt_contract.test.js và thiết kế mục 52.
- Không clasp push, không GitHub push; còn phải test Apps Script/Google Sheet thật sau khi được yêu cầu đồng bộ.
## 32. Preview nhập tổng thời gian chờ tàu ngày 12/08/2026

- Đã tạo workbook mẫu tại outputs/ktpt-waiting-time-20260812/MAU_NHAP_TONG_THOI_GIAN_CHO_TAU.xlsx, sheet THOI_GIAN_CHO, khóa đối chiếu Tên tàu + Thời gian cập cầu; TG rời chỉ dùng rà soát.
- KTPT_Report.html chỉ hiện nút Nhập thời gian chờ khi chọn Năng suất khai thác tàu. Modal cho chọn .xlsx, đọc file, gọi server và hiển thị tổng dòng/khớp/cần kiểm tra cùng lỗi từng dòng.
- KTPT_ReportService.js có global endpoint KTPT_previewWaitingTimeImport: kiểm tra header/dữ liệu, phát hiện trùng trong file, đối chiếu KH_Tau và trả schema đề xuất. Endpoint chỉ preview, không ghi sheet.
- Schema đề xuất: KTPT_Thoi_Gian_Cho_Tau, khóa duy nhất Ten_Tau_Chuan_Hoa + TG_CC. Cần người dùng xác nhận schema và quy tắc khi import trùng/cập nhật trước khi thêm API lưu.
- Sau khi dữ liệu được xác nhận/lưu, công thức thiết kế là SL_XD / (TG_RC - TG_CC - Tong_Gio_Cho); thiếu bản ghi chờ coi là 0; không suy đoán chờ từ bố trí PT.
- Ghi nhận backlog card Số lượt tàu cập cầu, tổng giờ khai thác; tổng PT-giờ và sản lượng phải tách theo loại tàu/hàng/đơn vị.
- Test mới: tests/ktpt_waiting_time.test.js; contract/UI test được mở rộng. Chưa commit, chưa GitHub push, chưa clasp push, chưa ghi dữ liệu thật.

## 33. Sửa lỗi báo cáo chờ vô hạn ngày 12/08/2026

- Người dùng phản ánh nhập ngày/chọn báo cáo làm UI chờ liên tục và `Xem báo cáo` không xuất kết quả.
- Đã sửa `KTPT_Report.html`: chỉ tải tàu cho BC1/BC2/BC4, quản lý request-id, timeout tải tàu 20 giây, timeout báo cáo 60 giây, và giải phóng nút ở mọi nhánh lỗi. Nếu tải tàu lỗi, người dùng vẫn có thể chạy báo cáo tất cả tàu.
- Đã tối ưu `KTPT_ReportService.js`: context đọc sheet theo đúng loại báo cáo; năng suất bỏ các nguồn không dùng; giảm đọc archive tàu/bố trí ngoài tháng 1 nhưng vẫn giữ archive `NK_SC` cho sửa chữa dài ngày; response có `loadMs`.
- `WebAppUI.html` đổi cache prefix để không tái sử dụng HTML report cũ. Thêm `tests/ktpt_report_async.test.js`, cập nhật UI/contract test.
- Local test đạt; `clasp status` xác nhận ba file app liên quan được theo dõi. Chưa `clasp push`, chưa test `/dev`; cần đồng bộ `KTPT_Report.html`, `KTPT_ReportService.js`, `WebAppUI.html` cùng lúc trước khi người dùng test lại.
## 44. TG_CC tam lay theo Du kien lam ngay 13/08/2026

- Nguoi dung chot: uu tien ghi chu `xH Cap`; neu khong co, sao chep toan bo thoi diem `D kien lam` sang `TG_CC` nhu gia tri tam, khong suy doan tru 15-30 phut.
- `TG_CC` tam duoc dien san trong modal va nam trong `reviewFields` de to vang cho den khi nguoi dung xac nhan/sua. PDF va Excel dung chung normalization.
- Vi da co ngay cap tam, app co the phan loai moi/tiep tuc theo `Ten_Tau + ngay TG_CC`; neu ca `D kien lam` cung khong doc duoc thi van vao `CHUA_XAC_DINH`.
- Contract nguon tang `KTPT_SOURCE_PLAN_V5_20260813`, cache view tang `KTPT_IMPORT_V22`. Chua GitHub/clasp push trong thay doi nay.
- Local: 10 bo test KT_PT thuong, test 5 PDF that, test PDF chi tiet, syntax HTML/server, `git diff --check` va `clasp status` deu dat. Chua test `/dev`/Google Sheet that sau thay doi.
## 45. Sua loi transaction `getSheet is not defined` ngay 13/08/2026

- Test `/dev`: doc Excel/PDF thanh cong nhung bam luu bao `Khong luu du lieu vi giao dich bi loi: getSheet is not defined`.
- Nguyen nhan: `KTPT_commitPlanEntriesAtomic_` goi `getSheet(...)`, trong khi project chi cung cap `getSS()` va API `Spreadsheet.getSheetByName(...)`. Test cu mock toan bo transaction nen bo sot loi tich hop.
- Da doi transaction va ham xoa vat ly sang `getSS().getSheetByName(...)`, loai bo toan bo loi goi `getSheet` trong lop du lieu KT_PT; them regression chay truc tiep transaction, kiem tra ghi dong thoi KH_Tau/Bo_Tri_PT va rollback KH_Tau neu ghi Bo_Tri_PT that bai.
- Chua GitHub/clasp push; can dong bo `KTPT_DataSource.js` truoc khi test lai `/dev`.
## 46. Quay lai preview file sau khi luu tung tau ngay 13/08/2026

- Phan hoi tich hop: sau khi luu tu file, UI dong modal bo tri va quay ve trang Ke hoach KT_PT, lam nguoi dung phai doc lai file de nhap tau tiep theo.
- Luong moi giu nguyen `importPreview`: luu thanh cong tu file se dong modal bo tri, mo lai modal `Doc ban Ke hoach san xuat` tai dung tab dang xem va bao chon tau tiep theo. Nhap thu cong van quay ve trang chinh nhu cu.
- Dong vua luu duoc danh dau `Da nhap`, hien Ma_CC neu server tra ve va khoa nut nhap lai trong phien preview. Tieu de modal bo tri doi thanh `Bo tri phuong tien - <Ten tau>`.
- Cache view tang `KTPT_IMPORT_V23`. Chua GitHub/clasp push; can dong bo `KTPT_Plan.html` va `WebAppUI.html` cung luc.
- Syntax HTML, contract modal/import, UI behavior, parser import, transaction save, bo test tong KT_PT, `git diff --check` va `clasp status` deu dat local. Chua test `/dev` sau thay doi.

## 47. KH tiep tuc nap san du lieu va chong trung ngay 13/08/2026

- Preview nay doc ca `KH_Tau` va `Bo_Tri_PT`: ky trung `Ma_CC + Ngay_Ca + Ca_KH` (TAU, khong HUY) duoc gan `DA_NHAP`, loai khoi so the `KH tiep tuc` va khoa thao tac nhap.
- KH tiep tuc chua nhap lay nguyen thong tin tau tu `KH_Tau`, khong yeu cau xac nhan lai TG_CC/TG_RC/SL_XD; dong bo tri gan nhat truoc do duoc nap theo Nhom_PT, giu Ma_PT/nhu cau/ghi chu de nguoi dung chi sua phan thay doi.
- Payload import co `Source_Import`; `KTPT_commitPlanEntriesAtomic_` kiem tra lai khoa ky ben trong script lock truoc bat ky ghi nao, ngan ca truong hop preview cu hoac hai request dong thoi.
- Contract tang `KTPT_SOURCE_PLAN_V6_20260813`, cache view tang `KTPT_IMPORT_V24`. Test import, transaction/rollback/chong trung va contract UI da bo sung. Khong push GitHub/clasp trong luot nay.

## 48. Trung lich chi tiet, PT lich su va ca ngay ke tiep ngay 13/08/2026

- `KTPT_checkAllocationOverlap` chuan hoa Ma_PT va van chi coi hai bo tri trung khi khoang thoi gian giao nhau. Loi save nay neu ro Ma_PT + Ma_BT + tau/bai + khoang gio xung dot.
- Ghi chu lich su: ban dau `KTPT_checkEquipmentRepairOverlap` doi chieu NK_SC theo TG_BD/TG_KT. Quy tac nay da bi huy va thay the tai muc 49: moi ke hoach chi doi chieu NK_SC tai `Thoi_Diem_Lap_KH`.
- Sau khi luu ca DEM, UI tao san ca NGAY D+1 va sao chep bo tri ca dem; nguoi dung sua neu can hoac luu ngay. Kiem tra khong tao neu tau da roi truoc ca ngay hoac ky ngay da co. Ho tro ca import va nhap app.
- Transaction chong trung cho moi ky TAU, khong chi source import, theo Ma_CC + Ngay_Ca + Ca_KH. Server `KTPT_PLAN_TWO_SHIFT_20260813`, cache `KTPT_PLAN_V25`.
- Can test tich hop voi file ngay 01/08/2026 tren `/dev`, doi chieu Ma_BT neu co loi va xac nhan ca ngay D+1. Chua push GitHub/clasp.

## 49. Kha dung PT tai thoi diem lap ke hoach ngay 13/08/2026

- Quy tac chot ap dung cho moi ky, khong phan biet qua khu/hien tai/tuong lai: PT chi duoc doi chieu NK_SC tai `Thoi_Diem_Lap_KH`. Vi du lap luc 14:00 ngay 13/08 cho ca dem 13/08 va ca ngay 14/08 thi ca hai deu kiem tra PT tai 14:00 ngay 13/08.
- `TG_BD/TG_KT` khong tham gia kiem tra PT co sua chua; day la khoang lam viec trong tuong lai va chi dung de kiem tra trung lich bo tri. NK_SC bat dau sau thoi diem lap KH khong lam PT bien mat khoi danh sach va khong chan save.
- Danh sach PT trong modal goi `KTPT_getEquipmentAvailabilityForPlan` va dung cung ham `KTPT_checkEquipmentRepairOverlap` voi buoc save. PT thanh ly/chuyen don vi luon bi loai; trang thai sua chua hien tai khong duoc dung thay lich NK_SC tai moc lap KH.
- O import to vang da co gia tri duoc xem la xac nhan khi nguoi dung focus/click, khong bat buoc thay doi gia tri roi chon lai. O to vang con trong van bi validate required va bat buoc nhap.
- Server version `KTPT_PLAN_PLANNED_AT_AVAILABILITY_20260813`, cache `KTPT_PLAN_V27`. Da bo sung test ca dem/ca ngay tuong lai cung dung PLANNED_AT, loc danh sach PT va contract focus/click. Chua GitHub/clasp push.

## 50. Khoi phuc ngoai le Bo sung Ma_PT ngay 13/08/2026

- PT chon tu danh sach tu dong van phai san sang theo NK_SC tai `Thoi_Diem_Lap_KH`. PT nguoi dung chu dong nhap trong `Bo sung Ma_PT` la xac nhan nghiep vu rang PT dang sua se hoan thanh kip khai thac, nen bo qua rieng kiem tra NK_SC.
- PT bo sung khong bo qua cac kiem tra khac: ma phai ton tai, dung Nhom_PT, tong so ma khong vuot nhu cau va van bi chan neu trung lich bo tri voi Ma_BT khac.
- Them cot `Ma_PT_Bo_Sung` vao `Bo_Tri_PT` de luu dau vet ngoai le. Setup foundation tu them cot neu sheet hien huu chua co. Client giu truong nay qua save, ca dem -> ca ngay, ke hoach tiep tuc va nap lai bo tri cu.
- Server chi loai `Ma_PT_Bo_Sung` khoi candidate gui vao `KTPT_checkEquipmentRepairOverlap`; `Ma_PT` luu tren dong van gom day du PT thuong va PT bo sung. Server `KTPT_PLAN_SUPPLEMENTAL_PT_20260813`, cache `KTPT_PLAN_V28`. Chua GitHub/clasp push.

## 51. Chong trung cong viec cho xac nhan ngay 17/08/2026

- Phan hoi test app: danh sach `Thoi gian tau` hien hai dong giong nhau cho cung `Ma_CC`.
- Nguyen nhan: `KTPT_Plan.html` tai hai hang doi bang `Promise.all`; ca hai endpoint cung goi quet, nhung `KTPT_scanPendingConfirmations` chua dung script lock nen hai request co the cung chen mot khoa doi tuong.
- `KTPT_scanPendingConfirmations` da dung script lock; danh sach server gom duy nhat theo doi tuong cho ca `THOI_GIAN_TAU` va `DIEU_DONG_PT`.
- Neu sheet da co ban ghi trung tu truoc, `KTPT_upsertConfirmation_` cap nhat dong thoi moi ban sao. Nho do khi cong viec duoc xac nhan, ban sao con lai khong xuat hien lai.
- Luong TDR hien tai nam tai `Bao cao KT_PT` -> chon loai `Nang suat khai thac tau` -> nut `Xac nhan TDR`; chua dat trong modal `Cong viec cho xac nhan`.
- Bo sung regression trong `tests/ktpt_confirmation.test.js`. Chua clasp push/deploy trong luot sua local nay.

## 52. Hoan tat nhom diem yeu ban dau ngay 20/08/2026

- Bao mat server: cac API nghiep vu quan trong da kiem tra phien/vai tro; cac primitive doc/ghi sheet, cache va audit da doi thanh ham private (`_`) de client khong goi truc tiep.
- Trigger: email ngay/tuan/thang, auto import checklist va auto archive xac minh `triggerUid` voi trigger da dang ky; cac luong chay thu cong cua Quan ly dung handler private rieng.
- An toan du lieu: cac nghiep vu ghi nhieu sheet co transaction/rollback; cap nhat theo dong doi chieu lai ma ban ghi; checklist nghi thay dong ho bat buoc Quan ly xac nhan.
- Kiem thu: them `tests/security_stage9.test.js`; 23 bo test thuong dat. Hai harness PDF actual/batch can JSON fixture qua stdin nen khong tinh vao lenh test truc tiep.
- Khong thay doi cong thuc, ket qua bao cao hoac logic nghiep vu KT_PT. Cac tham chieu chung trong KT_PT chi doi ten helper noi bo tuong ung.
- Manifest van giu dang nhap MaNV va `ANYONE_ANONYMOUS` theo quyet dinh nghiep vu truoc do; neu can xac thuc danh tinh manh bang tai khoan Google/domain thi phai thong nhat rieng truoc khi doi deployment.
- Da doi chieu Apps Script online: cac file loi trung SHA-256 voi local; deployment `/dev` o `@HEAD` nhan ma hien tai. Da commit va push GitHub `main` tai moc `8ab9925`.
- Khong tao deployment production moi; deployment `/exec` dang o version 526 van giu nguyen. File Excel mau, `outputs/`, `skills/` va `tmp/` khong dua vao commit/App Script.

## 53. Xuat file Bao cao Nhom hu hong va ra soat Hieu suat tong hop ngay 20/08/2026

- `DamageGroupReport.html` them nut `Xuat file`, chi hien sau khi tao bao cao co du lieu. Neu thay bo loc, nut an den khi tao lai de khong xuat nham ket qua cu.
- `exportDamageGroupReport` tinh lai du lieu tu bo loc o server, yeu cau phien Quan ly, tra CSV UTF-8 cho helper chung tai CSV/XLSX. File gom thong tin ky/bo loc, bang tong hop theo mode dang xem va danh sach phieu chi tiet.
- Chi tiet bao cao bo sung `Ten PT` va `Ten hu hong` cho file xuat; khong doi bo loc, so dem, cong thuc hoac du lieu sheet.
- Ra soat `Bao cao hieu suat tong hop`: chua sua cong thuc. Can xin y kien truoc neu doi cach danh gia hien chi dua vao chenh lech MTTR; co the nang cap rieng de dong nhat gia tri N/A giua man hinh/file xuat, chuan hoa modal/canh bao va escape du lieu hien thi.
- Kiem tra local: syntax server/HTML, test export dong, contract/auth/report UI va 23/23 bo test thuong dat.
- Cache view tang server `v16`, client `V43`; da `clasp push` len Apps Script `/dev`. Can nghiem thu nut xuat XLSX/CSV tren trinh duyet voi tung mode bao cao.
## 92. Cắt KT_PT khỏi QLBT_TBI và tạo project riêng ngày 30/08/2026

- Đã tạo Apps Script KT_PT riêng `1DmE6-gYvKNvWLS7SoHjbOknl4Xgp4uDGM4cMuMUyAed2cg3moDlYpmq0`, gắn với Google Sheet dữ liệu riêng `1-sXqO3iKStzo69ZXIjQib9VTodawIg6zVd62UQgcL1A`.
- App độc lập đọc tham chiếu QLBT_TBI bằng ID `1JaVQvyMH1NJLxsiGpbKW8cl3cUyP-3A5AVMi7DiPjuo`; chỉ các sheet KT_PT mới được ghi vào file riêng.
- `KTPT_StandaloneSetup.js` sao chép một lần toàn bộ sheet KT_PT hiện có và archive theo năm; nếu sheet đích đã tồn tại thì giữ nguyên, không ghi đè.
- QLBT_TBI đã bỏ nhóm menu KT_PT, view/RPC KT_PT, thẻ `Tàu đang khai thác`, đọc `KH_Tau` của Dashboard và trigger KTPT trong backup/recovery.
- `.claspignore` QLBT_TBI loại `KTPT_*.js` và `KTPT_*.html`. Các file KTPT gốc đã được xóa khỏi repository local; app độc lập nằm tại thư mục ngang cấp `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`.
- Chưa xóa sheet KT_PT khỏi file QLBT_TBI; phải đối chiếu số dòng/khóa chính ở file mới trước. Chưa commit/GitHub push.
- Đã push QLBT_TBI: Apps Script online còn 54 file và 0 file `KTPT_*`; menu/RPC/thẻ tàu không còn trong source online. Đã mở `/dev` để chạy dọn trigger cũ một lần.
- Đã push 19 file và tạo hai deployment cho app KTPT riêng. Chủ app mới `tailieucogioi@gmail.com` cũng là chủ file QLBT_TBI nên nguồn tham chiếu có quyền đọc; cấu hình đã sửa đúng parent ID của QLBT_TBI.
- Chưa chuyển dữ liệu vì tài khoản đang dùng `tailieukythuat.tt@gmail.com` chưa được chia sẻ file KTPT mới. Không tự thay đổi quyền chia sẻ; cần người dùng xác nhận cấp Editor file KTPT mới cho tài khoản này, không gửi email thông báo, rồi mở app để chạy migration.
