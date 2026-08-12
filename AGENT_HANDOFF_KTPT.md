# Agent Handoff - Module Khai Thac Va Bo Tri Phuong Tien

Cap nhat: 10/08/2026
Workspace: `D:\ĐỘI TBI\LẬP TRÌNH\Codex\03-08-2026(524)`
Repository: `https://github.com/tailieucogioi-dev/QLBT_TBI.git`
Branch: `main`
Commit KT_PT moi nhat: `36ac5135e523c1e56456c11d90717babdff76662`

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
