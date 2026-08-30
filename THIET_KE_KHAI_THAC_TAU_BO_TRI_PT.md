# Thiet Ke Chuc Nang Khai Thac Tau Va Bo Tri Phuong Tien

Tai lieu nay tong hop cac noi dung da thong nhat ve viec bo sung chuc nang cap nhat thoi gian tau cap/roi cau, bo tri phuong tien theo tau/bai/khac, va lap cac bao cao lien quan den dap ung khai thac, sua chua phuong tien, tinh trang phuong tien con lai va nang suat khai thac.

## 75. Xac nhan test dat truoc dot nang cap tiep theo (20/08/2026)

- Nguoi dung da test dat cac thay doi tai muc 73-74 tren app.
- `Loai_SC` trong `NK_SC` khong doi: van luu gia tri day du nhu `Dot xuat (Dang hoat dong)`. App chi rut gon nhan hien thi thanh `Dot xuat`, vi vay khong can sua du lieu cu va khong anh huong logic tinh toan/loc bao cao.
- Mốc nay duoc dong bo GitHub truoc khi thuc hien cac de xuat nang cap chuc nang con lai. GitHub va Apps Script la hai kenh dong bo doc lap; buoc nay khong tu dong push/deploy Apps Script.

## 74. Phan hoi test Dashboard va bao cao sua chua (18/08/2026)

- Test Apps Script bao `formatRepairTypeLabel is not defined` tai Bao cao thoi gian sua chua va Bao cao tinh trang PT. Nguyen nhan la view moi co the chay voi shell/helper cu do cache hoac dong bo file khong cung phien ban.
- Shell `WebAppUI` co formatter fallback; moi view dung alias noi bo va fallback ve gia tri goc neu helper chua san sang. Loi helper khong con chan tao bao cao.
- Modal chi tiet nhom hu hong dua nut `Quay lai danh sach nhom` len cung hang title; nut an o danh sach tong, hien khi xem chi tiet va nam truoc nut dong.
- Card `Tau dang khai thac` duoc chuyen thanh card ngoai cung ben phai. Khong doi cach dem, nguon KH_Tau hay logic KT_PT.
- Cache view tang V36. Test static UI, syntax va bo test KTPT dat local; can dong bo dong thoi WebAppUI, _Utils va cac view thay doi, sau do Ctrl+F5 test lai.

## 73. Dashboard tau dang khai thac (18/08/2026)

- Dashboard them card `Tau dang khai thac`; gia tri la so luot tau co thoi diem hien tai nam trong khoang `TG_CC hieu luc <= hien tai < TG_RC hieu luc`.
- Moc hieu luc dung quy tac san co: uu tien `TG_CC/TG_RC` thuc te, neu chua xac nhan thi fallback `TG_CC_Du_Kien/TG_RC_Du_Kien`.
- Click card mo modal chi tiet gom `Ten tau`, `Cau cang`, `Thoi gian cap cau`, `Thoi gian roi cau (du kien)`, `San luong xep do` kem don vi.
- Dashboard chi doc `KH_Tau`; khong doc/ghi `Bo_Tri_PT`, khong thay doi ke hoach, bo tri, cong thuc bao cao hoac du lieu sheet.
- Card `Hu hong nhieu nhat (30 ngay)` chi hien `Ma_PT: so lan`, khong hien Ten_PT.
- Dashboard cache co them version sheet `KH_Tau`, TTL van 90 giay. Thay doi da test cu phap va logic local; chua test Apps Script/Google Sheet that.

## 72. Xac nhan Terminal Departure Report va nang suat container (17/08/2026)

Muc nay thay the quy tac nang suat container theo TEU va luong nhap rieng tong thoi gian cho tai muc 51.3/53.

### 72.1. Du lieu bo sung trong KH_Tau

- `TG_Cont_Dau_Tien`: lay tu `Commenced discharge` (First cont).
- `TG_Cont_Cuoi_Cung`: lay tu `Completed loading` (Last cont).
- `TG_Cho_Hu_Hong_PT_Gio`: tong Stop 1 cua cac cau/PT trong Terminal Departure Report.
- `TG_Cho_Ly_Do_Khac_Gio`: tong Stop 2 + Stop 3 cua cac cau/PT.
- `SL_XD`: lay `Grand Total -> Total (conts)`; don vi container la `CONT`, tuong ung so moves, khong phai TEU.
- `TG_CC = ATB`, `TG_RC = ATD` sau khi nguoi dung xac nhan file.

Foundation setup chi them cac cot con thieu. Du lieu/danh muc Container hoac Cont co don vi cu `TEU` duoc chuyen sang `CONT`; TAN va cac loai hang khac khong bi thay doi.

### 72.2. Anh xa va thoi gian nhom cau

- Ma bat dau `GC` hoac `QC` thuoc `Can cau Gantry`.
- Ma bat dau `GW` hoac `LB` thuoc `Can cau bo di dong`.
- Moi nhom luu danh sach ma cau chung tren mot dong; thoi gian nhom la Start som nhat den End tre nhat trong file.
- File khong co GC/QC thi khong phat sinh/cap nhat nhom Gantry.
- Neu moi nhom khop dung mot dong bo tri, danh sach ma trung va khoang moi khong xung dot bo tri khac, xac nhan TDR cap nhat `TG_BD/TG_KT` tai cho.
- Neu khac danh sach ma, co nhieu dong nhom hoac khoang moi anh huong bo tri khac, app khong ghi de. Nguoi dung phai xac nhan dua nhom vao hang doi, sau do xu ly bang quy trinh `Dieu chinh PT`/`Chuyen PT` hien co; noi di/noi nhan va lich su phai cap nhat hai chieu, co rollback neu mot buoc loi.

### 72.3. Sau cong thuc nang suat

Dat:

- `T_CC_RC = (TG_RC - TG_CC)` theo gio.
- `T_CONT = (TG_Cont_Cuoi_Cung - TG_Cont_Dau_Tien)` theo gio.
- `CHO_HONG = TG_Cho_Hu_Hong_PT_Gio`.
- `CHO_TAT_CA = TG_Cho_Hu_Hong_PT_Gio + TG_Cho_Ly_Do_Khac_Gio`.

Bao cao tinh mot dong cho moi `Ma_CC`, don vi `moves/gio`:

1. `SL_XD / T_CC_RC`.
2. `SL_XD / (T_CC_RC - CHO_HONG)`.
3. `SL_XD / (T_CC_RC - CHO_TAT_CA)`.
4. `SL_XD / T_CONT`.
5. `SL_XD / (T_CONT - CHO_HONG)`.
6. `SL_XD / (T_CONT - CHO_TAT_CA)`.

Neu thieu mot trong hai moc cont, ba chi tieu theo `T_CONT` de trong va hien `Chua du thoi gian cont dau/cuoi`; khong fallback sang CC/RC. Neu mau so sau khi tru cho bang hoac nho hon 0, chi tieu de trong thay vi tra 0 hoac chia loi.

### 72.4. Luong giao dien

- Bo nut/modal `Nhap thoi gian cho` khoi Bao cao nang suat.
- Luong TDR nam trong `Cong viec cho xac nhan`, khong nam trong Bao cao nang suat. Bao cao chi doc cac gia tri da duoc xac nhan trong `KH_Tau`.
- Khi chon mot dong tau container, app hien nut `Doc Terminal Departure Report`; tau hang khac khong hien nut nay va van nhap CC/RC thu cong.
- `Ma_CC` cua dong dang chon la khoa doi chieu chinh. Ten tau duoc chap nhan khi khop chinh xac, khop viet tat co kiem soat (vi du `F.FREIGHTER` voi `FORTUNE FREIGHTER`) hoac co trong bang bi danh co dinh (hien co `DB MARINER` voi `BIEN DONG MARINER`). Ten khong khop thi chan doc/ghi.
- ATB duoc chap nhan neu cung ngay voi TG cap ke hoach, khong gioi han lech gio trong ngay. Neu khac ngay, chi chap nhan truong hop qua nua dem va chenh tuyet doi khong qua 3 gio. Khac ngay qua 3 gio thi chan; ATD khong dung de loai tru luot tau.
- Neu ATB hoac ATD khac phut so voi ke hoach, ban xem truoc phai hien gio ke hoach, gio TDR va do lech; nguoi dung phai tich xac nhan rieng truoc khi ghi. Server doc lai file va doi chieu lai quy tac khi xac nhan, khong tin trang thai client.
- File `.xlsx` luon gan voi `Ma_CC` dang chon, khong yeu cau chon lai khoang ngay/loai bao cao/tau. Modal xem truoc cac moc tau, san luong, thoi gian cho va bang doi chieu nhom cau; sau do bam `Xac nhan cap nhat`.
- Sau khi ghi thanh cong, dong thoi gian tau duoc tai lai; neu TDR co nhom cau khac ke hoach, tab Dieu dong PT cung duoc tai lai de hien cong viec moi.
- Neu co khac biet nhom cau, modal hien mau can kiem tra va bat buoc nguoi dung tich xac nhan. Xac nhan nay chi dua nhom vao cong viec cho dieu chinh, khong tu ghi de bo tri lien quan.

## 62. Khong an dong PDF/Excel khi thieu TG cap cau (13/08/2026)

- Phan hoi test: PDF `KH_03-8-2026.pdf` doc duoc 14 canh bao nhung KH moi/tiep tuc deu 0; Excel `12.8.xlsx` chi hien 2 dong co ghi chu `3H/4H Cap`, cac dong con lai bi an.
- Nguyen nhan: quy tac moi de trong `TG_CC` la dung, nhung `KTPT_importSourceMatch_` tra `CHUA_XAC_DINH`; UI chi loc `TAO_MOI`/`TIEP_TUC`, nen dong van ton tai va `canOpen=true` nhung khong co the nao hien no.
- Them the thu nam `Can bo sung`. Moi dong `CHUA_XAC_DINH` hien day du ten tau, cau, ca, phuong an, nhu cau PT va nut `Nhap ke hoach`. The nay duoc mo mac dinh neu co du lieu.
- Khi bam nut, modal dien tat ca truong doc duoc; `TG_CC`, `SL_XD` va cac truong thieu to vang. Sau khi nguoi dung nhap `TG_CC`, API doi chieu lai `Ten_Tau + ngay TG_CC` moi quyet dinh tao moi hay tiep tuc. Khong suy doan `TG_CC` tu `D kien lam`.
- Quy tac tren dung chung cho PDF va Excel. Contract `KTPT_SOURCE_PLAN_V4_20260813`; cache view tang `KTPT_IMPORT_V21` de `/dev` khong tai lai HTML cu.

## 61. Sua nhan dien header Excel co xuong dong (13/08/2026)

- Sau khi sua MIME ZIP, `/dev` giai nen duoc `12.8.xlsx` nhung bao khong tim thay dong ke hoach tau.
- Doi chieu file that `Sheet1!A1:V47` cho thay hai bang ca tai dong 6 va 31; cac nhan cot duoc luu trong mot o co xuong dong, vi du `DKIEN\nLAM`, `DKIEN\nROI`, `CAU\nBO`, `DAU\nKEO`.
- Parser cu chi tim fragment co dau cach nen khong tim thay hai cot D kien lam/roi va bo qua ca section. Ham `KTPT_importSourceHeaderText_` nay dua moi chuoi whitespace (xuong dong, tab, nhieu dau cach) ve mot dau cach truoc khi nhan dien cot.
- Regression Excel dung dung header mot o co xuong dong va vi tri cot A:V cua file that; contract nguon tang `KTPT_SOURCE_PLAN_V3_20260813`.

## 60. Sua loi Apps Script khong giai nen duoc XLSX (13/08/2026)

- Test tren `/dev` bao `ContentType phai thuoc loai application/zip` khi doc `12.8.xlsx`. File XLSX hop le la goi ZIP, nhung server da tao blob voi MIME Excel truoc khi goi `Utilities.unzip`.
- `KTPT_importReadXlsx_` nay tao blob tam bang `application/zip`; ten file va kiem tra duoi `.xlsx` van giu nguyen. Day la contract bat buoc cua `Utilities.unzip` tren Google Apps Script.
- Regression mo phong dung rang buoc MIME cua Apps Script, giai nen workbook Open XML toi thieu va kiem tra doc duoc o `Sheet1!A1`. Khong thay doi workflow preview, quy tac anh xa thoi gian hay ghi du lieu.

## 59. Chot quy tac doc file Ke hoach san xuat Excel/PDF (13/08/2026)

- Cot `D kien lam` la moc khoi dau lam hang de dien `TG_BD`, tuyet doi khong dung lam `TG_CC`.
- Cot `D kien roi` dien `TG_RC`. Neu nguon chi co ngay, app gan gio goi y theo ca, canh bao va to vang `TG_RC` de nguoi dung nhap gio chinh xac.
- `TG_CC` chi duoc nhan tu ghi chu co dang `3H Cap`, `3H30 Cap` hoac moc co kem ngay. Ca dem co gio cap sau nua dem thi tinh vao ngay ke tiep. Neu ghi chu khong co moc cap, de trong, canh bao va to vang `TG_CC`; khong tu suy doan tu `D kien lam`.
- Ghi chu `Thay <ten tau>` mo ta tau moi vao dung vi tri cau sau tau truoc roi. App giu nguyen ghi chu de doi chieu, khong hieu thanh dieu chinh/thay phuong tien.
- Nhan dien ke hoach noi tiep bang `Ten_Tau + ngay TG_CC`, bo qua phan gio. Khac ngay cap la luot tau moi; neu trung nhieu dong thi khong tu chon.
- Excel va PDF dung chung mot buoc chuan hoa nen phai ap dung cung cac quy tac tren. File chi dung de xem truoc va dien modal; nguoi dung kiem tra, bo sung du lieu thieu, nhap `SL_XD`, chon `Ma_PT`, sau do moi luu bang luong chuan. Khong ghi thang tu file.
- Contract parser nguon tang len `KTPT_SOURCE_PLAN_V2_20260813`; regression phai bao gom ghi chu co/khong co gio cap, TG roi chi co ngay, ca dem qua nua dem, ghi chu `Thay ...`, Excel/PDF va quy tac noi tiep theo ngay cap.

## 58. Chot bo cuc filter va modal chi tiet theo test giao dien (12/08/2026)

- Tren desktop, dong filter phu gom Ten tau, Nhom PT, Ma PT neu ap dung va cum nut nghiep vu. Label/control can theo dau hang; helper text khong duoc lam hai control chenh cao. Cum nut Xem bao cao/Dat lai cung hang voi Ten tau/Nhom PT.
- Khong hien panel huong dan `Nhap bo loc...` sau filter; trang chinh chi giu tieu de va khoi dieu kien.
- Modal chi tiet BC2/BC3 nam gan dau viewport, rong toi da 1500px; bang tu co gian de hien tron cac cot tren desktop, khong yeu cau thanh cuon ngang. Bo hoan toan cot/payload Ket qua SC.
- Click Ma_BT phai mo menu va giu menu hien cho den khi chon thao tac, click ngoai hoac Escape. Handler mo menu phai chan noi bot su kien de listener click ngoai khong dong menu ngay trong cung mot click.

## 57. Chi tiet sua chua va hoi quy dieu chinh PT (12/08/2026)

- Thong bao modal Bao cao phai dong nhat header trang chinh: chu nho nghieng, mau theo trang thai, khong alert nen xanh/khung lon. Header bat buoc title ben trai, message giua, dong ben phai.
- Chi tiet sua chua BC2/BC3 theo thu tu: Ma NK, HD_Truoc_SC, Ma HH, Mo ta hu hong, Bat dau SC, Hoan thanh SC, Ket qua SC, Thoi gian SC (gio).
- `Thoi_Gian_SC_Gio = (Ngay_Gio_HT - Ngay_Gio_BD) / 3600000`, lam tron hai chu so. Neu chua co `Ngay_Gio_HT` thi ca thoi gian hoan thanh va thoi gian SC de trong; khong lay cuoi ky bao cao lam gio hoan thanh gia.
- Chuc nang `Dieu chinh PT trong ca` nam trong `Sua / dieu chinh ke hoach da nhap`: click Ma_BT, chon dieu chinh, nhap thoi diem/ly do/PT rut-bo sung/nhu cau moi. Ly do hu hong thay the -> THAY_THE_PT; het nhu cau -> RUT_PT; dieu chuyen -> CHUYEN_PT; bo sung -> BO_SUNG_PT.
- Client va server phai chan dieu chinh rong: rut/thay/chuyen bat buoc co PT rut; bo sung/thay bat buoc co PT bo sung; PT rut phai thuoc dong hien tai. Luu thanh cong cat dong cu tai thoi diem dieu chinh, dat HET_HIEU_LUC, va tao dong DIEU_CHINH moi co Ma_BT_Goc.

## 56. Modal ket qua, dropdown da chon va chi tiet bo sung (12/08/2026)

- Quy tac nay thay the muc 52 ve vi tri ket qua: bam `Xem bao cao` mo modal lon gan toan man hinh; tieu de, ky ngay, dieu kien, KPI va bang nam trong modal. Bang cuon noi bo, khong keo dai trang chinh.
- `Ten tau` va `Nhom PT` la dropdown da chon thu gon. Danh sach chi xo khi click; ho tro Tat ca/mot/nhieu va dong lai khi click ngoai hoac Escape. `Ma PT` van chi hien khi chon dung mot Nhom PT.
- Bang `Sua chua PT khi lam tau` chi giu thong tin tong hop. Click ma mo chi tiet voi tieu de `Ten tau - Ma PT - Nhom PT`; noi dung bo sung gom Ma NK, Ma HH, Mo ta hu hong, ngay gio bat dau va ngay gio hoan thanh neu co.
- Bang `Phuong tien khong bo tri vao tau` mo chi tiet voi tieu de `Ma PT - Nhom PT`; hien cac phieu sua chua trong ky va chi tiet bo tri bai neu co. Cac truong chi tiet nay khong lap trong bang bao cao.
- Modal `Nang suat khai thac tau` tam giu cach hien chi tiet theo cac cot cua dong bao cao; se thiet ke lai khi co them noi dung bo sung du y nghia.
- Server tra `Repair_Details`/`Yard_Details` nhu du lieu an cua dong, khong them vao `columns`. Mo ta hu hong uu tien `NK_SC.Mo_Ta_HH`, sau do moi lay ten/mo ta danh muc `DM_HU_HONG`.

## 55. Rang buoc khoi tao doc lap cua Bao cao KT_PT (12/08/2026)

- View Bao cao phai tu dinh nghia moi helper client ma no su dung; khong phu thuoc ham cuc bo cua `KTPT_Plan.html` hoac view khac.
- Trinh tu khoi tao phai hoan tat `syncTypeFilters`; thao tac dong/reset modal trong buoc nay khong duoc nem loi neu modal chua tung mo.
- Moi thay doi client anh huong khoi tao Bao cao phai doi `VIEW_CACHE_PREFIX` de trang `/dev` khong tai HTML cu tu cache view.
- Regression phai kiem tra khong con loi goi helper chua dinh nghia va cac handler Loai bao cao/Xem bao cao van duoc gan.

## 1. Muc Tieu Chuc Nang

Chuc nang moi nham ket hop du lieu hien co cua chuong trinh quan ly sua chua phuong tien voi du lieu khai thac tau va bo tri phuong tien de tra loi cac cau hoi:

- Tinh trang phuong tien co dap ung du nhu cau khai thac khong?
- Cac phuong tien khi dua vao khai thac tau co phat sinh sua chua khong?
- Sua chua chiem bao nhieu thoi gian khai thac?
- Sua chua anh huong nhu the nao den nang suat khai thac?
- Tai cung mot thoi diem co nhieu tau, tong nhu cau phuong tien va kha nang dap ung nhu the nao?
- Cac phuong tien khong duoc bo tri lam tau dang hoat dong hay dang sua chua?

## 2. Sheet KH_Tau

Sheet `KH_Tau` dung de luu thong tin tau cap/roi cau.

### 2.1. Cau Truc Cot

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Ma_CC | Text | Co | Ma cap cau, duy nhat cho moi lan tau cap cau |
| Ten_Tau | Text | Co | Ten tau |
| Loai_Hang_Hoa | Text | Co | Vi du: Container, Cont, Sat thep, Tong hop |
| TG_CC | DateTime | Co | Thoi gian cap cau |
| TG_RC | DateTime | Co | Thoi gian roi cau |
| SL_XD | Number | Co | San luong xep do |
| Don_Vi_SL | Text | Co | TAN hoac TEU |
| Cau_Cang | Text | Co | Vi du: K12, K12A, K12B, K12C, T2 |
| Ghi_Chu | Text | Khong | Ghi chu bo sung |

Khong them cac cot `Trang_Thai`, `Ngay_Tao`, `Nguoi_Tao`, `Ngay_Cap_Nhat` trong giai doan nay.

### 2.2. Dinh Dang Thoi Gian

Thoi gian cap cau va roi cau hien thi/nhap theo dang:

```text
dd-mm-yyyy hh:mm:ss
```

Khi xu ly trong chuong trinh, du lieu can duoc chuan hoa thanh kieu Date/DateTime that cua Google Sheet de tinh toan chinh xac.

### 2.3. Don Vi San Luong

Cot `SL_XD` chi luu gia tri so.

Cot `Don_Vi_SL` luu don vi:

```text
TAN
TEU
```

Bao cao nang suat phai tach rieng TAN va TEU, khong cong chung.

## 3. Quy Dinh Ma Cap Cau Ma_CC

### 3.1. Cau Truc Ma

```text
[Ma_Cau]-[Ma_Hang]-[yymmdd]-[xx]
```

Vi du:

```text
T20-CT-260720-01
T2A-ST-260720-01
T2B-CT-260720-01
T2C-TH-260720-01
TT2-ST-260720-01
```

### 3.2. Y Nghia Thanh Phan

| Thanh phan | Do dai | Y nghia |
| --- | ---: | --- |
| Ma_Cau | 3 ky tu | Ma cau cang |
| Ma_Hang | 2 ky tu | Ma loai hang hoa |
| yymmdd | 6 ky tu | Ngay cap cau |
| xx | 2 ky tu | So thu tu trong cung Ma_Cau + Ma_Hang + ngay |

### 3.3. Quy Tac Ma Cau Cang

Ma cau cang co 3 ky tu, ky tu dau co dinh la `T`.

Nguyen tac tu dong theo ten cau cang:

- Neu ten cau cang co chieu dai nho hon 3: `T` + ten cau cang.
- Neu ten cau cang co chieu dai lon hon 3: `T` + 2 ky tu cuoi cua ten cau cang.
- Neu ten cau cang co chieu dai bang 3: `T` + ky tu cuoi ten cau cang + `0`.

Tuy nhien de tranh sai lech hoac trung ma, thong nhat co sheet danh muc quy doi ma cau cang.

## 4. Sheet DM_Cau_Cang

Sheet `DM_Cau_Cang` dung de luu bang quy doi cau cang.

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Cau_Cang | Text | Co | Ten cau cang |
| Ma_Cau | Text | Co | Ma cau cang dung trong Ma_CC |
| Ghi_Chu | Text | Khong | Ghi chu |

Vi du:

| Cau_Cang | Ma_Cau | Ghi_Chu |
| --- | --- | --- |
| K12 | T20 | |
| K12A | T2A | |
| K12B | T2B | |
| K12C | T2C | |
| T2 | TT2 | |

## 5. Sheet DM_Loai_Hang_Hoa

Sheet `DM_Loai_Hang_Hoa` dung de luu bang quy doi loai hang hoa.

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Loai_Hang_Hoa | Text | Co | Ten loai hang hoa |
| Ma_Hang | Text | Co | Ma hang hoa dung trong Ma_CC |
| Don_Vi_SL_Mac_Dinh | Text | Co | TAN hoac TEU |
| Ghi_Chu | Text | Khong | Ghi chu |

Vi du:

| Loai_Hang_Hoa | Ma_Hang | Don_Vi_SL_Mac_Dinh | Ghi_Chu |
| --- | --- | --- | --- |
| Container | CT | TEU | |
| Cont | CT | TEU | |
| Sat thep | ST | TAN | |
| Tong hop | TH | TAN | |

## 6. Sheet DM_Loai_Bo_Tri

Sheet `DM_Loai_Bo_Tri` dung de luu danh muc loai bo tri va ma rut gon dung trong `Ma_BT`.

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Loai_Bo_Tri | Text | Co | TAU, BAI, KHAC |
| Ma_Loai_BT | Text | Co | TA, BA, KH |
| Ten_Loai_Bo_Tri | Text | Co | Ten hien thi tren giao dien |
| Ghi_Chu | Text | Khong | Ghi chu |

Vi du:

| Loai_Bo_Tri | Ma_Loai_BT | Ten_Loai_Bo_Tri | Ghi_Chu |
| --- | --- | --- | --- |
| TAU | TA | Lam tau | |
| BAI | BA | Lam bai | |
| KHAC | KH | Cong viec khac | |

## 7. Sheet DM_Nhom_PT_KT

Sheet `DM_Nhom_PT_KT` dung de cau hinh cach phuong tien duoc chiem dung trong khai thac.

Ly do can sheet nay:

- Khong phai moi nhom PT deu chiem dung rieng cho mot tau.
- Mot so nhom PT tien phuong nhu can cau bo di dong, gantry/QC thuong gan truc tiep voi mot tau trong mot khoang thoi gian.
- Mot so nhom PT nhu RTG, xe nang container co the phuc vu chung cho nhieu tau vi hang container nam chung bai, kho phan tach rach roi theo tung tau.

### 7.1. Cau Truc Cot

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Nhom_PT | Text | Co | Ten nhom phuong tien |
| Kieu_Chiem_Dung | Text | Co | DEDICATED hoac SHARED |
| Kiem_Tra_Trung | Text | Co | STRICT, WARNING, ALLOW |
| Ghi_Chu | Text | Khong | Ghi chu |

### 7.2. Gia Tri Kieu_Chiem_Dung

| Kieu_Chiem_Dung | Y nghia |
| --- | --- |
| DEDICATED | PT gan rieng cho mot tau/bai/khu vuc trong mot khoang thoi gian |
| SHARED | PT co the phuc vu chung nhieu tau/bai/khu vuc trong cung khoang thoi gian |

### 7.3. Gia Tri Kiem_Tra_Trung

| Kiem_Tra_Trung | Y nghia |
| --- | --- |
| STRICT | Khong cho phep mot `Ma_PT` trung thoi gian o nhieu dong bo tri |
| WARNING | Cho phep trung sau khi canh bao va nguoi dung xac nhan |
| ALLOW | Cho phep trung thoi gian, khong can canh bao; bao cao phai tinh theo unique PT khi tong hop |

### 7.4. Vi Du Cau Hinh

| Nhom_PT | Kieu_Chiem_Dung | Kiem_Tra_Trung | Ghi_Chu |
| --- | --- | --- | --- |
| Can cau bo di dong | DEDICATED | STRICT | Phuong tien tien phuong, gan truc tiep voi tau |
| Can cau Gantry/QC | DEDICATED | STRICT | Phuong tien tien phuong, gan truc tiep voi tau |
| RTG | SHARED | ALLOW | Co the phuc vu chung nhieu tau do hang nam chung bai |
| Xe nang container | SHARED | ALLOW | Co the phuc vu chung nhieu tau/khu bai |
| Dau keo | SHARED | WARNING | Tuy cach quan ly thuc te |
| Xe nang | SHARED | WARNING | Tuy loai viec va khu vuc |

### 7.5. Nguyen Tac Kiem Tra Trung Bo Tri

Voi `Kieu_Chiem_Dung = DEDICATED`:

- Mot `Ma_PT` khong duoc xuat hien o 2 dong bo tri khac nhau co khoang thoi gian giao nhau.
- Neu muon chuyen PT sang tau/bai khac, phai dieu chinh dong cu truoc:

```text
TG_KT = thoi diem chuyen
Trang_Thai_Dong = HET_HIEU_LUC
```

Sau do tao dong moi cho noi nhan PT.

Voi `Kieu_Chiem_Dung = SHARED`:

- Cho phep cung `Ma_PT` xuat hien o nhieu tau/bai trong cung khoang thoi gian.
- Khi bao cao tong the, khong duoc cong trung nang luc PT.
- Bao cao tong hop phai tinh unique `Ma_PT` theo `Nhom_PT` va khoang thoi gian.

Quy tac theo `Kiem_Tra_Trung`:

- `STRICT`: khong cho luu neu trung thoi gian; nguoi dung phai dieu chinh/cat dong cu truoc.
- `WARNING`: phat hien trung thi hien canh bao, neu nguoi dung xac nhan van cho luu.
- `ALLOW`: cho luu trung, khong can canh bao.

Vi du canh bao voi `WARNING`:

```text
PT DK01 dang duoc bo tri o Tau A tu 08:00 den 18:00.
Ban van muon ghi bo tri nay cho Tau B khong?
```

Neu nguoi dung xac nhan, he thong van luu dong bo tri. Bao cao tong hop van phai xu ly theo unique PT neu nhom do la `SHARED`.

Vi du sai neu tinh cong don:

```text
Tau A dung RTG01,RTG02,RTG03,RTG04
Tau B dung RTG01,RTG02,RTG03,RTG04
Neu cong don tung tau: 4 + 4 = 8 RTG
Thuc te nguon luc: unique RTG = 4 RTG
```

Nguyen tac bao cao:

- Bao cao theo tung tau co the hien thi nhom RTG/xe nang container phuc vu chung.
- Bao cao tong the khai thac phai tinh unique PT doi voi nhom `SHARED`.
- Nang suat nhom `SHARED` can ghi chu la nang suat phan bo theo nguon luc dung chung.

## 8. Quy Tac So Thu Tu Ma_CC

So thu tu `xx` tang theo nhom:

```text
Ma_Cau + Ma_Hang + yymmdd
```

Vi du cung ngay 26/07/2026, tai cau K12, co 2 tau Container:

```text
T20-CT-260720-01
T20-CT-260720-02
```

Neu khac cau cang, khac loai hang hoa, hoac khac ngay thi so thu tu bat dau lai tu `01`.

## 9. Chinh Sua Ma_CC Sau Khi Da Sinh

Cho phep chinh sua cac thong tin co the lam thay doi `Ma_CC`, gom:

- `TG_CC`
- `Cau_Cang`
- `Loai_Hang_Hoa`

Neu `Ma_CC` da ton tai trong sheet `Bo_Tri_PT`, chuong trinh phai canh bao nguoi dung:

```text
Ma cap cau nay da co du lieu bo tri phuong tien.
Neu tiep tuc, he thong se cap nhat Ma_CC lien quan trong Bo_Tri_PT.
```

Neu nguoi dung xac nhan, chuong trinh cap nhat dong bo:

- `KH_Tau.Ma_CC`
- `Bo_Tri_PT.Ma_CC`

## 10. Sheet Bo_Tri_PT

Sheet `Bo_Tri_PT` dung de luu thong tin phuong tien duoc bo tri lam tau, lam bai hoac cong viec khac.

Luu y ve ke hoach hang ngay:

- Ke hoach lam tau duoc ghi vao `KH_Tau`.
- Ke hoach lam bai khong ghi vao `KH_Tau` vi khong co tau, khong co Ma_CC.
- Ke hoach lam bai duoc ghi vao `Bo_Tri_PT` voi `Loai_Bo_Tri = BAI`, co `Ngay`, `Khu_Vuc`, `TG_BD`, `TG_KT`, `Nhu_Cau_Khai_Thac`.
- Sau khi doi phuong tien thiet bi phan cong thuc te, cot `Ma_PT` se ghi cac phuong tien duoc bo tri.
- Neu moi nhap nhu cau khai thac nhung chua phan cong phuong tien, `Ma_PT` co the tam de trong; bao cao se xem day la nhu cau chua duoc phan cong.

### 10.1. Cau Truc Cot

| Cot | Kieu du lieu | Bat buoc | Ghi chu |
| --- | --- | --- | --- |
| Ma_BT | Text | Co | Ma bo tri |
| Ma_CC | Text | Tuy loai | Chi co khi `Loai_Bo_Tri = TAU` |
| Ngay | Date | Co | Ngay bo tri |
| Ma_PT | Text | Tuy giai doan | Co the nhap nhieu ma PT, cach nhau bang dau phay; co the tam trong neu moi nhap nhu cau va chua phan cong |
| Nhom_PT | Text | Co | Nhom phuong tien, co the tu lay tu danh muc PT |
| Loai_Bo_Tri | Text | Co | TAU, BAI, KHAC |
| Khu_Vuc | Text | Co | Cau cang, bai, kho, khu vuc lam viec |
| TG_BD | DateTime | Co | Thoi gian bat dau bo tri |
| TG_KT | DateTime | Co | Thoi gian ket thuc bo tri |
| Nhu_Cau_Khai_Thac | Number | Co | So phuong tien can theo ke hoach khai thac cua Ban khai thac |
| Loai_Dong | Text | Co | KE_HOACH, PHAN_CONG, DIEU_CHINH |
| Ma_BT_Goc | Text | Khong | Ma_BT goc neu dong nay la dong dieu chinh/thay the |
| Thoi_Diem_Dieu_Chinh | DateTime | Khong | Thoi diem phat sinh dieu chinh bo tri |
| Ly_Do_Dieu_Chinh | Text | Khong | HU_HONG_THAY_THE, HET_NHU_CAU, DIEU_CHUYEN_HO_TRO, BO_SUNG_DAP_UNG_NHU_CAU, DIEU_CHINH_NHU_CAU, KHAC |
| Ma_BT_Lien_Quan | Text | Khong | Ma_BT lien quan neu dieu chuyen/thay the phuong tien |
| Trang_Thai_Dong | Text | Co | HIEU_LUC, HET_HIEU_LUC, HUY |
| Ghi_Chu | Text | Khong | Ghi chu; voi BAI ghi `Ca: NGAY` hoac `Ca: DEM` |

### 10.2. Nguyen Tac Nhap Ma_PT

Mot dong `Bo_Tri_PT` co the co nhieu ma PT trong cot `Ma_PT`, cach nhau bang dau phay.

Vi du:

```text
GW01,GW05
```

Dieu kien:

- Cac ma PT trong cung mot dong phai cung `Nhom_PT`.
- Neu khac nhom PT thi phai tach thanh dong khac.

Vi du dung:

| Ma_CC | Ma_PT | Nhom_PT | Loai_Bo_Tri |
| --- | --- | --- | --- |
| T20-CT-260720-01 | GW01,GW05 | Can cau bo di dong | TAU |
| T20-CT-260720-01 | KO323,KO324 | Xe nang | TAU |

Vi du khong nen:

| Ma_PT | Nhom_PT |
| --- | --- |
| GW01,KO323 | Can cau bo di dong |

### 10.3. Nhu Cau Khai Thac

Cot `Nhu_Cau_Khai_Thac` la so phuong tien can cho dung nhom PT cua dong do.

Vi du:

| Ma_CC | Nhom_PT | Ma_PT | Nhu_Cau_Khai_Thac |
| --- | --- | --- | ---: |
| T20-CT-260720-01 | Can cau bo di dong | GW01,GW05 | 2 |
| T20-CT-260720-01 | Xe nang | KO323 | 3 |

Dong xe nang tren co:

```text
So_PT_Phan_Cong = 1
Nhu_Cau_Khai_Thac = 3
Chenh_Lech = -2
```

Nghia la thieu 2 xe nang so voi nhu cau khai thac.

### 10.4. Ke Hoach Lam Bai

Ke hoach lam bai phat sinh hang ngay tu Ban khai thac se ghi vao `Bo_Tri_PT`, khong ghi vao `KH_Tau`.

Ly do:

- `KH_Tau` chi quan ly tau cap/roi cau.
- Lam bai khong co `Ten_Tau`, `TG_CC`, `TG_RC`, `SL_XD` theo tau va khong co `Ma_CC`.
- `Bo_Tri_PT` da co du cac truong can thiet de ghi nhu cau va phan cong bai: `Ngay`, `Loai_Bo_Tri`, `Khu_Vuc`, `TG_BD`, `TG_KT`, `Nhu_Cau_Khai_Thac`, `Ma_PT`, `Nhom_PT`.

Quy trinh du kien:

1. Khi nhan ke hoach lam bai, nhap dong `Bo_Tri_PT` voi `Loai_Bo_Tri = BAI`.
2. Chon `Ngay`, `Ca`, `Khu_Vuc`, `Nhom_PT`, `Nhu_Cau_Khai_Thac`.
3. Chuong trinh tu quy doi ca thanh `TG_BD`, `TG_KT`.
4. Neu chua phan cong phuong tien, cot `Ma_PT` de trong.
5. Khi doi thiet bi bo tri xong, cap nhat `Ma_PT` bang danh sach phuong tien thuc te.

Bao cao dap ung nhu cau se so sanh:

```text
Nhu_Cau_Khai_Thac
So_PT_Phan_Cong thuc te trong Ma_PT
So_PT_Co_The_Huy_Dong
```

### 10.5. Bo Tri Theo Khoang Hieu Luc Va Dieu Chinh Trong Ca

Trong thuc te khai thac, phuong tien bo tri cho tau/bai co the thay doi trong qua trinh lam hang:

- Rut bot phuong tien ra khoi tau.
- Bo sung phuong tien vao tau.
- Chuyen phuong tien tu tau nay sang tau khac.
- Thay phuong tien do sua chua hoac yeu cau khai thac.

Vi vay `Bo_Tri_PT` khong chi luu mot dong co dinh cho ca tau/ca, ma can duoc hieu la luu theo tung khoang thoi gian hieu luc.

Nguyen tac:

- Moi dong `Bo_Tri_PT` dai dien cho mot nhom PT trong mot khoang `TG_BD` den `TG_KT`.
- Neu bo tri thay doi giua ca, tao dong dieu chinh moi voi `TG_BD` la thoi diem bat dau hieu luc moi.
- Dong cu duoc cap nhat `TG_KT` den thoi diem truoc khi dieu chinh va `Trang_Thai_Dong = HET_HIEU_LUC`.
- Dong moi co `Loai_Dong = DIEU_CHINH`, `Ma_BT_Goc` tro ve dong goc neu can truy vet.
- Bao cao tinh theo tung khoang thoi gian thuc te, khong chi tinh theo ke hoach ban dau.

Y nghia cac loai dong:

| Loai_Dong | Y nghia |
| --- | --- |
| KE_HOACH | Nhu cau theo ke hoach khai thac ban dau, co the chua co `Ma_PT` |
| PHAN_CONG | Phuong tien thuc te duoc doi thiet bi bo tri |
| DIEU_CHINH | Dieu chinh bo tri sau khi da phan cong/thuc hien |

Quy tac su dung:

- `KE_HOACH`: dung khi nhap nhu cau tu Ban khai thac, co the chua co danh sach PT thuc te.
- `PHAN_CONG`: dung khi doi phuong tien thiet bi da gan danh sach `Ma_PT` cu the cho nhu cau do.
- `DIEU_CHINH`: dung khi da co phan cong/thuc hien nhung phat sinh thay doi nhu rut bot, bo sung, thay the, chuyen sang tau/bai khac, hoac thay doi nhu cau chinh thuc.

Thong nhat cap nhat ngay 30/07/2026:

- Khong tao song song 2 dong `KE_HOACH` va `PHAN_CONG` cho cung mot nhu cau, cung `Ma_CC`/`Loai_Bo_Tri`, `Nhom_PT`, `TG_BD` - `TG_KT`.
- `KE_HOACH` chi la trang thai tam khi moi nhap nhu cau khai thac nhung chua gan danh sach `Ma_PT`.
- Khi doi PT-TB da phan cong ma PT cu the, dong `KE_HOACH` duoc cap nhat/chuyen thanh `PHAN_CONG`, giu lai `Nhu_Cau_Khai_Thac` tren chinh dong do.
- Dong `PHAN_CONG` vua chua nhu cau (`Nhu_Cau_Khai_Thac`), vua chua thuc te bo tri (`Ma_PT`).
- Bao cao thoi gian lam tau/thoi gian bo tri thuc te cua PT chi tinh cac dong `PHAN_CONG` va `DIEU_CHINH`.
- Dong `KE_HOACH` chi dung de so sanh nhu cau, canh bao chua phan cong, hoac bao cao thieu phuong tien khi den thoi diem xet van chua co `Ma_PT`.

Y nghia `Trang_Thai_Dong`:

| Trang_Thai_Dong | Y nghia |
| --- | --- |
| HIEU_LUC | Dong dang co hieu luc trong khoang thoi gian ghi nhan |
| HET_HIEU_LUC | Dong da duoc thay the/rut ngan boi mot dieu chinh moi |
| HUY | Dong bi huy, khong dua vao bao cao tinh toan |

Quy tac tinh bao cao:

- Dong `HIEU_LUC` duoc dua vao tinh bao cao trong khoang `TG_BD` - `TG_KT`.
- Dong `HET_HIEU_LUC` van duoc dua vao tinh bao cao cho khoang lich su `TG_BD` - `TG_KT` da duoc cat lai.
- Dong `HUY` khong dua vao bao cao.

Y nghia `Ly_Do_Dieu_Chinh`:

| Ly_Do_Dieu_Chinh | Khi su dung | Tac dong den nhu cau |
| --- | --- | --- |
| HU_HONG_THAY_THE | PT hu hong, rut ra va co the thay bang PT khac | Thuong giu nguyen `Nhu_Cau_Khai_Thac` |
| HET_NHU_CAU | Tau/bai khong con can du so PT ban dau | Co the giam `Nhu_Cau_Khai_Thac` theo nhu cau moi |
| DIEU_CHUYEN_HO_TRO | Rut PT de dieu sang tau/bai khac dang thieu | Thuong giu nguyen nhu cau noi bi rut neu nhu cau khai thac chua thay doi |
| BO_SUNG_DAP_UNG_NHU_CAU | Bo sung PT de dap ung nhu cau dang thieu | Thuong giu nguyen `Nhu_Cau_Khai_Thac` |
| DIEU_CHINH_NHU_CAU | Ban khai thac chinh thuc dieu chinh nhu cau | Cap nhat `Nhu_Cau_Khai_Thac` theo nhu cau moi |
| KHAC | Ly do khac | Ghi ro trong `Ghi_Chu` |

Luu y:

- `Nhu_Cau_Khai_Thac` la nhu cau khai thac, khong phai so PT thuc te dang co.
- So PT thuc te phan cong duoc tinh tu danh sach `Ma_PT`.
- Khi rut PT nhung nhu cau khai thac khong doi, `Nhu_Cau_Khai_Thac` giu nguyen de bao cao the hien thieu PT.
- Khi Ban khai thac chinh thuc giam nhu cau, dong moi duoc cap nhat `Nhu_Cau_Khai_Thac` theo nhu cau moi.
- `Ma_BT_Lien_Quan` dung de lien ket voi dong bo tri nhan PT/chuyen PT/thay the PT neu co.

Vi du tau container:

```text
Tau cap: 20/07/2026 08:00
Tau roi: 21/07/2026 18:30
```

Ke hoach/phan cong ca ngay 20/07:

```text
TG_BD = 20/07/2026 08:00
TG_KT = 20/07/2026 18:00
Nhom_PT = Can cau bo di dong
Nhu_Cau_Khai_Thac = 3
Ma_PT = GW01,GW02,GW03
```

Ca dem 20/07 ban dau:

```text
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 06:00
Nhom_PT = Can cau bo di dong
Nhu_Cau_Khai_Thac = 3
Ma_PT = GW01,GW02,GW03
```

Den 03:00 ngay 21/07 rut 1 can cau:

```text
Dong cu:
Ma_BT = BT-TA-260720-010
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 03:00
Ma_PT = GW01,GW02,GW03
Nhu_Cau_Khai_Thac = 3
Loai_Dong = PHAN_CONG
Trang_Thai_Dong = HET_HIEU_LUC
Ghi_Chu = Ca: DEM; hieu luc den 03:00 do rut GW03

Dong moi:
Ma_BT = BT-TA-260721-001
TG_BD = 21/07/2026 03:00
TG_KT = 21/07/2026 06:00
Ma_PT = GW01,GW02
Nhu_Cau_Khai_Thac = 3
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = BT-TA-260720-010
Thoi_Diem_Dieu_Chinh = 21/07/2026 03:00
Ly_Do_Dieu_Chinh = DIEU_CHUYEN_HO_TRO
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Rut GW03, nhu cau khai thac van la 3
```

Trong truong hop tren:

```text
18:00 - 03:00: Nhu cau = 3, Phan cong = 3, du
03:00 - 06:00: Nhu cau = 3, Phan cong = 2, thieu 1
```

Neu ly do rut la Ban khai thac chinh thuc giam nhu cau tu 3 xuong 2, dong moi se ghi:

```text
Nhu_Cau_Khai_Thac = 2
Ly_Do_Dieu_Chinh = HET_NHU_CAU
```

Khi do bao cao khong xem la thieu, vi nhu cau moi chi con 2.

### 10.6. Cac Truong Hop Rut/Bo Sung/Thay The Phuong Tien

#### 10.6.1. Rut PT do hu hong va thay PT khac

Vi du 03:00 `GW03` hu hong, thay bang `GW04`.

Dong cu bi cat:

```text
Ma_BT = BT-TA-260720-010
Ma_PT = GW01,GW02,GW03
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 03:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = PHAN_CONG
Trang_Thai_Dong = HET_HIEU_LUC
Ghi_Chu = GW03 hu hong luc 03:00
```

Dong moi sau khi thay the:

```text
Ma_BT = BT-TA-260721-001
Ma_PT = GW01,GW02,GW04
TG_BD = 21/07/2026 03:00
TG_KT = 21/07/2026 06:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = BT-TA-260720-010
Thoi_Diem_Dieu_Chinh = 21/07/2026 03:00
Ly_Do_Dieu_Chinh = HU_HONG_THAY_THE
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Rut GW03 hu hong, thay bang GW04
```

Tac dong:

- Nhu cau van la 3.
- Phan cong van la 3.
- Bao cao dap ung khai thac khong bao thieu sau 03:00.
- Phieu sua chua cua `GW03` van ghi trong `NK_SC`; bao cao sua chua se tinh anh huong theo khoang `GW03` thuc te co mat tren tau.

#### 10.6.2. Rut PT do het nhu cau khai thac

Vi du 03:00 tau khong con can 3 can cau, chi can 2 can cau.

Dong cu bi cat:

```text
Ma_BT = BT-TA-260720-010
Ma_PT = GW01,GW02,GW03
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 03:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = PHAN_CONG
Trang_Thai_Dong = HET_HIEU_LUC
Ghi_Chu = Ket thuc nhu cau 3 can cau luc 03:00
```

Dong moi:

```text
Ma_BT = BT-TA-260721-001
Ma_PT = GW01,GW02
TG_BD = 21/07/2026 03:00
TG_KT = 21/07/2026 06:00
Nhu_Cau_Khai_Thac = 2
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = BT-TA-260720-010
Thoi_Diem_Dieu_Chinh = 21/07/2026 03:00
Ly_Do_Dieu_Chinh = HET_NHU_CAU
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Giam nhu cau con 2 can cau
```

Tac dong:

- Sau 03:00 nhu cau moi la 2.
- Phan cong 2 PT la du.
- PT rut ra co the ranh hoac duoc tao dong bo tri moi neu dieu sang tau/bai khac.

#### 10.6.3. Rut PT do tau/bai khac thieu phuong tien

Vi du 03:00 rut `GW03` khoi tau A de chuyen sang tau B dang thieu.

Tai tau A, dong cu bi cat:

```text
Ma_BT = BT-TA-260720-010
Ma_CC = T20-CT-260720-01
Ma_PT = GW01,GW02,GW03
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 03:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = PHAN_CONG
Trang_Thai_Dong = HET_HIEU_LUC
```

Tai tau A, dong moi sau khi rut:

```text
Ma_BT = BT-TA-260721-001
Ma_CC = T20-CT-260720-01
Ma_PT = GW01,GW02
TG_BD = 21/07/2026 03:00
TG_KT = 21/07/2026 06:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = BT-TA-260720-010
Thoi_Diem_Dieu_Chinh = 21/07/2026 03:00
Ly_Do_Dieu_Chinh = DIEU_CHUYEN_HO_TRO
Ma_BT_Lien_Quan = BT-TA-260721-002
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Rut GW03 chuyen sang tau B
```

Tai tau B, tao dong bo tri nhan PT:

```text
Ma_BT = BT-TA-260721-002
Ma_CC = T2A-ST-260720-01
Ma_PT = GW03
TG_BD = 21/07/2026 03:00
TG_KT = theo khoang bo tri tau B
Nhu_Cau_Khai_Thac = theo nhu cau tau B
Loai_Dong = DIEU_CHINH
Thoi_Diem_Dieu_Chinh = 21/07/2026 03:00
Ly_Do_Dieu_Chinh = DIEU_CHUYEN_HO_TRO
Ma_BT_Lien_Quan = BT-TA-260721-001
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Nhan GW03 tu T20-CT-260720-01
```

Tac dong:

- Tau A sau 03:00 van co nhu cau 3 nhung chi con 2 PT, bao cao the hien thieu 1.
- Tau B co them `GW03` tu 03:00.
- PT `GW03` khong bi tinh la ranh trong khoang sau 03:00.

#### 10.6.4. Bo sung PT nhung khong rut PT nao

Vi du 04:30 bo sung `GW04`, tau tu 2 can cau len 3 can cau.

Dong dang hieu luc bi cat:

```text
Ma_BT = BT-TA-260721-001
Ma_PT = GW01,GW02
TG_BD = 21/07/2026 03:00
TG_KT = 21/07/2026 04:30
Nhu_Cau_Khai_Thac = 3
Loai_Dong = DIEU_CHINH
Trang_Thai_Dong = HET_HIEU_LUC
Ghi_Chu = Ket thuc do bo sung GW04 luc 04:30
```

Dong moi:

```text
Ma_BT = BT-TA-260721-003
Ma_PT = GW01,GW02,GW04
TG_BD = 21/07/2026 04:30
TG_KT = 21/07/2026 06:00
Nhu_Cau_Khai_Thac = 3
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = BT-TA-260720-010
Thoi_Diem_Dieu_Chinh = 21/07/2026 04:30
Ly_Do_Dieu_Chinh = BO_SUNG_DAP_UNG_NHU_CAU
Trang_Thai_Dong = HIEU_LUC
Ghi_Chu = Bo sung GW04, dap ung du 3 can cau
```

Tac dong:

```text
18:00 - 03:00: 3 PT * 9 gio = 27 gio-PT
03:00 - 04:30: 2 PT * 1,5 gio = 3 gio-PT
04:30 - 06:00: 3 PT * 1,5 gio = 4,5 gio-PT
Tong = 34,5 gio-PT
```

#### 10.6.5. Vi du rut tiep vao ca ngay 21/07

Ca ngay 21/07 ban dau:

```text
TG_BD = 21/07/2026 06:00
TG_KT = 21/07/2026 18:00
Nhom_PT = Can cau bo di dong
Nhu_Cau_Khai_Thac = 2
Ma_PT = GW01,GW02
```

Den 17:00 rut tiep, tau chi con 1 can cau den khi roi cau 18:30:

```text
Dong cu:
TG_BD = 21/07/2026 06:00
TG_KT = 21/07/2026 17:00
Ma_PT = GW01,GW02
Trang_Thai_Dong = HET_HIEU_LUC

Dong moi:
TG_BD = 21/07/2026 17:00
TG_KT = 21/07/2026 18:30
Ma_PT = GW01
Nhu_Cau_Khai_Thac = 2
Loai_Dong = DIEU_CHINH
Trang_Thai_Dong = HIEU_LUC
```

Cung nguyen tac nay ap dung cho RTG, xe nang container va cac nhom PT khac.

Tac dong den bao cao:

- Bao cao dap ung khai thac phai tinh theo tung khoang thoi gian, khong chi theo ca ban dau.
- Bao cao sua chua PT khi lam tau chi tinh PT thuc te co mat trong khoang hieu luc do.
- Bao cao PT con lai phai xem PT da bi rut/chuyen sang dau trong tung khoang.
- Bao cao nang suat theo nhom PT tinh `Gio_Bo_Tri_Nhom_PT` theo tong cac khoang hieu luc:

```text
Gio_Bo_Tri_Nhom_PT =
  tong(So_PT_Phan_Cong_Trong_Khoang * Thoi_Luong_Khoang)
```

### 10.7. Chot Cau Truc Sheet Bo_Tri_PT

Thong nhat cau truc sheet `Bo_Tri_PT` nhu sau:

```text
Ma_BT
Ma_CC
Ngay
Ma_PT
Nhom_PT
Loai_Bo_Tri
Khu_Vuc
TG_BD
TG_KT
Nhu_Cau_Khai_Thac
Loai_Dong
Ma_BT_Goc
Thoi_Diem_Dieu_Chinh
Ly_Do_Dieu_Chinh
Ma_BT_Lien_Quan
Trang_Thai_Dong
Ghi_Chu
```

Nguyen tac quan trong:

- Moi dong `Bo_Tri_PT` la mot nhom PT trong mot khoang thoi gian hieu luc.
- `Ma_PT` co the gom nhieu ma PT cung nhom, cach nhau bang dau phay.
- `Nhu_Cau_Khai_Thac` la nhu cau khai thac cua dong/khoang do, khong phai so PT thuc te.
- So PT thuc te duoc tinh tu danh sach `Ma_PT`.
- `KE_HOACH` chi dung khi dong chua co `Ma_PT`; khi da co `Ma_PT`, dong do phai la `PHAN_CONG` hoac `DIEU_CHINH`.
- Khong nhan doi du lieu bang cach tao dong `KE_HOACH` rieng neu dong `PHAN_CONG` da luu cung nhu cau va cung khoang thoi gian.
- Khi phuong tien thay doi trong ca, khong ghi de mat lich su; phai cat dong cu va tao dong moi.
- Dong `HET_HIEU_LUC` van duoc tinh bao cao cho khoang lich su `TG_BD` - `TG_KT` da cat lai.
- Dong `HUY` khong dua vao tinh bao cao.

### 10.8. Chuc Nang Dieu Chinh Phuong Tien

Chuc nang dieu chinh phuong tien nam trong man hinh `Ke hoạch KT_PT`, khong tach thanh chuc nang rieng.

Ly do:

- Dieu chinh PT la mot phan cua qua trinh theo doi ke hoach va bo tri thuc te trong ngay.
- Nguoi dung dang xem dong `Ma_BT` nao thi click vao dong do de dieu chinh.
- Cach nay giu duoc ngu canh tau/bai/ca/khu vuc/nhom PT, tranh nhap lai thong tin.

Luong thao tac:

1. Vao menu `KH-Khai thac & Bo tri PT`.
2. Chon chuc nang `Ke hoạch KT_PT`.
3. Loc theo ngay/ca/tau/bai/khu vuc.
4. He thong hien danh sach cac dong `Bo_Tri_PT`.
5. Click vao `Ma_BT`.
6. Mo modal chi tiet bo tri.
7. Chon thao tac:
   - Cap nhat phan cong.
   - Dieu chinh PT.
   - Huy dong bo tri.
8. Khi chon `Dieu chinh PT`, nhap cac thong tin:
   - Thoi diem dieu chinh.
   - Loai dieu chinh.
   - Ly do dieu chinh.
   - PT rut ra.
   - PT bo sung.
   - Nhu cau khai thac moi neu co.
   - Tau/bai/khu vuc nhan PT neu co.
   - Ghi chu.

Loai dieu chinh tren giao dien:

```text
Rut PT
Bo sung PT
Thay the PT
Chuyen PT sang tau/bai khac
Dieu chinh nhu cau
```

Ly do dieu chinh:

```text
HU_HONG_THAY_THE
HET_NHU_CAU
DIEU_CHUYEN_HO_TRO
BO_SUNG_DAP_UNG_NHU_CAU
DIEU_CHINH_NHU_CAU
KHAC
```

Khi xac nhan dieu chinh, he thong thuc hien:

1. Cat dong cu:

```text
TG_KT = Thoi_Diem_Dieu_Chinh
Trang_Thai_Dong = HET_HIEU_LUC
```

2. Tao dong moi:

```text
TG_BD = Thoi_Diem_Dieu_Chinh
TG_KT = TG_KT cu
Ma_PT = danh sach PT sau dieu chinh
Loai_Dong = DIEU_CHINH
Ma_BT_Goc = Ma_BT goc
Thoi_Diem_Dieu_Chinh = thoi diem dieu chinh
Ly_Do_Dieu_Chinh = ly do da chon
Trang_Thai_Dong = HIEU_LUC
```

3. Neu chuyen PT sang tau/bai khac:

- Tao them dong bo tri tai noi nhan PT.
- Gan `Ma_BT_Lien_Quan` giua dong bi rut va dong nhan PT.
- Bao cao se khong xem PT do la ranh trong khoang da chuyen di.

4. Neu huy dong bo tri:

```text
Trang_Thai_Dong = HUY
```

Dong `HUY` khong dua vao bao cao tinh toan.

## 11. Quy Dinh Ma Bo Tri Ma_BT

### 11.1. Cau Truc Ma

```text
BT-[Ma_Loai]-[yymmdd]-[STT]
```

Vi du:

```text
BT-TA-260720-001
BT-BA-260720-002
BT-KH-260720-003
```

### 11.2. Y Nghia Thanh Phan

| Thanh phan | Do dai | Y nghia |
| --- | ---: | --- |
| BT | 2 ky tu | Co dinh, nghia la bo tri |
| Ma_Loai | 2 ky tu | Loai bo tri |
| yymmdd | 6 ky tu | Ngay bo tri |
| STT | 3 ky tu | So thu tu trong ngay |

Tong do dai co dinh:

```text
BT-TA-260720-001 = 16 ky tu
```

### 11.3. Bang Quy Doi Loai Bo Tri

| Loai_Bo_Tri | Ma_Loai_BT | Y nghia |
| --- | --- | --- |
| TAU | TA | Bo tri lam tau |
| BAI | BA | Bo tri lam bai |
| KHAC | KH | Bo tri cong viec khac |

Cot `Loai_Bo_Tri` trong sheet van luu day du:

```text
TAU
BAI
KHAC
```

Trong `Ma_BT` chi dung ma rut gon 2 ky tu:

```text
TA
BA
KH
```

Bang quy doi nay duoc luu tai sheet `DM_Loai_Bo_Tri`.

### 11.4. Quy Tac STT Ma_BT

Thong nhat STT tang theo ngay cho tat ca loai bo tri.

Vi du trong ngay 26/07/2026:

```text
BT-TA-260720-001
BT-TA-260720-002
BT-BA-260720-003
BT-KH-260720-004
```

Cach nay giup ma duy nhat don gian va de kiem soat.

## 12. Bo Tri Lam Bai Theo Ca

Voi `Loai_Bo_Tri = BAI`, nguoi dung chon ca:

```text
NGAY
DEM
```

Khi luu vao sheet, chuong trinh tu quy doi thanh `TG_BD` va `TG_KT`.

### 12.1. Ca NGAY

```text
TG_BD = Ngay 06:00
TG_KT = Ngay 18:00
Ghi_Chu = Ca: NGAY
```

Vi du:

```text
Ngay = 20/07/2026
TG_BD = 20/07/2026 06:00
TG_KT = 20/07/2026 18:00
```

### 12.2. Ca DEM

```text
TG_BD = Ngay 18:00
TG_KT = Ngay + 1 ngay 06:00
Ghi_Chu = Ca: DEM
```

Vi du:

```text
Ngay = 20/07/2026
TG_BD = 20/07/2026 18:00
TG_KT = 21/07/2026 06:00
```

## 13. Nguyen Tac Tinh Sua Chua Khi Bo Tri Khai Thac Tau

Du lieu sua chua lay tu sheet `NK_SC`.

### 13.1. Sua Chua Phat Sinh Khi Lam Tau

Mot phieu sua chua duoc xem la phat sinh khi lam tau neu:

```text
TGBD >= TG_CC
TGBD <= TG_RC
```

Y nghia:

- Phuong tien bat dau sua chua trong khoang thoi gian tau dang cap cau/lam hang.
- Chi tieu nay dung de xac dinh loi/sua chua phat sinh trong qua trinh khai thac tau.

### 13.2. Sua Chua Anh Huong Khai Thac Tau

Mot phieu sua chua duoc xem la anh huong khai thac tau neu thoi gian sua chua giao voi khoang thoi gian tau:

```text
[TGBD, TGHT] giao voi [TG_CC, TG_RC]
```

Thoi gian sua chua anh huong tau:

```text
TG_SC_Anh_Huong = max(0, min(TGHT, TG_RC) - max(TGBD, TG_CC))
```

Y nghia:

- Chi lay phan thoi gian sua chua bi chong len thoi gian tau dang khai thac.
- Neu sua chua bat dau truoc khi tau cap va ket thuc sau khi tau cap, chi tinh phan tu `TG_CC` tro di.
- Neu sua chua bat dau trong thoi gian tau va ket thuc sau khi tau roi, chi tinh den `TG_RC`.
- Neu khong giao thoi gian, ket qua bang 0.

### 13.3. Phieu Sua Chua Chua Hoan Thanh

Neu phieu sua chua chua co `TGHT`:

- Khi tinh anh huong tau: xem nhu keo dai den `TG_RC`.
- Khi tinh tinh trang hien tai hoac tai thoi diem bao cao: co the xem nhu van dang sua chua den thoi diem hien tai/den moc bao cao.

## 14. Nguyen Tac Xac Dinh Tinh Trang Phuong Tien Con Lai

Phuong tien con lai la phuong tien khong duoc bo tri vao lam tau trong khoang xet.

Sau khi co danh sach phuong tien con lai, xac dinh tinh trang:

### 14.1. Dang Sua Chua Tai Thoi Diem Tau Cap

```text
TGBD <= TG_CC
TGHT > TG_CC
```

Neu `TGHT` trong, xem nhu van dang sua chua.

### 14.2. Co Sua Chua Trong Thoi Gian Tau Lam Hang

Phieu sua chua co giao voi khoang:

```text
[TG_CC, TG_RC]
```

### 14.3. Co The Huy Dong

Phuong tien duoc xem la co the huy dong neu:

- Khong duoc bo tri lam tau/bai/khac trong cung khoang thoi gian.
- Khong co phieu sua chua giao voi khoang thoi gian tau.

## 15. Nguyen Tac Xu Ly Nhieu Tau Cung Thoi Diem

He thong phai tinh den truong hop co nhieu tau cap cau cung thoi diem.

Neu cac khoang thoi gian tau bi chong len nhau, vi du:

```text
Tau A: 08:00 - 18:00
Tau B: 10:00 - 22:00
```

Trong khoang 10:00 - 18:00, nhu cau khai thac la tong nhu cau cua ca Tau A va Tau B.

Bao cao tong the can tinh:

```text
Tong PT hien co
- PT dang sua chua
- PT da bo tri lam tau
- PT da bo tri bai/khac
so voi
Tong Nhu_Cau_Khai_Thac
```

Can bao cao duoc thieu/du theo tung `Nhom_PT`.

## 16. Bao Cao Du Kien

### 16.1. Bao Cao Tong The Dap Ung Khai Thac Tau

Muc tieu:

- Xem tong so phuong tien hien co theo nhom.
- Xem nhu cau khai thac theo ke hoach.
- Xem so phuong tien da phan cong thuc te.
- Xem so phuong tien dang sua chua.
- Xem so phuong tien con co the huy dong.
- Ket luan du/thieu theo tung nhom PT.

Chi tieu chinh:

```text
Nhom_PT
Tong_PT_Hien_Co
Nhu_Cau_Khai_Thac
So_PT_Phan_Cong
So_PT_Dang_Sua_Chua
So_PT_Bo_Tri_Bai_Khac
So_PT_Co_The_Huy_Dong
Chenh_Lech_So_Voi_Nhu_Cau
Tinh_Trang_Dap_Ung
```

Luu y theo `DM_Nhom_PT_KT`:

- Nhom `DEDICATED`: tinh theo PT gan rieng tung tau/bai; khong cho trung `Ma_PT` trong cung khoang thoi gian.
- Nhom `SHARED`: khi tong hop nguon luc, tinh unique `Ma_PT` theo khoang thoi gian de khong cong trung PT dung chung cho nhieu tau/bai.

### 16.2. Bao Cao Sua Chua PT Khi Lam Tau

Muc tieu:

- Liet ke cac phuong tien duoc bo tri lam tau nhung co sua chua phat sinh/anh huong trong thoi gian tau.

Chi tieu chinh:

```text
Ma_CC
Ten_Tau
Cau_Cang
Loai_Hang_Hoa
Ma_PT
Nhom_PT
Ma_HH
Nhom_HH
TGBD
TGHT
SC_Phat_Sinh_Khi_Lam_Tau
TG_SC_Anh_Huong
Ty_Le_Anh_Huong
```

### 16.3. Bao Cao Tinh Trang PT Khong Bo Tri Vao Tau

Muc tieu:

- Xac dinh cac phuong tien khong duoc bo tri lam tau.
- Phan loai dang hoat dong, dang sua chua, dang bo tri bai/khac, co the huy dong.

Chi tieu chinh:

```text
Ma_CC
Ten_Tau
Khoang_Thoi_Gian_Tau
Nhom_PT
Ma_PT
Tinh_Trang
Ly_Do
```

### 16.4. Bao Cao Nang Suat Khai Thac Theo Tau Va Nhom PT

Muc tieu:

- Tinh nang suat theo tau, tach rieng TAN va TEU.
- Tinh nang suat theo tung nhom phuong tien tham gia khai thac tau.

Cong thuc:

```text
Thoi_Gian_Tau = TG_RC - TG_CC
Gio_Bo_Tri_Nhom_PT = So_PT_Phan_Cong_Cua_Nhom * Thoi_Gian_Tau
Nang_Suat_Nhom_PT = SL_XD / Gio_Bo_Tri_Nhom_PT
Ty_Le_SC_Nhom_PT = Tong_TG_SC_Anh_Huong_Cua_Nhom / Gio_Bo_Tri_Nhom_PT
```

Luu y:

- `Nang_Suat_Nhom_PT` la chi so phan bo theo nhom PT, dung de so sanh tuong doi giua tau/ca/khoang thoi gian.
- Khong co nghia mot nhom PT rieng le tao ra toan bo san luong.
- Bao cao phai tach `TAN` va `TEU`.
- Voi nhom `SHARED`, nang suat la nang suat phan bo theo nguon luc dung chung; khi tong hop nhieu tau cung luc phai tinh unique PT, khong cong lap theo tung tau.

## 17. Nguyen Tac Tach Du Lieu Theo Nam Va Cau Hinh Nguon Du Lieu

Chuc nang moi thong nhat di theo cach luu tru hien co cua app `QLBT_TBI`.

### 17.1. Sheet Hien Hanh Va Sheet Qua Khu

Sheet hien hanh khong gan nam:

```text
KH_Tau
Bo_Tri_PT
```

Day la cac sheet dang hoat dong, dung de nhap/sua du lieu hang ngay trong nam hien tai.

Sheet qua khu gan hau to nam:

```text
KH_Tau_2026
Bo_Tri_PT_2026
KH_Tau_2027
Bo_Tri_PT_2027
```

Day la cac sheet luu tru/lich su sau khi chot nam hoac luu tru du lieu cu.

Quy tac nay giong cach app hien tai dang ap dung:

```text
NK_SC          -> sheet hien hanh
NK_SC_YYYY     -> sheet luu tru nam qua khu
LS_GH          -> sheet hien hanh
LS_GH_YYYY     -> sheet luu tru nam qua khu
LS_GIO_HD      -> sheet hien hanh
LS_GIO_HD_YYYY -> sheet luu tru nam qua khu
```

### 17.2. Quy Tac Xac Dinh Nam Cua Du Lieu

Voi `KH_Tau`:

- Nam du lieu lay theo `TG_CC`.
- Neu tau cap ngay 31/12 va roi ngay 01/01 nam sau, ban ghi van thuoc nam cua `TG_CC`.

Voi `Bo_Tri_PT`:

- Nam du lieu lay theo `Ngay` hoac `TG_BD`.
- Neu la bo tri BAI ca DEM tu 31/12 18:00 den 01/01 06:00, ban ghi van thuoc nam cua ngay bat dau/`TG_BD`.

### 17.3. Quy Trinh Chot Nam

Trong nam hien tai, app ghi vao:

```text
KH_Tau
Bo_Tri_PT
```

Khi chot nam, vi du chot nam 2026:

```text
KH_Tau    -> KH_Tau_2026
Bo_Tri_PT -> Bo_Tri_PT_2026
```

Sau do tao lai sheet hien hanh moi:

```text
KH_Tau
Bo_Tri_PT
```

de su dung cho nam tiep theo.

### 17.4. Nguyen Tac Doc Du Lieu Bao Cao

Khi bao cao loc trong nam hien tai:

```text
Doc KH_Tau va Bo_Tri_PT
```

Khi bao cao loc nam qua khu:

```text
Doc KH_Tau_YYYY va Bo_Tri_PT_YYYY
```

Khi bao cao loc vuot nhieu nam:

```text
Doc tat ca sheet lien quan trong khoang nam
```

Vi du loc tu 15/12/2026 den 15/01/2027 khi nam hien hanh la 2027:

```text
KH_Tau_2026
Bo_Tri_PT_2026
KH_Tau
Bo_Tri_PT
```

Chuong trinh can co ham doc gop tuong tu co che hien tai `getCombinedDataByRange(baseSheetName, startDate, endDate, dateColumnName)`.

### 17.5. Cau Hinh Nguon Du Lieu

Khi thiet ke code moi, can co san lop/hang muc cau hinh nguon du lieu, khong viet truc tiep ten spreadsheet vao tung bao cao.

Muc tieu:

- Giai doan dau: `KH_Tau`, `Bo_Tri_PT` va cac sheet archive nam trong file `QLBT_TBI`.
- Giai doan sau: neu muon chuyen `KH_Tau_YYYY`, `Bo_Tri_PT_YYYY` sang file Google Sheet rieng thi chi cap nhat cau hinh nguon du lieu, khong phai viet lai logic bao cao.

De xuat cau hinh logic:

```text
DATA_SOURCE_CONFIG
  MAIN_SPREADSHEET_ID = QLBT_TBI
  CURRENT_SHEETS:
    KH_Tau = KH_Tau
    Bo_Tri_PT = Bo_Tri_PT
  ARCHIVE_PATTERN:
    KH_Tau = KH_Tau_YYYY
    Bo_Tri_PT = Bo_Tri_PT_YYYY
  ARCHIVE_LOCATION:
    DEFAULT = MAIN_SPREADSHEET
    FUTURE_OPTION = EXTERNAL_SPREADSHEET_BY_YEAR
```

Tat ca ham doc/ghi du lieu moi nen thong qua mot lop trung gian, vi du:

```text
getOperationalSheetData(baseSheetName, startDate, endDate, dateColumnName)
appendOperationalRow(baseSheetName, rowData, recordDate)
updateOperationalRecord(baseSheetName, idColumn, idValue, updateFields)
resolveOperationalSheetName(baseSheetName, dateOrYear)
resolveOperationalSpreadsheetId(baseSheetName, dateOrYear)
```

Luu y:

- Ghi moi trong nam hien tai mac dinh vao sheet khong gan nam.
- Bao cao duoc phep doc sheet hien hanh va sheet nam qua khu.
- Sua/xoa du lieu lich su can co canh bao ro hon so voi sua du lieu nam hien hanh.
- Neu sau nay co Deep Archive/file rieng, cac ham bao cao khong doc truc tiep spreadsheet ma goi qua lop cau hinh nguon du lieu.

### 17.6. Chot/Luu Tru Du Lieu Nam

`KH_Tau` va `Bo_Tri_PT` se duoc dua vao co che chot/luu tru nam tu dong cua app cu.

Nguyen tac:

- Khong tao menu chot nam rieng cho chuc nang KT_PT trong giai doan dau.
- Khi app cu thuc hien luu tru nam, bo sung `KH_Tau` va `Bo_Tri_PT` vao danh sach sheet dong can archive.
- `KH_Tau` archive theo cot ngay `TG_CC`.
- `Bo_Tri_PT` archive theo cot ngay `TG_BD` hoac `Ngay`.
- Sau khi archive, du lieu nam cu nam trong `KH_Tau_YYYY`, `Bo_Tri_PT_YYYY`, sheet hien hanh `KH_Tau`, `Bo_Tri_PT` tiep tuc dung cho nam moi.
- Neu sau nay co Deep Archive/file rieng, `KTPT_DataSource.js` se xu ly vi tri doc/ghi du lieu.

## 18. Menu Va Giao Dien Chuc Nang Moi

### 18.1. Menu Moi

Them mot menu chinh moi trong app:

```text
KH-Khai thac & Bo tri PT
```

Ben trong gom 3 chuc nang:

```text
Kế hoạch KT_PT
Báo cáo KT_PT
Quản lý Danh mục
```

Ly do khong tach `Ke hoach tau` va `Bo tri phuong tien` thanh 2 chuc nang rieng:

- Hang ngay doi phuong tien nhan mot ke hoach khai thac chung tu Ban khai thac.
- Ke hoach nay gom ca tau, bai, nhu cau phuong tien theo ca/ngay/dem.
- Neu tach 2 man hinh, cung mot thong tin co nguy co bi nhap lap, lech Ma_CC, lech thoi gian hoac lech nhu cau.
- Mot man hinh `Ke hoạch KT_PT` se ghi dung du lieu vao 2 sheet `KH_Tau` va `Bo_Tri_PT`.

### 18.2. Nguyen Tac Giao Dien

Giao dien chuc nang moi can theo chuan app cu ve:

- Bo cuc form.
- Kieu bang/danh sach.
- Cach hien thi modal.
- Cach hien thi thong bao.
- Size chu, chieu cao input, khoang cach dong.
- Cach click ma de xem/sua/xoa.

Nhung mau sac khong trung voi cac phan sua chua hien co.

De xuat:

- Khu nhap ke hoach KT_PT dung tong xanh ngoc/xanh la/xam nhat.
- Khu bao cao KT_PT dung tong vang nhat/cam dat hoac tong rieng de phan biet voi phan nhap.
- Thong bao loi/thanh cong theo chuan app cu nhung co mau phu hop module moi.

Nguyen tac thao tac:

- Khong dat qua nhieu nut sua/xoa tren tung dong.
- Click vao `Ma_CC` de xem/sua/xoa thong tin tau.
- Click vao `Ma_BT` de xem/sua/xoa thong tin bo tri.
- Trong bao cao, click ma tau/ma bo tri/ma PT de mo chi tiet.
- Cac truong co danh muc phai dung danh sach chon: `Cau_Cang`, `Loai_Hang_Hoa`, `Don_Vi_SL`, `Loai_Bo_Tri`, `Nhom_PT`, `Ma_PT`, `Ma_CC`.

### 18.3. Chuc Nang Ke Hoach KT_PT

`Ke hoạch KT_PT` la man hinh nhap duy nhat cho ke hoach hang ngay.

Co 2 cach nhap:

```text
Nhap bang app
Nhap tu file
```

Neu nhap bang app:

- Chon ngay ke hoach.
- Chon loai bo tri: TAU, BAI, KHAC.
- Neu `TAU`: nhap thong tin tau, sinh/lay `Ma_CC`, luu vao `KH_Tau`.
- Neu `TAU`: nhap nhu cau/phan cong PT theo ca/khoang thoi gian, luu vao `Bo_Tri_PT`.
- Neu `BAI` hoac `KHAC`: khong ghi `KH_Tau`, chi ghi `Bo_Tri_PT`.
- Cho phep ghi nhu cau truoc, `Ma_PT` co the tam trong neu chua phan cong.
- Cho phep cap nhat dieu chinh trong ca: rut/bo sung/chuyen PT, tao/cap nhat cac dong `Bo_Tri_PT` theo khoang hieu luc.

Neu nhap tu file:

- Chon file mau.
- Kiem tra cot bat buoc.
- Kiem tra dinh dang ngay gio.
- Kiem tra danh muc.
- Preview truoc khi ghi.
- Bao loi theo dong.
- Xac nhan moi ghi vao `KH_Tau` va `Bo_Tri_PT`.

### 18.4. Chuc Nang Bao Cao KT_PT

Gom 4 bao cao trong mot man hinh vi co cung thong tin loc ban dau.

Bo loc chung:

```text
Tu ngay
Den ngay
Loai bo tri: Tat ca / TAU / BAI / KHAC
Cau cang / Khu vuc
Nhom PT
Ma PT
```

Sau khi nhap bo loc, chon mot trong 4 loai bao cao:

```text
1. Dap ung khai thac
2. Sua chua PT khi lam tau
3. PT khong bo tri vao tau
4. Nang suat khai thac
```

Bao cao can tinh theo khoang thoi gian hieu luc cua `Bo_Tri_PT`, ke ca cac dieu chinh giua ca.

Nguyen tac loc `Loai_Dong` khi tinh bao cao:

- Bao cao nhu cau/dap ung khai thac co the dung `KE_HOACH`, `PHAN_CONG`, `DIEU_CHINH`.
- Bao cao thoi gian lam tau, gio bo tri thuc te, nang suat theo PT-gio va anh huong sua chua chi tinh dong `PHAN_CONG` va `DIEU_CHINH`.
- Neu mot dong `KE_HOACH` da duoc cap nhat thanh `PHAN_CONG`, bao cao khong con tinh dong `KE_HOACH` rieng nua.
- Neu van con dong `KE_HOACH` chua co `Ma_PT`, bao cao dap ung khai thac xem do la nhu cau chua phan cong.

### 18.5. Chuc Nang Quan Ly Danh Muc

Dung de quan ly:

```text
DM_Cau_Cang
DM_Loai_Hang_Hoa
DM_Loai_Bo_Tri
DM_Nhom_PT_KT
```

Co the thiet ke mot man hinh chung voi tab/danh sach chon danh muc.

Nguyen tac sua/xoa:

- Click ma cau cang de sua/xoa `DM_Cau_Cang`.
- Click loai hang hoa de sua/xoa `DM_Loai_Hang_Hoa`.
- Click loai bo tri de sua/xoa `DM_Loai_Bo_Tri`.
- Click nhom PT de sua/xoa cau hinh `DM_Nhom_PT_KT`.

## 19. Thiet Ke Module Va Nguyen Tac Khong Anh Huong App Cu

Chuc nang moi phai viet theo dang module rieng de de bao tri va han che anh huong den cac chuc nang sua chua hien co.

### 19.1. Danh Sach File/Module De Xuat

| File/Module | Vai tro |
| --- | --- |
| `KTPT_Config.js` | Khai bao ten sheet, ten danh muc, mapping loai bo tri, cau hinh nguon du lieu, mau ca NGAY/DEM |
| `KTPT_DataSource.js` | Lop doc/ghi du lieu trung gian cho `KH_Tau`, `Bo_Tri_PT`, sheet hien hanh, sheet archive va kha nang file rieng sau nay |
| `KTPT_CodeGen.js` | Sinh `Ma_CC`, `Ma_BT`, tinh STT, kiem tra trung ma |
| `KTPT_PlanService.js` | Xu ly them/sua/xoa ke hoach KT_PT, ghi dong bo `KH_Tau` va `Bo_Tri_PT` |
| `KTPT_AllocationService.js` | Xu ly phan cong PT, dieu chinh trong ca, rut/chuyen/bo sung PT theo khoang hieu luc |
| `KTPT_ReportService.js` | Tinh 4 bao cao KT_PT, gom logic giao thoi gian, nhieu tau cung luc, nang suat theo nhom PT |
| `KTPT_ImportService.js` | Xu ly import file mau, validate, preview, ghi du lieu sau khi xac nhan |
| `KTPT_MasterDataService.js` | Quan ly `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT` |
| `KTPT_Plan.html` | Giao dien `Ke hoạch KT_PT` |
| `KTPT_Report.html` | Giao dien `Báo cáo KT_PT` |
| `KTPT_MasterData.html` | Giao dien `Quản lý Danh mục` |

### 19.2. Nguyen Tac Module

- Tat ca ham server moi nen co prefix `KTPT_` de tranh trung ten voi ham cu.
- Khong sua logic `NK_SC`, `LS_GH`, cac bao cao sua chua cu neu khong can.
- Chi them cac diem tich hop can thiet: menu moi, sheet names moi, archive list moi.
- Cac man hinh moi khong doc/ghi truc tiep sheet; phai goi service/server function rieng.
- Cac bao cao moi khong doc truc tiep spreadsheet; phai di qua `KTPT_DataSource.js`.
- Neu can sua/xoa du lieu co lien ket, phai co canh bao ro va xu ly dong bo.

### 19.3. Ly Do Chua Su Dung Google Sheets API v4 Truc Tiep

App hien tai dang su dung Apps Script Spreadsheet service:

```text
SpreadsheetApp.openById(...)
```

Trong `appsscript.json`, phan dependencies hien tai dang trong:

```json
"dependencies": {}
```

Nghia la app chua bat Advanced Google Services `Sheets API v4` voi doi tuong `Sheets`.

Giai doan dau chua dung Google Sheets API v4 truc tiep vi:

- Dong bo voi cach app cu dang van hanh.
- Giam rui ro phat sinh quyen/manifest khi trien khai.
- Code don gian hon, de bao tri hon trong giai doan xac lap nghiep vu.
- Dung `SpreadsheetApp` la du cho nhap/sua/xoa va bao cao o quy mo ban dau.
- Neu dung API v4 ngay, phai bo sung Advanced Service, test quyen va chinh lai co che doc/ghi.

Tuy nhien code moi phai thiet ke `KTPT_DataSource.js` nhu mot wrapper.

Nghia la:

- Giai doan dau: ben trong wrapper dung `SpreadsheetApp`.
- Khi du lieu lon/import lon/bao cao cham: co the thay ruot wrapper bang Google Sheets API v4 (`values.batchGet`, `values.batchUpdate`, `batchUpdate`) ma khong phai sua giao dien va logic bao cao.

## 20. Chuc Nang Nhap Du Lieu Du Kien

### 20.1. Nhap KH_Tau Trong App

Chuc nang:

- Da duoc gom vao chuc nang `Ke hoạch KT_PT`.
- Khi `Loai_Bo_Tri = TAU`, app luu thong tin tau vao `KH_Tau`.
- Tu sinh `Ma_CC`.
- Canh bao va cap nhat dong bo neu sua `Ma_CC` da co trong `Bo_Tri_PT`.

### 20.2. Nhap Bo_Tri_PT Trong App

Chuc nang:

- Da duoc gom vao chuc nang `Ke hoạch KT_PT`.
- Chon `Loai_Bo_Tri`: TAU, BAI, KHAC.
- Neu `TAU`: chon `Ma_CC`, tu lay thoi gian tau `TG_CC`, `TG_RC`, cau cang.
- Neu `BAI`: chon ngay, ca NGAY/DEM, khu vuc; tu quy doi `TG_BD`, `TG_KT`.
- Neu `KHAC`: nhap/chon khu vuc va thoi gian phu hop.
- Chon `Nhom_PT`.
- Chon/nhap nhieu `Ma_PT` cung nhom, cach nhau bang dau phay.
- Nhap `Nhu_Cau_Khai_Thac`.
- Tu sinh `Ma_BT`.
- Neu chi nhap nhu cau, chua co `Ma_PT`: luu `Loai_Dong = KE_HOACH`.
- Khi da gan `Ma_PT`: cap nhat chinh dong do thanh `Loai_Dong = PHAN_CONG`, khong tao them dong ke hoach trung.
- Neu nhap moi da co san `Ma_PT`: luu truc tiep `Loai_Dong = PHAN_CONG`.
- Cho phep dieu chinh bo tri theo khoang hieu luc khi rut/chuyen/bo sung PT.

### 20.3. Nhap Theo File Mau

Can co chuc nang import file mau co dinh:

- Import `KH_Tau`.
- Import `Bo_Tri_PT`.
- Kiem tra cot bat buoc.
- Kiem tra dinh dang ngay gio.
- Kiem tra ma PT co ton tai trong danh muc.
- Kiem tra cac ma PT trong cung dong co cung `Nhom_PT`.
- Kiem tra `Ma_CC` co ton tai khi `Loai_Bo_Tri = TAU`.
- Hien thi preview va danh sach loi truoc khi ghi vao sheet.
- Chi ghi du lieu sau khi nguoi dung xac nhan.

## 21. Ke Hoach Thuc Hien

### Giai Doan 1: Nen Du Lieu Va Danh Muc

Trang thai: Da hoan thanh va test dat yeu cau ngay 30/07/2026.

Luu y sau test:

- Cac sheet moi deu su dung hang 3 lam dong tieu de, du lieu bat dau tu hang 4.
- Cot `STT` duoc thong nhat dat o cot dau tien cua cac sheet moi de dong bo voi app cu va phu hop ham ghi du lieu chung `appendRowToSheet`.
- Nut `Kiem tra/Tao sheet nen` dung de kiem tra sheet, them cot thieu va seed danh muc mac dinh.

1. Tao/cap nhat cac sheet:
   - `KH_Tau`
   - `Bo_Tri_PT`
   - `DM_Cau_Cang`
   - `DM_Loai_Hang_Hoa`
   - `DM_Loai_Bo_Tri`
   - `DM_Nhom_PT_KT`
2. Xay dung ham doc/ghi du lieu cho cac sheet moi.
3. Xay dung ham sinh `Ma_CC`.
4. Xay dung ham sinh `Ma_BT`.
5. Xay dung ham tach danh sach `Ma_PT` trong mot o.
6. Xay dung ham kiem tra ma PT va nhom PT.
7. Xay dung lop cau hinh nguon du lieu cho `KH_Tau`, `Bo_Tri_PT` va cac sheet archive theo nam.
8. Xay dung ham doc gop du lieu tu sheet hien hanh va sheet `YYYY` theo khoang ngay.
9. Bo sung `KH_Tau`, `Bo_Tri_PT` vao co che archive nam hien co.
10. Xay dung logic luu `Bo_Tri_PT` theo khoang hieu luc.
11. Xay dung logic kiem tra trung bo tri theo `Kieu_Chiem_Dung`: `DEDICATED`/`SHARED`.

### Giai Doan 2: Chuc Nang Nhap Trong App

Trang thai: Da hoan thien code cac luong nhap, cap nhat, sua, huy va dieu chinh PT ngay 10/08/2026; cho kiem thu truc tiep tren Apps Script/Google Sheet.

Da trien khai buoc dau:

- Man hinh `Ke hoạch KT_PT` chuyen tu khung sang form nhap bang app.
- Ho tro `Loai_Bo_Tri`: `TAU`, `BAI`, `KHAC`.
- Voi `TAU`: cho phep tao tau moi de luu `KH_Tau`, hoac chon `Ma_CC` da co.
- Voi `BAI`: chon ngay/ca, app quy doi ca `NGAY` va `DEM` thanh `TG_BD`, `TG_KT` khi luu.
- Voi `KHAC`: nhap khu vuc va khoang thoi gian rieng.
- Cho phep chon/nhap nhieu `Ma_PT` cung nhom, cach nhau bang dau phay.
- Server kiem tra ma PT co ton tai trong `DM_PT` va dung `Nhom_PT` truoc khi luu.
- Server tu xac dinh `Loai_Dong`: chua co `Ma_PT` la `KE_HOACH`, co `Ma_PT` la `PHAN_CONG`, dieu chinh giu `DIEU_CHINH`.
- Da trien khai chuc nang sua tai cho, huy logic va dieu chinh rut/chuyen/bo sung PT trong ca; chi danh dau Giai doan 2 hoan thanh sau khi kiem thu truc tiep dat yeu cau.

1. Tao menu `KH-Khai thac & Bo tri PT`.
2. Man hinh `Ke hoạch KT_PT`.
3. Xu ly bo tri TAU va ghi dong bo `KH_Tau`, `Bo_Tri_PT`.
4. Xu ly bo tri BAI theo ca NGAY/DEM.
5. Xu ly bo tri KHAC.
6. Xu ly dieu chinh trong ca: rut/chuyen/bo sung PT.
7. Canh bao khi sua `Ma_CC` da co bo tri lien quan.

### Giai Doan 3: Import File Mau

1. Thiet ke file mau `KH_Tau`.
2. Thiet ke file mau `Bo_Tri_PT`.
3. Chuc nang upload/import.
4. Chuc nang preview.
5. Chuc nang bao loi theo dong.
6. Ghi du lieu vao sheet sau khi xac nhan.

### Giai Doan 4: Bao Cao Nen Tang

1. Man hinh `Báo cáo KT_PT` voi bo loc chung.
2. Bao cao tong the dap ung khai thac tau.
3. Bao cao sua chua PT khi lam tau.
4. Bao cao tinh trang PT khong bo tri vao tau.
5. Xu ly truong hop nhieu tau cung thoi diem.
6. Tinh bao cao theo cac khoang hieu luc cua `Bo_Tri_PT`.

### Giai Doan 5: Bao Cao Nang Suat

1. Bao cao nang suat theo tau.
2. Bao cao nang suat theo loai hang hoa.
3. Bao cao nang suat theo nhom PT.
4. Tinh ty le thoi gian sua chua anh huong theo nhom PT.
5. Tach bao cao theo `Don_Vi_SL`: TAN va TEU.

### Giai Doan 6: Kiem Thu Va Hieu Chinh

1. Kiem thu voi du lieu mau 1 tau.
2. Kiem thu voi nhieu tau cung thoi diem.
3. Kiem thu voi phuong tien sua chua truoc khi tau cap.
4. Kiem thu voi phieu sua chua chua co `TGHT`.
5. Kiem thu voi bo tri BAI ca NGAY/DEM.
6. Kiem thu dieu chinh bo tri giua ca: rut/chuyen/bo sung PT.
7. Kiem thu nang suat theo tong gio bo tri thuc te tung khoang.
8. Kiem thu nhom `DEDICATED` khong cho trung thoi gian.
9. Kiem thu nhom `SHARED` cho dung chung nhung bao cao tong hop tinh unique PT.
10. Doi chieu ket qua bao cao voi tinh toan thu cong.

## 22. Cac Diem Se Ban Tiep

Nhung noi dung se tiep tuc thong nhat truoc khi xuat code:

- Mau giao dien `Ke hoạch KT_PT`.
- Mau giao dien `Báo cáo KT_PT`.
- Mau file import co dinh.
- Cach cap nhat/xoa du lieu da co lien ket.
- Chi tiet bo loc va cach trinh bay tung bao cao.
- Muc canh bao khi thieu phuong tien theo `Nhu_Cau_Khai_Thac`.
- Cach hien thi lich su dieu chinh bo tri trong ca.

## 23. Cap Nhat Thiet Ke Nhap Ke Hoach Theo Ca (03/08/2026)

- Bo nut `Kiem tra/Tao sheet nen` khoi giao dien van hanh; viec tao/cap nhat sheet nen da hoan thanh o Giai doan 1.
- Thong bao thanh cong/loi hien thi cung hang voi tieu de `Ke hoach KT_PT` theo chuan giao dien cu.
- Lua chon `Thong tin tau` doi thanh ro nghia: `Tao tau moi` hoac `Chon tau da co (Ma_CC)`.
- Ke hoach TAU dung bang nhieu dong; moi dong la mot `Nhom_PT` va ghi thanh mot dong `Bo_Tri_PT`.
- TAU Container: Can cau bo di dong, Can cau RTG, Can cau QC, Xe dau keo, Xe nang container.
- TAU Sat thep/Tong hop: Can cau bo di dong, Xe dau keo, Xe nang, Xe nang container, Can cau QC.
- BAI: Can cau bo di dong, Can cau RTG, Can cau QC, Xe dau keo, Xe nang container, Xe nang.
- Ma_PT duoc chon nhieu tu danh sach da loc theo Nhom_PT va hien thi tren ngay dong bang.
- TAU va BAI chon ca NGAY (06:00-18:00) hoac DEM (18:00-06:00 ngay sau).
- Voi TAU, `TG_BD`-`TG_KT` la phan giao giua khoang ca va `[TG_CC, TG_RC]`; khong tinh gio truoc khi tau cap hoac sau khi roi cau.
- Khu vuc TAU tu lay tu Cau_Cang; Khu vuc van bat buoc voi BAI va KHAC.
- Date/DateTime phai duoc chuan hoa thanh chuoi truoc khi tra ve client, tranh loi da ghi sheet nhung client bao loi hoac `masterData` la `null`.
- Trang thai Giai doan 2: dang trien khai cac noi dung tren va can kiem thu lai sau khi sua.


### Cap nhat thuc hien code (03/08/2026)

- Da cap nhat `KTPT_Plan.html`: bo nut `Kiem tra/Tao sheet nen`, dua thong bao len cung hang tieu de `Ke hoach KT_PT`, doi bo tri PT sang bang nhieu dong theo nhom PT va ca.
- Da cap nhat `KTPT_PlanService.js`: them luu nhieu dong `KTPT_savePlanEntries`, tu gioi han gio TAU theo phan giao giua ca va `[TG_CC, TG_RC]`, chuan hoa Date/DateTime truoc khi tra ve client.
- Da kiem tra tinh bang `node --check` cho script giao dien va service; chua kiem thu truc tiep tren Apps Script/Google Sheet.

## 24. Dieu Chinh Thiet Ke Theo Gop Y Man Hinh Nhap (04/08/2026)

- Doi nhan `Loai bo tri` thanh `P/A khai thac`.
- Doi `Thong tin tau` thanh lua chon nghiep vu:
  - `Ke hoach moi`: tao dong moi trong `KH_Tau`.
  - `Cap nhat ke hoach`: chon tau da co theo `Ma_CC`, sau do chi cap nhat/bo sung bo tri phuong tien cho tau.
- Khong cho nhap truc tiep `Don vi SL`; chuong trinh tu lay `Don_Vi_SL_Mac_Dinh` theo `Loai_Hang_Hoa` trong sheet `DM_Loai_Hang_Hoa` va hien thi dang chi doc.
- Tach quy trinh nhap thanh 2 modal rieng:
  - Modal 1: `Thong tin ke hoach`, kich thuoc lon gan toan man hinh.
  - Modal 2: `Bo tri phuong tien`, kich thuoc lon gan toan man hinh.
- Sau khi Modal 1 duoc nhap du cac truong bat buoc va hop le thi moi mo Modal 2.
- Modal `Bo tri phuong tien` khong dung cot `Ca`; thay bang `TGBD` va `TGKT` de nguoi lap ke hoach chu dong nhap khoang gio bat dau/ket thuc.
- Voi TAU, server van kiem tra va gioi han `TGBD`/`TGKT` trong khoang tau lam hang `[TG_CC, TG_RC]`; khong cho luu khoang nam ngoai thoi gian tau o cau.
- Mot tau co the o cang hon 24 gio; moi ngay co the cap nhat bo tri phuong tien moi cho cung `Ma_CC` ma khong tao lai ke hoach tau.
- Quy tac lap ke hoach hang ngay: lap luc khoang 14:00 cho khoang bo tri tu 18:00 ngay hien tai den 18:00 ngay ke tiep; cac ngay tiep theo co the dung `Cap nhat ke hoach` de bo sung/cap nhat phuong tien.
- Trong modal `Bo tri phuong tien`, gom `Nhom_PT` va `Ma_PT` thanh mot cum `Nhom PT`:
  - Nguoi dung chon/click mot nhom PT.
  - Chuong trinh hien danh sach PT dang hoat dong thuoc nhom do.
  - Cho phep chon nhieu PT.
  - Danh sach PT da chon hien thi trong o ket qua, cach nhau bang dau phay, tuong tu cach chon ma hu hong o man hinh `Bat dau sua chua`.
- Danh sach PT chi lay phuong tien co trang thai dang hoat dong trong `DM_PT`.
- Thong bao loi/thanh cong tren man hinh `Ke hoach KT_PT` can co chieu cao/khung nho gon hon, khong chiem ngang qua lon khi noi dung ngan.
- Loi can xu ly ngay trong lan trien khai tiep:
  - TAU dang bao `Nhu cau khai thac phai lon hon 0` khi co dong nhom PT chua nhap nhu cau.
  - BAI dang bao `Vui long nhap khu vuc/bai` do khu vuc nhap o phan tren chua duoc day xuong dong bo tri.
- Trang thai: moi cap nhat thiet ke theo gop y, chua xuat code cho thay doi modal va luong chon PT moi.

### Cap nhat thuc hien code (05/08/2026)

- Da trien khai `KTPT_Plan.html` theo luong 2 modal lon: `Thong tin ke hoach` va `Bo tri phuong tien`.
- Da doi nhan `Loai bo tri` thanh `P/A khai thac`; `Thong tin tau` thanh `Ke hoach moi` / `Cap nhat ke hoach`.
- `Don vi SL` chuyen sang chi doc va tu lay theo `Loai_Hang_Hoa` trong `DM_Loai_Hang_Hoa`.
- Modal `Bo tri phuong tien` dung `TGBD` va `TGKT`, khong con dung `Ca`.
- Danh sach chon PT theo nhom chi hien PT co `Trang_thai = Hoat dong` tai thoi diem lap ke hoach.
- O bo sung `Ma_PT` van cho nhap thu cong cac PT dang sua chua neu du kien hoan thanh truoc khi bo tri; server van kiem tra ma ton tai va dung nhom.
- `Nhu cau` tu cap nhat theo so PT dang chon nhung nguoi dung van co the sua tay.
- Da cap nhat `KTPT_PlanService.js` de bo qua dong trong, luu theo `TGBD`/`TGKT`, clamp gio TAU trong khoang `[TG_CC, TG_RC]`, va day `Khu_Vuc` cho BAI/KHAC.
- Da kiem tra tinh bang `node --check` cho script giao dien va service; chua kiem thu truc tiep tren Apps Script/Google Sheet.

## 25. Ket Qua Test Va Dieu Chinh Giao Dien Ngay 06/08/2026

- Bo khoi man hinh chinh phan `Ke hoach dang nhap` vi khong can thiet trong van hanh.
- Bo nut `Bo tri phuong tien` tren man hinh chinh; chi giu nut `Tao ke hoach moi`.
- Doi nut `Nhap thong tin ke hoach` thanh `Tao ke hoach moi`.
- Trong modal `Thong tin ke hoach`, bo truong `Thong tin tau`; chuc nang cap nhat ke hoach khong dung dropdown nua.
- Doi `Bo tri gan day` thanh `Ke hoach ngay hom qua`.
- Bang `Ke hoach ngay hom qua` hien cac cot: `Ma_CC`, `Ten_Tau`, `Cau_Cang`, `TG_CC`, `TG_RC`, `Nhu cau`.
- Click vao `Ma_CC` hoac `Ten_Tau` trong bang `Ke hoach ngay hom qua` se mo modal `Thong tin ke hoach` va nap san thong tin tu sheet.
- Luong click tu `Ke hoach ngay hom qua` dung de tao ke hoach moi nhanh cho ngay hom nay, khong sua dong cu.
- Trong modal `Bo tri phuong tien`, bo dong tieu de nhom o cot danh sach PT dang hoat dong; danh sach chi hien `Ma_PT`.
- Cac `Ma_PT` trong danh sach chon duoc sap xep theo chieu ngang de gon man hinh hon.
- Da cap nhat code `KTPT_Plan.html` va `KTPT_PlanService.js`; da kiem tra tinh bang `node --check`; chua kiem thu truc tiep tren Apps Script/Google Sheet.

## 26. Ket Qua Test Va Lam Ro Cap Nhat/Sua Ke Hoach Ngay 06/08/2026

- `Cap nhat ke hoach` va `Sua ke hoach` la hai nghiep vu khac nhau.
- `Cap nhat ke hoach` dung cho tau/bai tiep tuc lam trong ngay moi hoac khoang gio moi:
  - Khong tao dong moi trong `KH_Tau` neu tau van la cung mot lan cap cau.
  - Giu nguyen `Ma_CC` cua lan tau cap cau.
  - Chi tao them/cap nhat cac dong `Bo_Tri_PT` cho khoang bo tri moi.
  - Khi mo tu `Ke hoach ngay hom qua`, modal nap thong tin tau de tham chieu, nhung khi luu khong sinh `Ma_CC` moi.
- `Sua ke hoach` la chuc nang sua tai cho du lieu da nhap sai:
  - Sua dong hien co trong `KH_Tau` hoac `Bo_Tri_PT`.
  - Khong tao dong moi.
  - Neu sua thong tin lam thay doi `Ma_CC` thi phai canh bao va cap nhat dong bo cac dong `Bo_Tri_PT` lien quan.
  - Can phan quyen/kiem soat ky hon vi co the lam thay doi du lieu lich su.
- Tai lieu truoc day da co cac ghi chu rieng le ve `sua/xoa`, `click Ma_CC/Ma_BT de xem/sua/xoa`, va `KTPT_PlanService` xu ly them/sua/xoa, nhung chua co muc thiet ke rieng day du cho `Sua ke hoach`.
- De xuat bo sung Giai doan sau: thiet ke rieng modal/luong `Sua ke hoach` sau khi luong `Tao moi` va `Cap nhat` on dinh.
- Da chinh code theo test:
  - An truong `P/A khai thac` khi mo luong cap nhat tu `Ke hoach ngay hom qua`.
  - Luong cap nhat dung `Tau_Mode = EXISTING`, giu `Ma_CC` cu, khong ghi them dong `KH_Tau`.
  - Khi mo bo tri phuong tien tu ke hoach cu, nap lai cac `Ma_PT`, `TGBD`, `TGKT`, `Nhu cau`, `Ghi chu` moi nhat theo tung `Nhom_PT`.
  - Toi uu danh sach `Ke hoach ngay hom qua` bang cach gom du lieu tren server va tra kem `Bo_Tris` theo `Ma_CC`.
  - Cot `Nhu cau` tren bang `Ke hoach ngay hom qua` tinh theo dong moi nhat cua tung `Nhom_PT`, khong cong lap cac lan cap nhat cung nhom.
- Da kiem tra tinh bang `node --check` cho `KTPT_Plan.html` va `KTPT_PlanService.js`; chua kiem thu truc tiep tren Apps Script/Google Sheet.

## 27. Ket Qua Test Cap Nhat Ke Hoach Ngay 08/08/2026

- Ket qua test cho thay luong `Cap nhat ke hoach` chua dung yeu cau:
  - Cot `Nhu cau` trong bang `Ke hoach ngay hom qua` bi hien thi 0.
  - Modal `Bo tri phuong tien` khong nap lai cac `Ma_PT` da chon tu ke hoach truoc.
  - Khi luu co the bao loi `Khoang TGBD/TGKT khong giao voi thoi gian tau o cau` do khung mac dinh hom nay khong giao voi `[TG_CC, TG_RC]` cua tau.
- Nguyen nhan chinh:
  - Server chi lay `Bo_Tri_PT` trong dung ngay hom qua, nen bo qua cac dong bo tri gan nhat cua cung `Ma_CC` neu tau/cap nhat keo dai qua nhieu ngay.
  - Client dung cung du lieu rong do server tra ve de prefill modal nen `Ma_PT` va `Nhu cau` khong hien.
  - Khung bo tri mac dinh khi cap nhat chua duoc cat/gioi han truoc theo thoi gian tau o cau.
- Dieu chinh da thuc hien:
  - `KTPT_getYesterdayPlanList_` lay danh sach ke hoach theo tau/bo tri co lien quan ngay hom qua, nhung `Bo_Tris` va `Nhu_Cau` duoc tinh tu dong moi nhat theo tung cap `Ma_CC + Nhom_PT`, khong chi gioi han trong ngay hom qua.
  - Modal cap nhat nap lai `Ma_PT`, `Nhu cau`, `Ghi chu` tu bo tri gan nhat cua tung nhom PT.
  - Khi mo cap nhat, khung TGBD/TGKT mac dinh duoc cat theo phan giao giua khung ke hoach hien tai va `[TG_CC, TG_RC]` cua tau.
  - Neu tau khong con giao voi khung ke hoach hien tai, giao dien hien canh bao va nap lai khung bo tri gan nhat de tham khao; nguoi dung can chon tau con lam hang hoac dieu chinh lai thong tin thoi gian tau neu du lieu sheet chua dung.
- Da kiem tra tinh bang `node --check` cho `KTPT_PlanService.js` va script trong `KTPT_Plan.html`; chua kiem thu truc tiep tren Apps Script/Google Sheet sau ban sua nay.

## 28. Dieu Chinh Tieu De Va Vi Tri Thong Bao Modal Ngay 10/08/2026

- Ket qua test xac nhan loi cot `Nhu cau = 0` da duoc khac phuc.
- Tieu de modal thong tin duoc doi theo ngu canh:
  - Click `Ma_CC` hoac ten tau trong `Ke hoach ngay hom qua`: hien `Cap nhat ke hoach`.
  - Click nut `Tao ke hoach moi`: hien `Tao ke hoach moi`.
- Bo sung vung thong bao rieng ngay trong moi modal:
  - Modal tao/cap nhat ke hoach hien canh bao ve khung thoi gian va loi kiem tra du lieu tai `ktptPlanModalMessage`.
  - Modal bo tri phuong tien hien trang thai dang luu va loi tu server tai `ktptAllocationModalMessage`.
- Thong bao duoc dat o dau noi dung modal va giu hien thi khi cuon, de nguoi dung khong phai dong modal moi thay loi.
- Thong bao tai du lieu ban dau van hien tai vung thong bao cua trang `Ke hoach KT_PT`.
- Khi luu thanh cong, thong bao thanh cong hien ngay tren modal `Bo tri phuong tien`; modal tu dong dong sau mot khoang ngan de nguoi dung kip nhan biet ket qua.

## 29. Hoan Thien Code Giai Doan 2 Ngay 10/08/2026

- Bo sung nut `Sua/dieu chinh ke hoach` tren man hinh `Ke hoach KT_PT`.
- Modal quan ly du lieu da nhap co bo loc `Tu ngay`, `Den ngay`, `Loai bo tri`, `Tu khoa`; hien rieng bang `KH_Tau` va `Bo_Tri_PT`.
- Click `Ma_CC` de sua tai cho thong tin tau:
  - Giu nguyen `Ma_CC`, khong tao dong `KH_Tau` moi.
  - Khong cho thu hep `[TG_CC, TG_RC]` neu con dong bo tri nam ngoai khoang moi.
  - Neu sua cau cang, cap nhat `Khu_Vuc` cua cac dong `Bo_Tri_PT` lien quan.
- Click `Ma_BT` de chon mot trong ba thao tac:
  - `Sua du lieu da nhap`: cap nhat tai cho dong `Bo_Tri_PT`, khong tao dong moi.
  - `Dieu chinh PT trong ca`: cat `TG_KT` dong cu tai thoi diem dieu chinh, doi thanh `HET_HIEU_LUC`, tao dong `DIEU_CHINH` moi.
  - `Huy dong bo tri`: dat `Trang_Thai_Dong = HUY`, khong xoa vat ly dong sheet.
- Dieu chinh cho phep rut PT, bo sung PT, thay doi nhu cau va ghi ly do/ghi chu.
- Truong hop `DIEU_CHUYEN_HO_TRO`:
  - Bat buoc nhap `Ma_BT` noi nhan dang hieu luc.
  - Cat ca dong noi di va dong noi nhan tai cung thoi diem.
  - Tao hai dong `DIEU_CHINH` moi, bo sung PT vao noi nhan va gan `Ma_BT_Lien_Quan` hai chieu.
- Dieu chinh kiem tra thoi diem nam trong khoang hieu luc, ma PT dung nhom va trung lich `DEDICATED/STRICT` truoc khi ghi.
- Sua logic kiem tra trung lich de nhan biet ca dong bat dau truoc khoang dang kiem tra nhung van con giao thoi gian.
- Da them test Node cho hai luong: rut/giam nhu cau va chuyen PT sang dong bo tri khac; ket qua `KTPT allocation tests: OK`.
- Da kiem tra cu phap `KTPT_AllocationService.js`, `KTPT_DataSource.js`, `KTPT_PlanService.js` va script `KTPT_Plan.html`; chua kiem thu truc tiep tren Apps Script/Google Sheet.
- Giai doan 3 (import) va Giai doan 4-5 (bao cao) se tiep tuc sau khi Giai doan 2 duoc test dat, de cong thuc bao cao su dung dung lich su dieu chinh.

## 30. Ket Qua Test Tich Hop Va Sua Cach Kiem Thu Ngay 10/08/2026

- Ket qua test tren web app bao: `Ham Server-side khong ton tai: KTPT_getPlanManagementData`.
- Nguyen nhan la phien ban client/server khong dong bo: `KTPT_Plan.html` moi da xuat hien tren web app, nhung project/deployment Apps Script dang chay chua co ban `KTPT_PlanService.js` chua ham quan ly moi.
- Ket qua `KTPT allocation tests: OK` truoc do chi xac nhan thuat toan dieu chinh voi du lieu mo phong; khong xac nhan file server da duoc dong bo len Apps Script. Viec dien giai ket qua test truoc day chua day du.
- Dieu chinh da thuc hien:
  - `KTPT_getPlanInitData` tra them `serverVersion = KTPT_PHASE2_20260810` va `serverCapabilities`.
  - Giao dien chi goi `KTPT_getPlanManagementData` khi server thong bao co capability `planManagement`.
  - Neu server cu, modal hien huong dan dong bo server ro rang thay vi tiep tuc goi ham khong ton tai.
  - Them `tests/ktpt_contract.test.js` de kiem tra cac ham client-server bat buoc deu la ham global.
  - Them `.claspignore` de khong dua thu muc `tests`, file thiet ke, file Word/Excel vao Apps Script khi `clasp push`.
- Bo test bat buoc truoc khi giao ban Giai doan 2:
  1. `node --check` cho cac file service.
  2. Kiem tra cu phap script trong `KTPT_Plan.html`.
  3. Chay `node tests/ktpt_allocation.test.js`.
  4. Chay `node tests/ktpt_contract.test.js`.
  5. Chay `clasp status`, dam bao `tests` khong nam trong `Tracked files`.
  6. Dong bo day du cac file server va client len cung project Apps Script.
  7. Tai lai URL `/dev`, mo modal va xac nhan khong con canh bao sai phien ban server truoc khi test nghiep vu.
- Ket qua local sau sua:
  - `KTPT allocation tests: OK`.
  - `KTPT client-server contract tests: OK`.
  - Script `KTPT_Plan.html`: OK.
  - `clasp status`: thu muc `tests` da nam trong `Untracked files`, khong duoc push len Apps Script.
- Chua tu dong push/deploy len Apps Script; nguoi trien khai phai dong bo code truoc khi test lai tren web app.

## 31. Thong Nhat Cau Truc Ca Ke Hoach Va Cac Thao Tac Quan Ly Ngay 10/08/2026

### 31.1. Chu ky lap ke hoach

- Moi ngay luc 14:00 lap mot ban ke hoach cho hai ca:
  - Ca `DEM`: 18:00 ngay lap ke hoach den 06:00 ngay hom sau.
  - Ca `NGAY`: 06:00 den 18:00 ngay hom sau.
- `TG_BD` va `TG_KT` trong `Bo_Tri_PT` la thoi gian phuong tien thuc su duoc bo tri lam viec.
- Voi `TAU`, khoang bo tri la phan giao giua khung ca va `[TG_CC, TG_RC]`.
- Du nhu cau hai ca giong nhau, moi ca van la mot ky ke hoach rieng de co the sua, cap nhat va bao cao doc lap.

### 31.2. Cau truc chinh thuc cua Bo_Tri_PT

Bo sung ba cot nhan dien ky ke hoach:

```text
Ma_KH_Ca
Thoi_Diem_Lap_KH
Ca_KH
```

Doi ten cot `Ngay` thanh `Ngay_Ca`. Viec doi ten chi thay tieu de cot, phai giu nguyen du lieu ngay cu.

Bo sung `Loai_Dieu_Chinh` de tach thao tac da thuc hien khoi ly do thuc hien. Cau truc day du:

```text
STT
Ma_BT
Ma_KH_Ca
Ma_CC
Thoi_Diem_Lap_KH
Ngay_Ca
Ca_KH
Ma_PT
Nhom_PT
Loai_Bo_Tri
Khu_Vuc
TG_BD
TG_KT
Nhu_Cau_Khai_Thac
Loai_Dong
Loai_Dieu_Chinh
Ma_BT_Goc
Thoi_Diem_Dieu_Chinh
Ly_Do_Dieu_Chinh
Ma_BT_Lien_Quan
Trang_Thai_Dong
Ghi_Chu
```

Quy tac:

- `Ma_KH_Ca` dung chung cho cac nhom PT cua cung mot tau/bai/cong viec trong mot ca.
- `Ma_BT` la duy nhat cho tung dong nhom PT va tung khoang hieu luc; khong duoc lap lai giua cac nhom.
- Dong `DIEU_CHINH` giu `Ma_KH_Ca`, `Thoi_Diem_Lap_KH`, `Ngay_Ca`, `Ca_KH` cua dong goc.
- `Ma_BT_Goc` luon tro ve dong `PHAN_CONG` ban dau cua chuoi dieu chinh.
- `Loai_Dieu_Chinh`: `RUT_PT`, `BO_SUNG_PT`, `THAY_THE_PT`, `CHUYEN_PT`, `DIEU_CHINH_NHU_CAU`.
- `Ly_Do_Dieu_Chinh`: giu cac gia tri da thiet ke tai muc 10.5.
- `Ma_BT_Lien_Quan` lien ket hai chieu hai dong moi khi chuyen PT giua hai noi.

### 31.3. Phan biet cac thao tac

- `Tao ke hoach moi`:
  - Tao dong `KH_Tau` moi neu la mot lan tau cap cau moi.
  - Tao `Ma_KH_Ca` va cac dong `Bo_Tri_PT` moi.
- `Cap nhat bo tri cho ky ke hoach moi`:
  - Giu nguyen `Ma_CC`, khong tao dong `KH_Tau` moi.
  - Tao `Ma_KH_Ca` va cac dong `Bo_Tri_PT` moi cho ca/khoang moi; giu cac dong ky cu.
- `Sua thong tin ke hoach`:
  - Sua tai cho dong `KH_Tau` nhap sai; khong tao dong moi.
- `Sua bo tri phuong tien`:
  - Them/bot `Ma_PT`, sua nhu cau/thoi gian/ghi chu tren dong hien co; khong tao dong moi.
- `Dieu chinh PT trong ca`:
  - Dung cho thay doi van hanh thuc te: rut, bo sung, thay the, chuyen PT hoac dieu chinh nhu cau.
  - Cat dong cu tai `Thoi_Diem_Dieu_Chinh`, dat `HET_HIEU_LUC`, tao dong `DIEU_CHINH` moi.
- `Xoa ke hoach`:
  - Xoa vat ly sau modal xac nhan.
  - Xoa mot ke hoach tau thi xoa dong `KH_Tau` va tat ca `Bo_Tri_PT` lien quan theo `Ma_CC`.
  - Xoa ke hoach `BAI/KHAC` theo `Ma_KH_Ca`.
- `HUY`:
  - Thuoc cot `Trang_Thai_Dong`, dung khi mot dong bo tri bi huy trong nghiep vu nhung can giu lich su.
  - Dong `HUY` khong tinh bao cao.
  - Neu PT da lam mot phan ca, khong dat `HUY` cho toan dong; phai dieu chinh/cat dong tai thoi diem thuc te.

### 31.4. Dieu kien su dung Dieu chinh PT trong ca

- Neu thoi diem hien tai chua den `TG_BD` cua ky ke hoach: nut `Dieu chinh PT trong ca` bi vo hieu; nguoi dung dung `Sua bo tri phuong tien`.
- Khi ky ke hoach da bat dau, dang thuc hien hoac da ket thuc: cho phep `Dieu chinh PT trong ca`, ke ca nhap dieu chinh sau.
- `Thoi_Diem_Dieu_Chinh` bat buoc nam ben trong khoang hieu luc cua dong dang duoc dieu chinh.
- Chi cat dong dang `HIEU_LUC`; dong `HET_HIEU_LUC` van duoc giu va tinh cho khoang lich su da cat.
- Khi chuyen PT, phai cat dong noi di va dong noi nhan tai cung thoi diem, tao hai dong moi va lien ket hai chieu. Toan bo thao tac phai duoc kiem tra truoc khi ghi.

### 31.5. Nguyen tac giao dien ho tro nguoi nhap

- Du lieu da co trong sheet/danh muc phai duoc dua ra bang danh sach chon, autocomplete hoac danh sach goi y; khong buoc nguoi dung nho va go ma neu co the chon.
- Nguoi dung thuong nho `Ten_Tau` va ngay cap hon `Ma_CC`; danh sach tau phai hien thi toi thieu:

```text
Ten tau | TG cap cau | Cau cang | Ma_CC
```

- Tim kiem chap nhan ten tau, ngay cap, cau cang, `Ma_CC`, `Ma_KH_Ca`, `Ma_BT`, `Ma_PT`.
- Khi chuyen PT, danh sach noi nhan chi hien ke hoach giao thoi gian, dang co hieu luc va dung nhom PT; nhan hien thi ten tau/khu vuc va thoi gian, khong chi hien ma.
- Sau khi tim thay ke hoach, click ten tau hoac `Ma_CC` de mo menu thao tac; khong hien dong thoi toan bo bang `Bo_Tri_PT` lam nguoi dung bi qua tai.
- Tat ca loi, canh bao, xem truoc xoa va xem truoc dieu chinh phai hien trong modal dang thao tac.

## 32. Ket Qua Trien Khai Cau Truc Ky Ke Hoach Va Quan Ly Ngay 10/08/2026

Da xuat code local theo noi dung thong nhat tai muc 31:

- `Bo_Tri_PT` co cau truc moi: them `Ma_KH_Ca`, `Thoi_Diem_Lap_KH`, `Ca_KH`, `Loai_Dieu_Chinh`; doi tieu de `Ngay` thanh `Ngay_Ca` va giu du lieu cu.
- Khoi tao KT_PT tu dong kiem tra, bo sung cot va backfill metadata cho dong cu; khong phuc hoi nut `Kiem tra/Tao sheet nen` tren giao dien.
- Moi lan tao/cap nhat ky ke hoach chi sinh mot `Ma_KH_Ca` dung chung, nhung moi nhom PT co `Ma_BT` duy nhat.
- Modal tao/cap nhat co `Thoi diem lap ke hoach`, `Ngay ca`, `Ca ke hoach`; chon ngay/ca tu dong goi y khung 18:00-06:00 hoac 06:00-18:00 va van cho sua truc tiep.
- Man hinh quan ly uu tien hien `Ten tau | TG cap | Cau | Ma_CC`; tim kiem van ho tro ma va du lieu lien quan. Click ten tau hoac `Ma_CC` moi hien menu thao tac va cac dong bo tri cua ke hoach da chon.
- Menu gom: `Sua thong tin ke hoach`, `Sua bo tri phuong tien`, `Dieu chinh PT trong ca`, `Xoa ke hoach`.
- `Sua bo tri phuong tien` hien cac PT dang hoat dong cua dung nhom theo dang checkbox ngang, dong thoi cho phep nhap bo sung ma PT dang sua chua du kien san sang; luu cap nhat tai cho, khong them dong.
- `Dieu chinh PT trong ca` bi vo hieu khi chua den `TG_BD`; server cung chan de tranh vuot qua giao dien. Khi da bat dau/dang lam/da ket thuc, cho phep nhap dieu chinh muon neu `Thoi_Diem_Dieu_Chinh` nam trong khoang dong goc.
- Dieu chinh ghi `Loai_Dieu_Chinh`, giu metadata ky ke hoach va chuoi `Ma_BT_Goc`; chuyen PT cat ca noi di/noi nhan va lien ket hai chieu.
- Danh sach noi nhan chi hien dong `HIEU_LUC`, cung nhom PT va giao thoi gian; nhan hien ten tau, TG cap, cau, nhom PT va `Ma_BT` thay vi bat nguoi dung nho ma.
- Xoa ke hoach la xoa vat ly sau modal xem ro ten tau/ma va so dong lien quan, bat buoc go lai ma xac nhan. Xoa tau xoa `KH_Tau` va toan bo `Bo_Tri_PT` theo `Ma_CC`; `BAI/KHAC` xoa theo `Ma_KH_Ca`.
- `HUY` van duoc giu cho huy nghiep vu co lich su, tach biet hoan toan voi xoa vat ly.
- Da sua race khi mo man hinh quan ly truoc luc du lieu man hinh chinh tai xong: modal cho init server hoan tat roi moi kiem tra capability/goi ham quan ly.

Kiem tra local da thuc hien:

1. `node --check` cho cac file KTPT JavaScript: dat.
2. Kiem tra cu phap script trong `KTPT_Plan.html`: dat.
3. `node tests/ktpt_codegen.test.js`: dat, xac nhan `Ma_KH_Ca` va `Ma_BT` duy nhat trong mot lan luu nhieu nhom.
4. `node tests/ktpt_allocation.test.js`: dat, gom dieu chinh sau ca, chuyen PT, giu metadata ky va chan ca chua bat dau.
5. `node tests/ktpt_contract.test.js`: dat sau khi bo sung hop dong xoa va loai dieu chinh.

Gioi han xac nhan:

- Day la ket qua kiem tra local/mo phong, chua phai ket qua tich hop tren Apps Script va Google Sheet that.
- Can dong bo day du cac file KTPT server/client len cung project, tai lai `/dev`, sau do test theo muc 33 va ghi ket qua thuc te vao file nay.

## 33. Huong Dan Test Tich Hop Dot Cau Truc Moi

1. Mo `Tao ke hoach moi`, chon `Ngay ca` va `Ca ke hoach`:
   - `DEM`: goi y 18:00 ngay ca den 06:00 ngay sau.
   - `NGAY`: goi y 06:00 den 18:00 cua ngay sau ngay lap.
   - Luu nhieu nhom PT: cac dong cung `Ma_KH_Ca`, moi dong co `Ma_BT` khac nhau.
2. Mo `Quan ly ke hoach da nhap` ngay khi man hinh chinh con dang tai:
   - Khong duoc bao sai `server Apps Script chua co Giai doan 2` do race.
   - Cho tai xong va hien danh sach phu hop.
3. Tim bang ten tau/ngay cap/cau; click ten tau va `Ma_CC`:
   - Ca hai cach deu mo cung menu thao tac.
   - Chi hien bo tri cua ke hoach dang chon.
4. Chon ke hoach chua den `TG_BD`:
   - `Dieu chinh PT trong ca` bi vo hieu.
   - `Sua bo tri phuong tien` van dung duoc va khong tang so dong.
5. Chon ke hoach da bat dau hoac da ket thuc:
   - `Dieu chinh PT trong ca` dung duoc.
   - Dong cu thanh `HET_HIEU_LUC`; dong moi la `DIEU_CHINH`, giu `Ma_KH_Ca`, co `Loai_Dieu_Chinh` va `Ma_BT_Goc`.
6. Sua bo tri:
   - Danh sach checkbox chi gom PT dang hoat dong, dung nhom.
   - Co the bo chon, chon them hoac go ma PT dang sua chua; luu khong phat sinh dong moi.
7. Chuyen PT:
   - Noi nhan chi gom dong giao thoi gian, dung nhom va `HIEU_LUC`.
   - Hai dong cu bi cat; hai dong moi lien ket `Ma_BT_Lien_Quan` hai chieu.
8. Xoa ke hoach:
   - Modal phai hien dung doi tuong, so dong se xoa va ma xac nhan.
   - Go sai ma: khong xoa. Go dung ma: xoa vat ly dung pham vi.
9. Kiem tra dong `HUY`:
   - Huy dong bo tri van giu dong trong sheet voi `Trang_Thai_Dong = HUY`; khong bi nham voi xoa ke hoach.

## 34. File Mau Excel Nhap Ke Hoach Va Bo Tri PT Ngay 11/08/2026

Da tao ban mau `MAU_NHAP_KE_HOACH_BO_TRI_PT.xlsx` de chuan bi cho giai doan nhap du lieu tu file. Day la mau nhap va kiem tra truoc; chua trien khai nut import/ghi sheet tren ung dung.

### 34.1. Pham vi thao tac cua file

- `TAO_KE_HOACH_MOI`: tao tau/bai/cong viec moi va ky bo tri dau tien. Ung dung se sinh `Ma_CC` neu la tau, `Ma_KH_Ca` va `Ma_BT`.
- `CAP_NHAT_KY_MOI`: chon tau da co bang nhan `Ten tau | TG cap cau | Cau cang | Ma_CC`, giu nguyen `Ma_CC` va tao ky bo tri moi.
- Khong dung file de sua tai cho, xoa/huy hay dieu chinh PT trong ca. Cac thao tac co kha nang anh huong lich su nay tiep tuc thuc hien tren app va co modal xac nhan/xem truoc.

### 34.2. Cau truc workbook

1. `HUONG_DAN`: quy trinh su dung, y nghia ma thao tac va quy uoc mau o.
2. `KIEM_TRA`: tong hop so dong da nhap, hop le, con loi va trang thai san sang import.
3. `NHAP_KE_HOACH`: toi da 200 dong ke hoach; dung `Ma_Dong_KH` cuc bo nhu `KH001` de lien ket voi bo tri.
4. `NHAP_BO_TRI_PT`: toi da 400 dong nhom PT; 8 cot chon PT dang hoat dong va 4 cot bo sung cho PT dang sua chua du kien san sang truoc gio bo tri.
5. `DANH_MUC`: snapshot danh muc tu `QLBT_TBI.xlsx` tai thoi diem xuat mau.
6. `VI_DU`: vi du TAU moi, cap nhat ky moi, BAI va cac nhom PT; sheet nay khong duoc import.

### 34.3. Quy tac du lieu chinh

- Mot `Ma_Dong_KH` chi xuat hien mot lan trong `NHAP_KE_HOACH`, nhung co the co nhieu dong nhom PT trong `NHAP_BO_TRI_PT`.
- `Ngay_Ca` la ngay nghiep vu; `Ca_KH = DEM` thuong 18:00-06:00, `Ca_KH = NGAY` thuong 06:00-18:00. `TG_BD/TG_KT` van la thoi gian PT thuc te duoc bo tri va cho phep sua.
- `Nhu_Cau_Khai_Thac` co the lon hon so PT da chon; file canh bao trung PT, sai nhom, trung `Ma_Dong_KH`, thieu du lieu va khoang thoi gian khong hop le.
- Danh sach PT thuong chi gom PT dang hoat dong tai thoi diem xuat mau. Cot bo sung cho phep chon PT khac, ke ca dang sua chua, neu nguoi lap du kien PT se san sang truoc `TG_BD`.
- Danh muc trong file chi la snapshot. Khi trien khai import, app phai xuat mau moi hoac kiem tra lai danh muc/trang thai PT tren server truoc khi ghi.

### 34.4. Kiem tra file mau

- Da nap 5 cau cang, 4 loai hang, 6 nhom PT, 53 PT (46 PT dang hoat dong) va 1 ke hoach tau hien co tu workbook nguon.
- Da kiem tra cong thuc tren cac vung nhap: khong co loi cong thuc.
- Da render va kiem tra truc quan ca 6 sheet; ngay gio trong vi du va nhan chon tau hien thi nhat quan.
- File nam tai `outputs/ktpt-template-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT.xlsx`.

Buoc tiep theo sau khi nguoi dung duyet mau: thiet ke luong tai file len, validate server, preview theo dong, xac nhan ghi theo giao dich va tai file ket qua co cot loi neu con dong khong hop le.

## 35. Mau Excel Gon Va Luong Import Da Trien Khai Ngay 11/08/2026

Muc nay thay the cau truc workbook nhieu sheet tai muc 34. Nguoi dung da duyet phuong an gon va cho phep xuat code import.

### 35.1. Cau truc file mau chot

- Chi co hai sheet nguoi dung can thao tac:
  - `KE_HOACH`: thong tin dung chung `Ngay lap KH`, `Ngay ca`, `Ca`; moi dong la mot tau/bai/cong viec.
  - `BO_TRI_PT`: moi dong nhap mot `Ma_PT`; cac dong cung `STT KH`, nhom, TGBD/TGKT va nhu cau se duoc server gom thanh mot dong `Bo_Tri_PT` co danh sach ma cach nhau bang dau phay.
- Sheet `DANH_MUC` la du lieu ky thuat an, chi cap nhat khi xuat file mau; nguoi nhap khong can mo hoac sua.
- File khong chua cac cot Mang, cau tau, CNBX, CN tin hieu va PT thue ngoai.
- FHS, HP, TLA va cac ma tuong tu duoc nhap o cot `Chu hang`, khong nhap vao `Loai hang`.
- File chi phuc vu `MOI` va `KY TIEP`. Sua, xoa, huy va dieu chinh PT trong ca van thuc hien tren app.

### 35.2. Nguyen tac kiem tra

- Cong thuc trong file chi ho tro phat hien som. Server luon kiem tra lai `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Nhom_PT_KT`, `DM_PT`, trang thai PT, ke hoach tau va lich bo tri hien hanh.
- PT dang sua chua/khong hoat dong duoc phep dua vao ke hoach nhung phai hien canh bao ro trong preview.
- Sai danh muc, sai nhom PT, thieu truong bat buoc, trung PT, sai khoang thoi gian hoac khong tim thay tau cho `KY TIEP` la loi va khong cho xac nhan.
- Neu thoi gian bo tri chi giao mot phan voi thoi gian tau o cau, preview canh bao va server gioi han TGBD/TGKT theo phan giao. Neu khong giao nhau thi bao loi.
- `KY TIEP` giu nguyen `Ma_CC`, khong tao dong `KH_Tau`; tao `Ma_KH_Ca` va cac dong `Bo_Tri_PT` moi cho ky ke hoach.

### 35.3. Luong giao dien va ghi du lieu

1. Chon `Nhap ke hoach tu Excel` va file `.xlsx` toi da 5 MB.
2. Server doc truc tiep cau truc Open XML, khong can Drive API va khong ghi du lieu o buoc preview.
3. Modal hien tong so ke hoach, dong PT, nhom bo tri, ma PT; dong thoi hien bang loi va canh bao theo sheet/dong/truong.
4. Chi bat nut `Xac nhan nhap du lieu` khi khong co loi. Preview hop le duoc luu tam toi da 10 phut.
5. Khi xac nhan, server kiem tra lai toan bo danh muc va lich hien hanh truoc khi goi luong ghi chuan `KTPT_savePlanEntriesV3_`.
6. Khoa theo nguoi dung ngan bam xac nhan lap; cac ham ghi van dung khoa he thong hien co tren tung thao tac ghi.
7. Neu loi bat ngo xay ra sau khi da ghi mot phan, thong bao phai neu ro so ke hoach da ghi va yeu cau kiem tra sheet, khong bam xac nhan lai.

### 35.4. Ma nguon va kiem tra local

- `KTPT_ImportService.js`: doc `.xlsx`, parse hai sheet, validate, preview, cache token va xac nhan import.
- `KTPT_Plan.html`: nut/mo dal import, hien loi/canh bao trong modal va tai lai danh sach sau khi ghi.
- `KTPT_PlanService.js`: capability `fileImport` va version server moi.
- `tests/ktpt_import.test.js`: kiem tra shared strings, worksheet XML, quan he workbook va parse mau compact.
- `tests/ktpt_contract.test.js`: kiem tra hop dong client-server cua ba ham import.
- Da nap lai file xuat cuoi bang parser thuc te, xac nhan doc dung hai sheet nhap rong va `DANH_MUC` co trang thai an.
- Kiem tra local chi xac nhan parser, hop dong va cu phap; van can day day du code len Apps Script va test voi Google Sheet that theo muc 36.

## 36. Huong Dan Test Nhap File Excel

1. Tai file mau, chi nhap du lieu tai `KE_HOACH` va `BO_TRI_PT`; khong bo sung/xoa cot hoac doi ten sheet.
2. Test file hop le co mot tau `MOI` va nhieu nhom PT:
   - Preview phai gom cac dong cung nhom/thoi gian thanh mot nhom bo tri.
   - Xac nhan tao mot dong `KH_Tau`, mot `Ma_KH_Ca` va cac `Ma_BT` rieng theo nhom.
3. Test `KY TIEP` bang dung ten tau, TG cap va cau:
   - Khong tang so dong `KH_Tau`.
   - Phat sinh ky va dong `Bo_Tri_PT` moi, giu nguyen ky cu.
4. Nhap ma PT dang sua chua:
   - Preview co canh bao nhung van cho xac nhan neu khong co loi khac.
5. Nhap sai cau, loai hang, nhom PT hoac ma PT:
   - Modal hien dung sheet/dong/truong; nut xac nhan bi vo hieu.
6. Nhap khoang PT nam mot phan ngoai thoi gian tau:
   - Preview canh bao; dong luu duoc gioi han theo giao voi `[TG_CC, TG_RC]`.
7. Nhap khoang PT hoan toan ngoai thoi gian tau hoac trung lich nghiem ngat:
   - Preview bao loi, khong ghi sheet.
8. Sau khi preview, thay doi danh muc/lich tren sheet roi bam xac nhan:
   - Server phai kiem tra lai va dung import neu du lieu khong con hop le.
9. Kiem tra thong bao thanh cong va so dong `KH_Tau`, `Bo_Tri_PT`; sau do tai lai man hinh va doi chieu danh sach ke hoach.

## 37. Sua Loi File Mau Khong Mo Duoc Ngay 11/08/2026

- Phan noi dung workbook va parser khong bi loi. Nguyen nhan la buoc hau xu ly an sheet `DANH_MUC` da chen `state="hidden"` sau dau tu dong `/`, lam `xl/workbook.xml` khong hop le.
- Kiem tra ZIP va parser tu viet van doc duoc nen da khong phat hien loi cu phap Open XML nay.
- Da thay cach thay chuoi bang `System.Xml.XmlDocument`: tim node sheet theo ten va dat thuoc tinh `state=hidden` dung chuan XML.
- Da tai xuat workbook tu dau, an lai `DANH_MUC`, sau do sao chep ban da sua ra thu muc goc du an.
- Microsoft Open XML Validator tra `0` loi cho file sau khi an sheet.
- Parser import cua `KTPT_ImportService.js` doc lai dung file cuoi, thay hai sheet nhap rong va sheet danh muc an.
- Tu moc nay, kiem tra file mau bat buoc gom: render truc quan, scan cong thuc, doc lai bang parser import va Open XML Validator. Khong dung rieng kiem tra ZIP/parser de ket luan file mo duoc trong Excel.

## 38. Quy Uoc Cot Va File Vi Du Tu Ke Hoach PDF Ngay 11/08/2026

### 38.1. Y nghia ba cot dau vao

- `STT KH` la khoa lien ket cuc bo trong mot file Excel, khong phai ma nghiep vu tren Google Sheet. Moi dong trong `KE_HOACH` co mot `STT KH` duy nhat; cac dong trong `BO_TRI_PT` lap lai gia tri nay de xac dinh bo tri thuoc ke hoach nao. Khi ghi du lieu, server van sinh hoac tim cac ma he thong `Ma_CC`, `Ma_KH_Ca` va `Ma_BT`.
- `Nghiep vu = MOI` dung cho mot lan tau cap/cau hoac cong viec moi. Neu `P/A khai thac = TAU`, luong nay tao them thong tin `KH_Tau` va ky bo tri dau tien.
- `Nghiep vu = KY TIEP` dung cho cung mot lan tau cap da ton tai, thuong khi tau nam lai nhieu ngay va can lap bo tri cho ky ke hoach tiep theo. Luong nay tim tau bang ten tau + TG cap + cau, giu `Ma_CC`, khong tao them dong `KH_Tau`, nhung tao ky va dong `Bo_Tri_PT` moi.
- `P/A khai thac` la phan loai doi tuong cua app: `TAU` cho tau/sa lan lam hang; `BAI` cho bai, kho hoac khu vuc; `KHAC` cho cong viec khac.
- Cot `PHUONG AN` trong PDF nhu `TAU/BAI`, `TAU/XE`, `TAU/BAI, XL` mo ta chi tiet cach to chuc lam hang, khong thay the phan loai `P/A khai thac` cua app. Voi cac dong tau trong file PDF, `P/A khai thac` van la `TAU`; chi tiet phuong an PDF duoc giu trong `Ghi chu`.

### 38.2. File vi du da tao

- File `MAU_VI_DU_KH_03_08_2026.xlsx` duoc dien tu ca dem ngay 03/08/2026 trong `KH_03-8-2026.pdf`.
- Co 4 ke hoach `MOI/TAU`: VIMC PIONEER, TRUNG THANG 58, GIA LINH 268 va DANCEFLORA SW; moi ke hoach lien ket voi cac dong bo tri bang `STT KH` tu 1 den 4.
- `Nhu cau nhom` lay theo so luong PT ghi trong PDF. `Ma PT` cu the la ma minh hoa hop le tu danh muc hien hanh, vi PDF chi cho biet loai/so luong PT ma khong chi ro tung ma PT.
- Cac truong `SL_XD` de trong vi PDF khong cung cap san luong. FHS va HP duoc dat o `Chu hang`; loai hang dung dung gia tri `Sat thep` cua danh muc.
- Voi dong PDF chi ghi ngay roi 04/08 ma khong ghi gio, file vi du tam dung 18:00 va ghi ro gia dinh trong `Ghi chu`; nguoi nhap phai sua theo du lieu chinh thuc truoc khi import.

### 38.3. Ket qua kiem tra

- Render truc quan: 4 dong `KE_HOACH` va 13 dong `BO_TRI_PT` deu hien `HOP LE`.
- Parser thuc te cua `KTPT_ImportService.js` doc dung 4 ke hoach, 13 dong/nhom bo tri, 13 ma PT; validate server local co 0 loi va 0 canh bao.
- Sheet `DANH_MUC` duoc an; Microsoft Open XML Validator tra 0 loi.
- Phat hien danh muc cau hien tai khong co `T1`, nen file vi du khong dua dong tai T1 cua PDF vao mau hop le. Neu can nhap ke hoach tai T1, phai thong nhat va bo sung danh muc truoc.

## 39. Mau Tau Luu Cang Nhieu Ngay Va Y Nghia Trang Thai Excel Ngay 11/08/2026

### 39.1. `SAN SANG` va `HOP LE`

- Hai gia tri nay do cong thuc trong file Excel tinh ngay khi nguoi dung nhap/sua, khong phai app ghi sau khi upload.
- `HOP LE` la kiem tra nhanh tung dong dua tren du lieu nhap va snapshot `DANH_MUC` an trong workbook.
- `SAN SANG` la tong hop cua cac dong: khong con dong loi/canh bao theo cong thuc Excel.
- Khi upload, server khong tin vao cac cot trang thai nay va khong dung chung lam du lieu ghi sheet. Server doc cac cot dau vao, sau do kiem tra lai danh muc hien hanh, trang thai PT, tau da co, thoi gian va trung lich; ket qua preview server moi quyet dinh co cho xac nhan import hay khong.

### 39.2. Chuoi mau VIMC PIONEER luu cang hon mot ngay

Cung mot lan tau cap: `VIMC PIONEER`, cau `K12A`, TG cap `09/08/2026 15:00`, TG roi `10/08/2026 23:30`. Chuoi duoc tach thanh ba file vi moi workbook compact chi co mot bo `Ngay lap KH + Ngay ca + Ca`:

1. `MAU_TAU_NHIEU_NGAY_01_MOI_CA_DEM_09_08.xlsx`
   - Ngay lap KH: 09/08/2026 14:00; Ngay ca: 09/08/2026; Ca: DEM.
   - Nghiep vu `MOI`; tao mot dong `KH_Tau`, `Ma_CC` va ky bo tri dau tien.
   - Bo tri PT tu 18:00 ngay 09/08 den 06:00 ngay 10/08.
2. `MAU_TAU_NHIEU_NGAY_02_KY_TIEP_CA_NGAY_10_08.xlsx`
   - Van thuoc ban lap luc 14:00 ngay 09/08; Ngay ca: 10/08/2026; Ca: NGAY.
   - Nghiep vu `KY TIEP`; tim lai dung lan tau cap, giu `Ma_CC`, tao ky va bo tri ca ngay moi.
   - Bo tri PT tu 06:00 den 18:00; danh sach PT duoc thay doi so voi ca truoc.
3. `MAU_TAU_NHIEU_NGAY_03_KY_TIEP_CA_DEM_10_08.xlsx`
   - Ngay lap KH: 10/08/2026 14:00; Ngay ca: 10/08/2026; Ca: DEM.
   - Nghiep vu `KY TIEP`; tiep tuc giu `Ma_CC`.
   - Tau roi luc 23:30, vi vay TGBD/TGKT chi la 18:00-23:30; khong keo den 06:00 ngay 11/08.

Thu tu import de test tren du lieu sach la 01 -> 02 -> 03. Neu lan tau cap VIMC PIONEER da ton tai trong `KH_Tau`, khong import lai file 01; bat dau tu file `KY TIEP` phu hop.

### 39.3. Ket qua kiem tra bo mau

- Ca ba file deu render ro, dong ke hoach va bo tri hien `HOP LE`, tong hop hien `SAN SANG`.
- Parser/validator cua `KTPT_ImportService.js` doc moi file co 1 ke hoach, 6 dong PT duoc gom thanh 4 nhom; 0 loi va 0 canh bao.
- `DANH_MUC` an trong ca ba file; Microsoft Open XML Validator tra 0 loi cho tung file.

## 40. Mau Nhap Thang V2 Da Chot Cau Truc Ngay 11/08/2026

### 40.1. Nguyen tac

- File `outputs/ktpt-template-monthly-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT_THANG.xlsx` gom hai sheet nhap hien thi: `KE_HOACH` va `BO_TRI_PT`. Sheet ky thuat `DANH_MUC` duoc an, chi dung cho dropdown va cong thuc goi y.
- Header giu dung ten cot cua app. Ngoai le duy nhat: khong dua `Ma_CC` ra file; dung cot than thien `Mã kế hoạch` de lien ket hai sheet. Cot nay co the de trong theo quy tac tai muc 41.
- Mot lan tau cap/phuong an chi nhap mot dong `KE_HOACH`. Khi cong viec tiep dien qua ngay/ca sau, giu nguyen dong nay va chi them cac dong `BO_TRI_PT`; khong ghi de bo tri cu.
- Khi tau roi/phuong an hoan thanh, dat `Trang_Thai = HOAN_THANH` va khong them bo tri ngay sau.
- Khong dua cac cot ky thuat tu sinh vao mau: `STT`, `Ma_BT`, `Ma_CC`, `Ma_KH_Ca`, `Ngay` legacy, `Ma_BT_Goc`, `Thoi_Diem_Dieu_Chinh`, `Ly_Do_Dieu_Chinh`, `Ma_BT_Lien_Quan`, `Trang_Thai_Dong`.

### 40.2. Cau truc cot

- `KE_HOACH`: `Mã kế hoạch`, `P_A`, `Ten_Tau`, `Loai_Hang_Hoa`, `Cau_Cang`, `TG_CC`, `TG_RC`, `SL_XD`, `Don_Vi_SL`, `Trang_Thai`, `Ghi_Chu`. Khong con cot `Nghiep_Vu`.
- `BO_TRI_PT`: `Mã kế hoạch`, `Ngay_Ca`, `Ca_KH`, `Nhom_PT`, `Ma_PT`, `Khu_Vuc`, `TG_BD`, `TG_KT`, `Nhu_Cau_Khai_Thac`, `Ghi_Chu`.
- `Loai_Bo_Tri` khong bat nguoi dung nhap; app se suy ra tu `P_A` khi trien khai import V2.
- `Don_Vi_SL` goi y tu `Loai_Hang_Hoa`; `Khu_Vuc` goi y tu `Cau_Cang` cua `Mã kế hoạch`.
- `TG_BD/TG_KT` giu trong file va co the ghi de truc tiep. Goi y mac dinh: ca `NGAY` 06:00-18:00; ca `DEM` 18:00-06:00 hom sau. Neu co `TG_CC/TG_RC`, cong thuc gioi han goi y theo thoi gian tau o cau; vi du ca dem cuoi cua VIMC PIONEER dung luc 23:30 khi tau roi.

### 40.3. Trang thai ky thuat va buoc tiep theo

- File da render truc quan hai sheet nhap, scan khong co loi cong thuc, `DANH_MUC` an, Microsoft Open XML Validator tra 0 loi.
- Day la moc duyet artifact truoc khi viet code. Trang thai trien khai import V2 moi nhat duoc ghi tai muc 41.

## 41. Trien Khai Import Excel V2 Ngay 11/08/2026

### 41.1. Anh xa `Mã kế hoạch` va `Ma_CC`

- Them `Ma_Ke_Hoach`, `Trang_Thai_Ke_Hoach` vao schema `KH_Tau` va `Bo_Tri_PT`. Foundation setup tu them cot thieu, khong xoa/ghi de cot cu.
- Nguoi dung co the de trong `Mã kế hoạch` neu file chi co mot dong ke hoach can lien ket:
  - Chuan hoa `Ten_Tau` va tim cac dong `KH_Tau` cung ten, chua `HOAN_THANH`, `TG_RC` chua qua.
  - Tim dung mot lan cap dang mo: dung lai `Ma_CC`; neu dong cu chua co `Ma_Ke_Hoach` thi dung `Ma_CC` lam ma than thien va luu lai.
  - Khong tim thay: tao lan cap moi theo quy tac sinh `Ma_CC`; gan chinh `Ma_CC` moi vao `Ma_Ke_Hoach`.
  - Tim nhieu hon mot lan cap dang mo cung ten: bao loi preview, yeu cau nhap `Mã kế hoạch`; khong tu doan.
- Neu file co nhieu dong `KE_HOACH` cung de trong ma, preview bao loi vi cac dong `BO_TRI_PT` trong ma khong the lien ket an toan.
- Khi mot tau moi co nhieu `Ngay_Ca/Ca_KH` trong cung file, confirm tao `KH_Tau` mot lan; cac ky sau dung lai `Ma_CC` vua sinh.
- Khong dung `Ma_KH_Ca` lam ma ke hoach tong. Moi `Ngay_Ca + Ca_KH` van sinh mot `Ma_KH_Ca` rieng.

### 41.2. Doc va ghi bo tri

- Parser doc dung hai sheet V2 va tu choi file con cot `Nghiep_Vu` cu.
- `BO_TRI_PT` doc `Mã kế hoạch`, `Ngay_Ca`, `Ca_KH`, `Nhom_PT`, danh sach `Ma_PT`, `Khu_Vuc`, `TG_BD`, `TG_KT`, `Nhu_Cau_Khai_Thac`, `Ghi_Chu`; `Loai_Bo_Tri` neu co phai khop `P_A`, neu khong co thi suy ra tu `P_A`.
- Du lieu duoc tach thanh ky theo `Mã kế hoạch + Ngay_Ca + Ca_KH`; mot ky co nhieu nhom PT. Cac ky cua tau dung chung `Ma_CC`.
- `TG_BD/TG_KT` do nguoi dung sua duoc giu nguyen. Voi tau, server chi chap nhan neu nam tron trong `[TG_CC, TG_RC]`; khong tu cat/gioi han lai gio khi import.
- Dong bo tri da ton tai trung chu so huu, nhom, bo ma PT, khu vuc, TGBD/TGKT va nhu cau se hien canh bao va bo qua, khong ghi trung lich su.
- `Trang_Thai = HOAN_THANH` duoc luu ben vung. Mã ke hoach da hoan thanh khong duoc dung de them ky moi; trung ten tau da hoan thanh khong ngan tao mot lan cap moi khi khong cung ma.

### 41.3. Preview va dieu kien chan ghi

- Preview hien `Mã kế hoạch | Xu ly | P/A | Tau/Cong viec | Cau/Khu vuc | Nhom PT moi`; khong con cot Nghiep vu.
- Bat ky loi nao cung lam `canConfirm = false`, khong ghi mot phan file. Thong bao neu ro dong/truong va hanh dong can sua.
- Cac truong hop chan toi thieu: ma khong khop ten tau/TG cap/cau; mapping mat `KH_Tau`; nhieu lan cap dang mo trung ten; ke hoach da hoan thanh; sai loai hang/cau/nhom/PT/don vi; PT khong o trang thai hoat dong; TG ngoai thoi gian tau; trung PT trong file; trung lich hien co.
- Preview duoc cache 10 phut. Confirm validate lai toan bo danh muc, trang thai, mapping va lich truoc khi ghi.

### 41.4. Ma nguon va ket qua test local

- `KTPT_Config.js`: them hai cot mapping/trang thai vao `KH_Tau` va `Bo_Tri_PT`.
- `KTPT_PlanService.js`: luu mapping, tu gan `Ma_CC` lam `Ma_Ke_Hoach`, ho tro import giu nguyen gio da nhap.
- `KTPT_ImportService.js`: contract V2, parser, mapping theo ma/ten tau dang mo, tach nhieu ky, idempotency, preview va confirm.
- `KTPT_Plan.html`: preview V2 va thong ke nhom moi/dong trung bo qua.
- `tests/ktpt_import.test.js`: test parser file V2 that; mot tau dang mo; tau moi; nhieu tau trung ten; sai mapping; ke hoach hoan thanh; PT sai trang thai; gio ngoai tau; dong trung; mot tau nhieu ngay chi sinh mot `Ma_CC`.
- Tat ca `KTPT_*.js` qua `node --check`; script HTML bien dich; test allocation, code generation, import V2 va client-server contract dat.
- File `outputs/ktpt-template-monthly-20260811/MAU_NHAP_KE_HOACH_BO_TRI_PT_THANG.xlsx` da tai xuat khong con `Nghiep_Vu`; parser doc 1 ke hoach/6 dong bo tri; Open XML Validator 0 loi; `DANH_MUC` an.
- `clasp status` xac nhan cac file app duoc theo doi va `tests/outputs` khong nam trong pham vi push.
- Gioi han: chua `clasp push`, chua test Apps Script/Google Sheet that. Sau khi dong bo phai test preview va doi chieu so dong/cot `Ma_Ke_Hoach`, `Trang_Thai_Ke_Hoach`, `Ma_CC`, `Ma_KH_Ca`, `Ma_BT` tren sheet.

## 42. Nhap Tu Ban Ke Hoach San Xuat Excel/PDF Ngay 11/08/2026

Muc nay thay the luong import truc tiep cua muc 41. File mau V2 van duoc giu lam tai lieu tham khao, nhung ung dung khong con ghi thang `KH_Tau` va `Bo_Tri_PT` tu file do.

### 42.1. Luong nghiep vu chot

1. Nguoi dung chon ban `Ke hoach san xuat` dinh dang `.xlsx` hoac `.pdf`.
2. Ung dung doc tung ca va hien preview cac dong tau; chua ghi bat ky du lieu nao vao sheet.
3. Nguoi dung chon mot dong tau. Modal thong tin ke hoach hien co duoc mo va gan san cac truong doc duoc tu file.
4. File nguon khong co san luong, vi vay `SL_XD` de trong va bat buoc nguoi dung nhap truoc khi tiep tuc.
5. Modal bo tri phuong tien duoc gan san `Nhu_Cau_Khai_Thac` theo tung nhom. `Ma_PT` de trong; nguoi dung chon ma PT dang hoat dong hoac nhap bo sung PT du kien sua xong bang giao dien hien co.
6. Chi khi nguoi dung bam `Luu ke hoach/bo tri`, luong ghi chuan `KTPT_savePlanEntries` moi cap nhat `KH_Tau` va tao cac dong `Bo_Tri_PT`.

Moi thong bao doc file, doi chieu tau, thieu danh muc, thieu thoi gian va loi luu phai hien trong modal dang thao tac.

### 42.2. Nhan dien lan tau cap

- Chuan hoa `Ten_Tau`, khong phan biet hoa/thuong, dau tieng Viet va khoang trang thua.
- Chi so sanh phan ngay cua `TG_CC`, khong so sanh gio/phut.
- Trung ten tau va trung ngay cap: day la ke hoach tiep theo cua cung lan cap; giu nguyen `Ma_CC`, khong tao dong `KH_Tau` moi.
- Khac ten tau: la ke hoach moi, khong can xet ngay cap.
- Trung ten tau nhung khac ngay cap: la lan cap moi va sinh `Ma_CC` moi theo quy tac hien hanh.
- Neu co nhieu dong `KH_Tau` trung ca ten tau va ngay cap, he thong khong tu doan; preview bao loi de xu ly du lieu trung.
- Truoc khi chuyen sang modal bo tri, server doi chieu lai bang gia tri ten tau/TG cap ma nguoi dung da sua trong modal.

`Ma_CC` tiep tuc la ma noi bo cua lan cap va khoa lien ket voi `Bo_Tri_PT`. Khong them `Ma_Ke_Hoach` hoac `Trang_Thai_Ke_Hoach` trung lap vao schema.

### 42.3. Anh xa thong tin tau

| File ke hoach san xuat | Modal/Sheet |
| --- | --- |
| Ten tau | `Ten_Tau` |
| Hang | `Loai_Hang_Hoa`; `CONT` -> Container; `SAT`, `FHS`, `HP`, `TLA` -> Sat thep |
| Cau | `Cau_Cang`, doi chieu `DM_Cau_Cang` |
| Phuong an | Giu trong `Ghi_Chu` de tham khao; `P/A khai thac` cua dong tau la `TAU` |
| Du kien lam | `TG_CC` |
| Du kien roi | `TG_RC` |
| Ca dem/Ca ngay va ngay tren tieu de | `Ca_KH`, `Ngay_Ca`, `Thoi_Diem_Lap_KH`, khung `TG_BD/TG_KT` goi y |

Neu nguon chi co ngay ma khong co gio, ung dung gan gio goi y theo ca va hien canh bao de nguoi dung xac nhan. Neu ghi `Bao sau` hoac khong doc duoc, truong de trong de nguoi dung nhap.

### 42.4. Quy tac chuyen nhu cau phuong tien

| Cot/ky hieu nguon | Nhom PT trong app | Cach tinh nhu cau |
| --- | --- | --- |
| Dau keo | Xe Dau keo | Lay so trong cot |
| RTG | Can cau RTG | Lay so trong cot |
| Xe nang | Xe nang | Lay so trong cot |
| Chup rong + Chup hang | Xe nang container | Cong hai cot thanh mot nhu cau chung |
| `GW`, `LB` trong Cau bo | Can cau bo di dong | Lay so dung truoc ky hieu; cong `GW` va `LB` neu cung xuat hien |
| `QC` trong Cau bo | Can cau QC/Can cau Gantry | Lay so dung truoc ky hieu |

Vi du: `2GW+1LB+QC` tao nhu cau 3 `Can cau bo di dong` va 1 `Can cau Gantry`. Ky hieu khong co so phia truoc duoc hieu la 1.

Khong doc/khong quan tam cac cot `Mang`, `Cau tau`, `CNBX`, `CN tin hieu` va phuong tien thue ngoai.

### 42.5. Ky thuat va kiem thu local

- `KTPT_ImportService.js`: doc Open XML cua file Excel; nhan danh sach tu/token co toa do cua PDF; tach ca, dong tau, thoi gian va nhu cau; doi chieu danh muc va `KH_Tau`; khong co thao tac ghi truc tiep.
- `KTPT_Plan.html`: cho chon Excel/PDF; PDF duoc trich text/toa do trong trinh duyet bang PDF.js; preview co nut `Mo modal`; bat buoc nhap `SL_XD` va dung lai giao dien chon `Ma_PT` hien co.
- `KTPT_PlanService.js`: capability `sourcePlanImport`; doi chieu lai ten tau + ngay cap; voi ke hoach tiep theo cho phep cap nhat thong tin/SL_XD tren chinh dong `KH_Tau`, khong phat sinh dong tau moi.
- `KTPT_Config.js`: bo hai cot thu nghiem `Ma_Ke_Hoach`, `Trang_Thai_Ke_Hoach`; dung `Ma_CC` lam khoa lan cap nhu thiet ke goc.
- Test parser tren ca 5 PDF thuc te `KH_01`, `KH_03`, `KH_04`, `KH_09`, `KH_10`: doc dung lan luot 10, 8, 10, 6, 10 dong tau va nhan du hai ca. Test chi tiet `KH_10-8-2026.pdf` anh xa dung VIMC PIONEER va cac nhu cau chinh.
- Test parser Excel hien dung bo cuc bang ke hoach san xuat mo phong. Hien chua co file Excel nguon thuc te trong thu muc, nen can test tich hop lai ngay khi co file `.xlsx` goc.
- Test local chi xac nhan cu phap, parser, mapping va hop dong client-server; chua `clasp push`, chua test tren Apps Script/Google Sheet that.

## 43. Hoan Thien Luong Tao Ke Hoach Tu File Va Chuan Giao Dien Ngay 11/08/2026

### 43.1. Modal va gia tri goi y

- Modal `Tao/Cap nhat ke hoach tu file` co nut `Quay lai nhap tu file`; nut nay mo lai dung preview da doc, khong bat nguoi dung chon va doc file lan nua.
- `TG_BD/TG_KT` luon duoc gan theo `Ngay_Ca + Ca_KH`: ca ngay 06:00-18:00 cung ngay; ca dem 18:00-06:00 ngay hom sau.
- Neu khung ca giao voi `TG_CC/TG_RC`, gia tri goi y duoc cat theo thoi gian tau o cau. Neu khong giao, van hien du khung ca nhung to mau can kiem tra va khong cho luu den khi nguoi dung sua thoi gian hop le.
- Cac truong doc tu file nhung thieu, chi co gia tri gia dinh, hoac khong khop danh muc duoc to nen vang nhat. Truong sai chan tiep tuc duoc to do nhat. Khi nguoi dung sua truong, dau mau duoc xoa va se kiem tra lai truoc khi tiep tuc.

### 43.2. Gioi han chon phuong tien

- Voi nhu cau doc tu file, tong so `Ma_PT` da tick va ma nhap bo sung khong duoc lon hon `Nhu_Cau_Khai_Thac` cua nhom.
- UI khong cho tick vuot nhu cau va thong bao ro nhom/so luong. Truong ma nhap bo sung duoc kiem tra lai khi luu.
- Server kiem tra cung quy tac, khong tin du lieu client. Neu so ma vuot nhu cau, toan bo luong luu bi tu choi.

### 43.3. Nguyen tu khi ghi sheet

- `KTPT_savePlanEntriesV3_` phai tao va validate toan bo dong `Bo_Tri_PT`, kiem tra thoi gian va trung lich truoc khi ghi bat ky dong nao.
- `KH_Tau` va cac dong `Bo_Tri_PT` duoc ghi qua `KTPT_commitPlanEntriesAtomic_` trong mot script lock.
- Neu mot buoc ghi loi, he thong xoa cac dong vua them va khoi phuc dong `KH_Tau` vua cap nhat. UI chi hien loi, khong hien thanh cong va khong dong modal.
- Loi `Khoang TGBD/TGKT khong giao voi thoi gian tau o cau` khong duoc phep de lai dong moi trong ca `KH_Tau` lan `Bo_Tri_PT`.

### 43.4. Chuan trinh bay va menu thao tac

- Thong bao modal dung font 13px, nam tinh o dau than modal; khi loi, modal cuon ve dau de nguoi dung thay thong bao. Khong dung thanh sticky che len o nhap.
- Mau thong bao giu theo he thong: xanh la/thanh cong, do/loi, xanh duong/thong tin; truong can xem lai dung vang nhat, truong sai dung do nhat.
- Trong `Quan ly ke hoach da nhap`, click vao `Ma_CC/Ma_KH_Ca` mo menu chu: sua thong tin, sua bo tri, dieu chinh PT trong ca, xoa ke hoach. Click `Ma_BT` mo menu sua bo tri, dieu chinh trong ca, huy dong.
- Menu dong khi click ngoai hoac bam `Esc`; thao tac chua du dieu kien phai thong bao cach xu ly thay the.
- Da tao skill tai `skills/design-qlbt-tbi-ui` va cai dat tai `C:\Users\LENOVO\.codex\skills\design-qlbt-tbi-ui` de tai su dung chuan giao dien nay.

### 43.5. Kiem thu local

- Them `tests/ktpt_plan_save.test.js`: so `Ma_PT` vuot nhu cau bi tu choi; loi validate xay ra truoc commit; ke hoach hop le chi goi mot giao dich ghi.
- `tests/ktpt_import.test.js` co truong hop khung tau khong giao ca nhung app van tra goi y ca va danh dau can kiem tra.
- `tests/ktpt_contract.test.js` kiem tra nut quay lai, mau field, menu chu, thong bao khong sticky, giao dich atomic va server cap Ma_PT.
- Can `clasp push` cac file client/server lien quan va test lai tren Google Sheet that; local test khong thay the test tich hop Apps Script.

## 44. Chuan Hoa Giao Dien Theo Menu Bao Cao Ngay 12/08/2026

Muc nay thay the quy tac vi tri thong bao modal tai muc 43.4.

### 44.1. Vi tri thong bao va nut thao tac

- Tat ca modal cua `Ke hoach KT_PT` dung header ba phan: tieu de ben trai, thong bao ngan o giua, nut dong ben phai.
- Thong bao dung kieu cua `BreakdownReport.html`: font 12px nghieng, chi dung mau chu theo trang thai, khong dung khoi nen lon trong than modal.
- Tren man hinh hep, thong bao duoc phep xuong dong nhung van nam trong header; khong che form va khong lap lai trong body.
- Nut trong modal dung kich thuoc gon: cao toi thieu 34px, font 13px, thu tu `Quay lai` -> `Dong/Huy` -> thao tac chinh.
- Cac modal da ap dung: doc file, tao/cap nhat ke hoach, bo tri phuong tien, quan ly ke hoach va xac nhan xoa.

### 44.2. Preview doc file

- Preview chi con bon the click duoc: `KH moi`, `KH tiep tuc`, `Canh bao`, `Loi khong xu ly`.
- Mau the: xanh la cho ke hoach moi, xanh duong cho ke hoach tiep tuc, cam cho canh bao, do cho loi chan.
- Moi lan chi hien noi dung cua mot the dang chon; khong dong thoi liet ke ke hoach, canh bao va loi thanh nhieu khoi dai.
- Bang `KH moi/KH tiep tuc` khong lap lai canh bao trong cot thao tac. Khi mo modal, truong can kiem tra duoc to vang; truong sai chan thao tac duoc to do.
- The `Canh bao` hien `Thong tin can kiem tra trong modal`; the `Loi khong xu ly` hien cac loi can sua file nguon/danh muc truoc khi doc lai.

### 44.3. Tao moi va quan ly ke hoach

- Modal tao moi khong hien khoi thong bao nhieu dong. Loi validate hien tren header va cac truong lien quan duoc danh dau truc tiep.
- Modal bo tri chi giu mot dong huong dan ngan; loi chon PT/thoi gian/luu hien tren header.
- Trong `Quan ly ke hoach da nhap`, khong hien them mot cum nut thao tac lap lai. Click ma ke hoach hoac `Ma_BT` mo menu chu de chon thao tac; ket qua va loi hien tren header modal.
- Modal xoa van giu noi dung xac nhan ro pham vi xoa trong body, nhung trang thai dang xu ly/loi nam tren header.

### 44.4. Skill va kiem thu

- Da cap nhat `design-qlbt-tbi-ui` tai `skills/design-qlbt-tbi-ui` va ban cai dat dung chung trong `C:\Users\LENOVO\.codex\skills\design-qlbt-tbi-ui`.
- Skill chot mau header thong bao, the tom tat click de loc, kich thuoc nut, mau field can xem lai va menu chu cho ma ban ghi.
- `tests/ktpt_contract.test.js` kiem tra vi tri thong bao cua nam modal, bon the import, khong con the cu, khong lap canh bao trong bang va kich thuoc nut.
- Test local ngay 12/08/2026 dat: cu phap tat ca `KTPT_*.js`, script `KTPT_Plan.html`, allocation, codegen, import Excel/PDF, atomic save va client-server contract.
- Hai ban skill qua `quick_validate.py` va checksum trung nhau. Chua `clasp push`, chua test giao dien tren Apps Script/Google Sheet that.

## 45. Sua Anh Xa PDF, Ngay Ca Va Bo Cuc Modal Ngay 12/08/2026

### 45.1. Quy tac ngay ca da chot

- `Thoi_Diem_Lap_KH` thuoc ngay D va chon ca `DEM`: `Ngay_Ca = D`.
- `Thoi_Diem_Lap_KH` thuoc ngay D va chon ca `NGAY`: `Ngay_Ca = D+1`.
- Khi nguoi dung doi `Thoi_Diem_Lap_KH` hoac `Ca_KH`, app tinh lai `Ngay_Ca`, sau do goi lai quy tac goi y `TG_BD/TG_KT` theo ca va gioi han theo `TG_CC/TG_RC` neu co giao nhau.
- Khi nguoi dung sua rieng `Ngay_Ca`, app chi tinh lai `TG_BD/TG_KT`. Cac gia tri goi y van cho phep sua de phan anh thoi gian lam viec thuc te.

### 45.2. Sua bo doc PDF theo dung cot nghiep vu

- Nguyen nhan loi: nam file mau co hai bo cuc khac nhau. Kho Letter rong 792 pt va A4 ngang rong khoang 842 pt co vi tri bang khac nhau; bo doc cu ep ca hai ve he toa do 792 pt nen file Letter bi dich cot.
- Hau qua cu: `CONT` bi ghep vao ten tau, `K12B` bi doc thanh hang hoa va `TAU/BAI` bi doc thanh cau.
- `KTPT_ImportService.js` hien chon bo ranh gioi cot theo kich thuoc trang, tach dung `Ten tau`, `Hang`, `Cau`, `Phuong an`, `Du kien lam`, `Du kien roi` va cac cot nhu cau PT.
- Preview giu `Phuong an` ben duoi ten tau de tham khao, nhung cot `Cau` chi hien gia tri cau that. Nut thao tac doi tu `Mo modal` thanh `Nhap ke hoach`.
- Cot ca hien ten ca va ngay theo dang `Ngay/Dem dd/MM/yyyy`; khong hien chuoi ky thuat `DEM yyyy-MM-dd`.

### 45.3. Bo cuc modal theo skill giao dien

- Header modal gan cot ro rang: tieu de cot trai, thong bao cot giua, nut dong cot phai. Khi thong bao an, nut `x` van o sat phai.
- O chon file va nut `Doc file va xem truoc` cung mot hang; huong dan ngan nam ben duoi de tiet kiem chieu cao.
- Huong dan `Chon nhom roi chon Ma PT...` cua modal bo tri chuyen len vung thong bao header; bo dong huong dan rieng trong body.
- Cac bang KT_PT dung ham dinh dang ngay cua app; ngay hien `dd/MM/yyyy`, ngay gio hien theo thu tu ngay-thang-nam.
- Skill `design-qlbt-tbi-ui` da bo sung quy tac cot header co dinh, input + action cung hang, ngay hien thi, truong phu thuoc, nhan thao tac nghiep vu va test gia tri cot import.

### 45.4. Kiem thu va gioi han

- Test parser mo phong xac nhan rieng tung gia tri `Ten tau`, `Hang`, `Cau`, `Phuong an`, gio lam/roi va nhu cau.
- Test nam PDF that van doc dung so dong: `KH_01=10`, `KH_03=8`, `KH_04=10`, `KH_09=6`, `KH_10=10`.
- Regression chi tiet `KH_04`: `F.NAVIGATOR / CONT / K12B / TAU/BAI / 4H30-5/8 / 17H-5/8`, nhu cau `2GW+QC`, dau keo 9, chup rong 2, chup hang 3, RTG 4.
- Regression chi tiet `KH_10`: VIMC PIONEER ca ngay duoc anh xa dung cau, phuong an, thoi gian va nhu cau.
- Test contract thuc thi truc tiep quy tac ngay ca: ca dem ngay D, ca ngay D+1 va moi lan deu tinh lai khung `TG_BD/TG_KT`.
- Cac test local KTPT va `clasp status` dat. Chua `clasp push`, chua test truc quan tren Apps Script `/dev` va chua doi chieu ghi Google Sheet that.

## 46. Ket Qua Test Import Va Ra Soat Hai Chuc Nang Con Lai Ngay 12/08/2026

### 46.1. Ket qua nguoi dung xac nhan

- Nguoi dung da test thanh cong luong doc file, tao/cap nhat ke hoach tu file va bo tri phuong tien sau cac sua doi tai muc 45; ket qua dung nhu yeu cau.
- Quy tac `Thoi_Diem_Lap_KH` ngay D: ca `DEM` lay `Ngay_Ca=D`, ca `NGAY` lay `Ngay_Ca=D+1` da duoc xac nhan tren giao dien thuc te.

### 46.2. Ra soat `Tao ke hoach moi`

- Da dung header ba cot: tieu de, thong bao ngan, nut dong sat phai; khong con alert body lap lai.
- Nut modal dung kich thuoc gon va dung thu tu `Quay lai` (khi den tu file), `Dong`, thao tac chinh.
- Truong can xem lai/to mau loi, xoa dau mau khi nguoi dung sua, validate lai truoc khi chuyen sang bo tri.
- `Thoi diem lap ke hoach`, `Ngay ca`, `Ca ke hoach`, `TGBD/TGKT` dong bo theo quy tac da chot va van cho phep sua gio thuc te.
- Nut tiep tuc/luu bi khoa khi request dang chay; server luu nguyen tu, loi khong de lai dong ghi do dang.
- Ket luan: chuc nang nay da ap dung cac tieu chi chinh cua skill `design-qlbt-tbi-ui`.

### 46.3. Ra soat `Quan ly ke hoach da nhap`

- Da ap dung: header ba cot, thong bao cung hang tieu de, nut gon, trang thai loading khoa nut, ma ban ghi click mo menu chu, menu dong khi click ngoai/Escape, xoa co modal xac nhan rieng va thao tac nguy hiem mau do.
- Con bon diem chua dat day du skill va can sua trong dot code tiep theo:
  1. Bang quan ly dang dung `formatDisplayDateTime` cua `_Utils.html`, hien `dd/MM/yyyy HH:mm:ss`; chuan moi chi hien `dd/MM/yyyy HH:mm`.
  2. Khi luu sua thong tin/bo tri bi server tu choi, header co bao loi nhung cac o lien quan chua duoc to do va chua xoa marker khi nguoi dung sua lai.
  3. Muc `Dieu chinh PT trong ca` chua du dieu kien van hien nhu thao tac binh thuong trong context menu; hien chi bao loi sau khi click. Skill yeu cau trang thai khong kha dung phai nhin thay ro/disable va co giai thich.
  4. Neu mot lan tim kiem moi bi loi sau khi da co ket qua, bang cu van con tren man hinh ma khong duoc danh dau la du lieu cu; can xoa hoac ghi ro trang thai stale de tranh nham ket qua theo bo loc moi.
- Ket luan: chuc nang quan ly da dung khung giao dien moi nhung chua the danh dau hoan thanh skill cho den khi xu ly bon diem tren.

### 46.4. Kiem tra local cua luot ra soat

- `tests/ktpt_contract.test.js`: dat.
- `tests/ktpt_plan_save.test.js`: dat.
- `tests/ktpt_allocation.test.js`: dat.
- `clasp.cmd status`: dat va nhan du cac file KTPT can dong bo.
- Khong sua ma ung dung trong luot ra soat nay; chi cap nhat tai lieu trang thai. Trinh duyet noi bo khong truy cap duoc deployment `/dev`, nen ket luan truc quan cua luong import dua tren ket qua test thanh cong do nguoi dung xac nhan.

## 47. Hoan Thien UI Tao Moi Va Quan Ly Ke Hoach Ngay 12/08/2026

### 47.1. Pham vi nguoi dung da duyet

- Ap dung skill `design-qlbt-tbi-ui` cho hai chuc nang `Tao ke hoach moi` va `Quan ly ke hoach da nhap`.
- Ngay gio hien tren bang/menu quan ly chi con `dd/MM/yyyy HH:mm`, khong hien giay.
- Loi sua thong tin ke hoach, sua bo tri PT va dieu chinh PT trong ca phai danh dau truc tiep cac truong lien quan; dau loi tu xoa khi nguoi dung sua lai.
- `Dieu chinh PT trong ca` chi kha dung khi dong bo tri da bat dau va con hieu luc. Neu chua den gio bat dau hoac dong da huy, menu hien trang thai vo hieu hoa va ly do ngay tai cho.
- Moi lan tim kiem trong quan ly phai xoa ket qua cu truoc khi tai. Neu request loi, khong de lai bang cu de nguoi dung nham la ket qua cua bo loc moi.

### 47.2. Trien khai giao dien

- `KTPT_Plan.html` bo sung `formatKtptDateTime` va dung thong nhat cho danh sach ke hoach hom qua, danh sach bo tri, bang quan ly va tieu de form sua.
- Form quan ly co bo validate rieng cho thong tin tau, sua bo tri va dieu chinh trong ca. Truong sai dung lop `invalid`; khi server tu choi, noi dung loi duoc anh xa ve nhom truong thoi gian, nhu cau, Ma_PT, Ma_CC hoac doi tuong lien quan.
- Context menu dung chung ham tinh trang thai dieu chinh. Muc khong kha dung co mau vo hieu hoa va dong giai thich ngan; click vao muc vo hieu hoa khong goi server.
- Luong tim kiem dung `clearManageResults` de xoa bang va editor cu luc bat dau request va khi request that bai. Thong bao loi van nam tren header modal theo skill giao dien.
- Chuc nang `Tao ke hoach moi` tiep tuc giu cac quy tac da dat tai muc 46: header ba cot, nut gon, to mau truong can kiem tra, dong bo ngay-ca-gio va khoa thao tac trong luc request.

### 47.3. Kiem thu local

- Them `tests/ktpt_ui.test.js` de thuc thi truc tiep cac hanh vi: TG roi phai sau TG cap, so Ma_PT khong vuot nhu cau, xoa marker khi sua, map loi trung lich ve Ma_PT, trang thai dieu chinh va xoa ket qua cu.
- `tests/ktpt_contract.test.js` bo sung regression cho dinh dang ngay gio, context menu disable/co ly do, validate truoc khi luu va clear bang khi tim kiem loi.
- Dat: `ktpt_allocation`, `ktpt_contract`, `ktpt_ui`, `ktpt_plan_save`, `ktpt_codegen`, `ktpt_import`; cu phap 8 file server KTPT, script trong `KTPT_Plan.html` va `git diff --check` deu dat.
- Script tong `check_ktpt.ps1` bi dung tai `clasp status` do lenh clasp treo trong phien terminal nay; cac buoc kiem tra ma nguon/test da duoc chay rieng va dat. Chua `clasp push`, chua deploy va chua test ghi Google Sheet that.

## 48. Thu Gon Khoang Trong Dau Man Hinh KT_PT Ngay 12/08/2026

- Nguoi dung xac nhan hai chuc nang vua chuan hoa giao dien dat yeu cau va de nghi day toan bo man hinh `Ke hoach KT_PT` len cao hon.
- Nguyen tac da chot: chi thay doi root `.ktpt-page`, khong giam padding chung cua `content-area` de tranh anh huong Dashboard, Sua chua, Bao cao va cac man hinh danh muc.
- Desktop bu khoang dem phia tren bang `margin-top:-20px`; man hinh hep dung `-12px` de van con khoang an toan voi thanh dieu huong.
- Thay doi keo dong bo tieu de, cum chuc nang va bang `Ke hoach ngay hom qua`; khong thay doi khoang cach noi bo, modal hay logic nghiep vu.
- Skill `design-qlbt-tbi-ui` bo sung quy tac khong de dai trong lon tren tieu de trang va chi sua khoang cach theo tung view. Ban project va ban cai dat dung chung co checksum trung nhau.
- Dat: cu phap script `KTPT_Plan.html`, `tests/ktpt_contract.test.js`, `tests/ktpt_ui.test.js`. Validator skill chua chay vi Python 3.13.14 chua co module `yaml`/PyYAML. Chua `clasp push` va chua test truc quan ban moi tren Apps Script.

## 49. Trien Khai Bao Cao KT_PT Ngay 12/08/2026

### 49.1. Pham vi bao cao

- `KTPT_ReportService.js` da thay khung placeholder bang dich vu doc du lieu thuc cho bon bao cao: `Dap ung khai thac`, `Sua chua PT khi lam tau`, `PT khong bo tri vao tau` va `Nang suat khai thac`.
- Bo loc dung chung gom `Tu ngay`, `Den ngay`, `Loai bo tri`, `Cau cang/Khu vuc`, `Nhom PT` va `Ma_PT`; khoang bao cao toi da 366 ngay.
- Dich vu doc ca sheet hien hanh va sheet luu tru theo nam qua lop `KTPT_DataSource.js`; trung ma duoc loai de khong cong hai lan khi khoang loc giao nam.
- Dong `HUY` bi loai. Dong `HET_HIEU_LUC` van duoc tinh trong dung khoang `TG_BD/TG_KT` lich su cua no.

### 49.2. Quy tac tinh

- `Dap ung khai thac` chia thoi gian thanh cac khoang khi phan cong/sua chua thay doi, sau do tinh theo nhom: tong PT, nhu cau, PT da phan cong, PT phan cong kha dung, PT dang sua chua, PT dang o bai/khac, PT co the huy dong va chenh lech.
- Ma PT duoc dem duy nhat trong mot khoang, nen nhom co kieu dung chung khong bi cong trung cung mot ma. Nhu cau lay tu cac dong bo tri sau bo loc; tinh trang `THIEU` khi PT kha dung + co the huy dong nho hon nhu cau.
- `Sua chua PT khi lam tau` chi tinh dong `TAU` co `Loai_Dong=PHAN_CONG/DIEU_CHINH`; giao khoang sua chua voi khoang bo tri de tinh gio va ty le anh huong. Phieu sua chua chua hoan thanh duoc tinh den cuoi khoang bao cao.
- `PT khong bo tri vao tau` liet ke theo tung tau giao khoang loc va giai thich PT dang sua chua, bo tri bai/khac, bo tri tau khac hay co the huy dong.
- `Nang suat khai thac` hop nhat cac khoang trung nhau theo tung `Ma_PT`, tinh PT-gio mot lan, sau do tinh `SL_XD/PT-gio` va ty le gio sua chua. Tong san luong `TAN`, `TEU` va cac don vi khac luon tach rieng.

### 49.3. Giao dien

- `KTPT_Report.html` ap dung skill `design-qlbt-tbi-ui`: man hinh duoc day len cao rieng cho view, thong bao ngan cung hang tieu de, nut gon, mau cam/nau rieng cua khu vuc bao cao va bang co header co dinh.
- Bon the mau cho phep click chon mot bao cao; ket qua chi tai sau khi bam `Xem bao cao`. Moi lan tai xoa ket qua cu va hien trang thai dang xu ly/loi tren header.
- Cac ma trong bang click duoc va mo modal chi tiet; modal co nut dong sat phai, dong khi click ngoai hoac bam `Esc`.
- Ngay hien theo helper chung cua app va ngay gio chi hien den phut. Bang cuon ngang/doc de khong ep cot tren man hinh hep.

### 49.4. Kiem thu va gioi han

- Them `tests/ktpt_report.test.js` voi hai tau giao thoi gian, dong `HET_HIEU_LUC`, dong `HUY`, PT bo tri bai va hai phieu sua chua. Test xac nhan phat hien thieu PT, tong 3 gio anh huong, 10 PT-gio/100 TEU moi PT-gio va tach `TAN/TEU`.
- `tests/ktpt_contract.test.js` khoa hai API report, bo loc, the bao cao, ma click, modal chi tiet, helper ngay va khoang cach dau view.
- `check_ktpt.ps1` da bao gom cu phap/dich vu/giao dien/test bao cao; luot chay local dat. Ham thoi gian rieng cua report chap nhan ca timestamp noi bo va serial ngay Google Sheets, tranh loi `parseDateSafe` tu choi millisecond timestamp.
- Chua `clasp push`, chua deploy va chua doi chieu ket qua voi Google Sheet that. Sau khi dong bo can test tung bao cao tren `/dev`, doi chieu vai khoang thoi gian truc tiep voi `KH_Tau`, `Bo_Tri_PT`, `DM_PT` va `NK_SC`.

## 50. Toi Uu Toc Do Mo Bao Cao KT_PT Ngay 12/08/2026

### 50.1. Phan hoi va nguyen nhan

- Nguoi dung phan hoi: chua chay bao cao nhung khi click `Bao cao KT_PT` phai cho lau moi thay du cac thong tin loc.
- Nguyen nhan: `KTPT_getReportInitData()` goi `KTPT_getMasterDataInit()`, doc `DM_PT`, `DM_CAU_CANG`, `DM_LOAI_HANG_HOA`, `DM_LOAI_BO_TRI` va `DM_NHOM_PT_KT` ngay khi mo view.
- Bao cao chi can cau cang, nhom PT va Ma_PT cho bo loc; ba sheet con lai khong duoc giao dien report su dung. Cac sheet danh muc KT_PT nay cung khong deu nam trong cache tinh cua `Core_Cache.js`, nen lan mo nguoi dung phai cho cac lan doc Sheet khong can thiet.

### 50.2. Thay doi

- `KTPT_getReportInitData()` nay la API nhe, chi tra phien ban/capability/bon loai bao cao va khong doc sheet.
- Them `KTPT_getReportFilterData()`: chi doc `DM_PT` va `DM_CAU_CANG`; nhom PT duoc suy ra tu `DM_PT`, khong doc rieng `DM_NHOM_PT_KT`.
- Ket qua danh muc gon duoc cache 1 gio bang cache report hien co, co gan version cua hai sheet. Khi danh muc duoc ghi va cache sheet bi invalidate, khoa version thay doi va lan sau tai lai du lieu moi.
- `KTPT_Report.html` render ngay bon loai bao cao, cac o ngay va loai bo tri truoc khi server tra danh muc. Danh muc cau/nhom/Ma_PT tai nen; select nhom/Ma_PT hien ro trang thai `Dang tai danh muc` va chi mo lai khi du lieu san sang.
- Neu tai danh muc loi, giao dien khong bi treo: nguoi dung van co the xem bao cao tong hop khong loc nhom/Ma_PT; thong bao ngan nam cung hang tieu de.

### 50.3. Kiem thu va gioi han

- `tests/ktpt_report.test.js` xac nhan API init khong doc sheet; lan tai danh muc dau chi doc moi `DM_PT` va `DM_CAU_CANG` mot lan; lan tiep theo cache hit va khong doc lai sheet.
- `tests/ktpt_contract.test.js` khoa API danh muc rieng, render bon the truoc request, tai nen va loi danh muc khong chan bao cao tong hop.
- Toan bo test KTPT doc lap va `check_ktpt.ps1` dat. Day la kiem tra cu phap/logic/call-count local; chua do millisecond tren Apps Script that.
- Chua `clasp push`/deploy. Sau khi dong bo, test bang `Ctrl+F5`: tieu de, 4 the va cac o ngay phai hien ngay; danh muc nhom/Ma_PT tai sau va lan mo tiep theo phai nhanh hon nho cache.


## 51. Chốt Báo cáo KT_PT — bộ lọc động và công thức báo cáo 3/4 (12/08/2026)

### 51.1. Giao diện nhập điều kiện

- Trạng thái ban đầu chỉ hiển thị ba trường: `Từ ngày`, `Đến ngày`, `Loại báo cáo`.
- Bộ lọc phụ chỉ xuất hiện sau khi chọn loại báo cáo:
  - Đáp ứng nhu cầu: `Tên tàu`, `Cầu cảng`, `Nhóm PT`.
  - PT sửa chữa khi làm tàu: `Tên tàu`, `Cầu cảng`, `Nhóm PT`, `Mã PT`.
  - PT không bố trí vào tàu: `Nhóm PT`, `Mã PT`.
  - Năng suất khai thác: `Tên tàu`, `Cầu cảng`.
- Không hiển thị cố định `Loại bố trí` hoặc `Khu vực`. Bốn báo cáo hiện tại được giới hạn theo bố trí tàu ở payload/server.
- Khi đổi loại báo cáo, giao diện xóa giá trị bộ lọc phụ cũ và payload chỉ gửi các trường hợp lệ cho loại mới.
- Nút `Đặt lại` xóa ngày, loại báo cáo, toàn bộ bộ lọc phụ và kết quả, sau đó trở về trạng thái ban đầu.

### 51.2. Báo cáo PT không bố trí vào tàu

- Bảng có cột `Trạng thái` độc lập với `Ghi chú`.
- Trạng thái tối thiểu: `Sẵn sàng chưa bố trí`, `Bố trí làm bãi`, `Sửa chữa`; giữ thêm `Bố trí tàu khác` và `Bố trí công việc khác` để không mất thông tin nghiệp vụ.
- `Ghi chú` chỉ nêu chi tiết như mã bố trí, khu vực, tàu khác, phiếu sửa chữa và thời gian liên quan; không dùng để thay cho trạng thái.

### 51.3. Báo cáo năng suất khai thác

- Mỗi `Ma_CC` chỉ có một dòng kết quả cho toàn bộ lần cập, không nhóm theo `Ngay_Ca`, `Ca_KH` hoặc nhóm PT.
- `SL_XD` là sản lượng toàn tàu/lần cập. Công thức hiện tại khi chưa có dữ liệu chờ độc lập: `Gio_Khai_Thac_Tau = TG_RC - TG_CC`; `Nang_Suat_Tau = SL_XD / Gio_Khai_Thac_Tau`.
- `Tong_PT_Gio` và giờ sửa chữa chỉ là thông tin bổ sung, không làm mẫu số năng suất tàu.
- Không cộng lẫn sản lượng `TAN` và `TEU`.
- Cấu trúc hiện tại chưa có thời gian chờ hoặc thời gian làm hàng thực tế độc lập, nên chưa thể loại thời gian chờ một cách tin cậy. Không được suy đoán thời gian chờ từ ca hoặc lịch bố trí PT. Khi bổ sung dữ liệu, đề xuất tối thiểu một trường thời lượng làm hàng thực tế độc lập (ví dụ `TG_Lam_Hang_Thuc_Te_Gio`) hoặc nhật ký các khoảng chờ đã xác nhận.

## 52. Chốt Báo cáo KT_PT theo quy tắc A-G (12/08/2026)

- Client và server chặn Từ ngày/Đến ngày vượt ngày hiện tại; Đến ngày không trước Từ ngày.
- Ban đầu chỉ có Từ ngày, Đến ngày, Loại báo cáo. Đổi loại và Đặt lại xóa filter phụ, payload cũ và kết quả.
- Tên tàu tải từ KH_Tau theo kỳ, chọn tất cả/một/nhiều. Nhóm PT chọn tất cả/một/nhiều. BC1: Tên tàu + Nhóm PT. BC2: Tên tàu + Nhóm PT, chỉ có Mã PT khi đúng một nhóm. BC3: Nhóm PT và Mã PT theo cùng điều kiện. BC4: chỉ Tên tàu. Không có lọc Cầu cảng.
- BC3 một dòng/PT cho cả kỳ; loại hoàn toàn PT có bất kỳ bố trí TAU giao kỳ. Cột chỉ Ma_PT, Nhom_PT, Trang_Thai, thời gian liên quan, Ghi_Chu. Trạng thái chỉ Sẵn sàng chưa bố trí / Bố trí làm bãi / Sửa chữa.
- BC4 một dòng/Ma_CC; năng suất SL_XD/(TG_RC-TG_CC), không nhóm ca, không suy đoán chờ, không cộng TAN và TEU.
- Kết quả nằm dưới bộ lọc, có tên báo cáo, kỳ ngày, điều kiện; modal chỉ chi tiết dòng.
- Test local bổ sung ở tests/ktpt_report.test.js, tests/ktpt_report_ui.test.js, tests/ktpt_contract.test.js. Chưa clasp push, chưa GitHub push, chưa test Apps Script/Sheet thật.
## 53. Tổng thời gian chờ theo lần tàu cập cầu (12/08/2026)

### 53.1. Mẫu nhập và khóa đối chiếu

- Mẫu MAU_NHAP_TONG_THOI_GIAN_CHO_TAU.xlsx chỉ nhập tổng thời gian chờ của toàn tàu cho một lần cập cầu; chưa phân rã theo phương tiện, ca hoặc nguyên nhân.
- Sheet THOI_GIAN_CHO có năm cột: Tên tàu, Thời gian cập cầu, Thời gian rời cầu, Tổng thời gian chờ (giờ), Ghi chú.
- Khóa nghiệp vụ đã chốt là Tên tàu đã chuẩn hóa + Thời gian cập cầu. Thời gian rời cầu chỉ để hiển thị/đối chiếu, không tham gia khóa.
- Tổng giờ chờ phải là số không âm; nếu không có thời gian chờ thì nhập 0.

### 53.2. Luồng xem trước, chưa ghi dữ liệu

- Chỉ báo cáo Năng suất khai thác tàu hiển thị nút Nhập thời gian chờ.
- Client nhận tệp .xlsx, đọc Base64 và gọi KTPT_previewWaitingTimeImport. Server kiểm tra sheet/header, kiểu ngày giờ, giờ chờ không âm, dòng trùng trong tệp và đối chiếu khóa với KH_Tau.
- Kết quả chỉ là preview: KHỚP hoặc CẦN KIỂM TRA, kèm lỗi/cảnh báo và Ma_CC nếu khớp duy nhất. Không có API ghi, không tự động thêm sheet và không cập nhật dữ liệu mù.
- Schema đề xuất cần người dùng duyệt trước khi triển khai lưu: sheet KTPT_Thoi_Gian_Cho_Tau; khóa duy nhất Ten_Tau_Chuan_Hoa + TG_CC; các cột Ma_CC, Ten_Tau, Ten_Tau_Chuan_Hoa, TG_CC, TG_RC_Tham_Chieu, Tong_Gio_Cho, Ghi_Chu, Nguoi_Cap_Nhat, Thoi_Diem_Cap_Nhat.

### 53.3. Công thức năng suất sau khi dữ liệu được xác nhận/lưu

- Gio_Khai_Thac_Thuan = (TG_RC - TG_CC) - Tong_Gio_Cho.
- Nang_Suat_Tau = SL_XD / Gio_Khai_Thac_Thuan; nếu chưa có bản ghi chờ thì Tong_Gio_Cho = 0.
- Trước khi tính phải chặn trường hợp giờ chờ lớn hơn hoặc bằng toàn bộ thời gian cập/rời để tránh mẫu số bằng hoặc nhỏ hơn 0.
- Không suy đoán thời gian chờ từ Bo_Tri_PT, ca làm việc, khoảng trống bố trí hay thời gian sửa chữa.

### 53.4. Card/KPI báo cáo tương lai

- Bổ sung card Số lượt tàu cập cầu và tổng giờ khai thác của tất cả lượt.
- Tổng giờ phương tiện và tổng sản lượng phải phân tách theo loại tàu, loại hàng và đơn vị; tuyệt đối không cộng chung TAN, TEU hoặc các loại không đồng nhất.
- Chưa triển khai các card này vì schema phân loại tàu/hàng và quy tắc đơn vị tổng hợp chưa đủ rõ.

## 54. Sửa lỗi Báo cáo KT_PT bị chờ vô hạn (12/08/2026)

- Phản hồi thực tế: sau khi nhập ngày và chọn loại báo cáo, giao diện giữ trạng thái chờ; nút `Xem báo cáo` không trả kết quả.
- Nguyên nhân client: danh sách tàu được tải ngay khi đổi ngày dù chưa chọn loại; request danh sách và request báo cáo có thể chạy song song, không có timeout, và một số nhánh lỗi phụ thuộc `Promise.finally`, nên nút có thể giữ trạng thái disabled vô hạn khi Apps Script chậm hoặc mất phản hồi.
- Nguyên nhân server: context chung nạp `KH_Tau`, `Bo_Tri_PT`, `DM_PT`, `NK_SC`, `DM_HU_HONG` và cấu hình nhóm cho mọi loại báo cáo. Báo cáo năng suất vì vậy đọc nhiều sheet không sử dụng. Việc đọc archive năm trước cũng được thực hiện cho các kỳ không giao năm.
- Client nay chỉ tải danh sách tàu khi loại báo cáo thực sự có lọc `Tên tàu`; khóa nút trong lúc tải, tự phục hồi sau tối đa 20 giây và cho phép xem tất cả tàu nếu danh sách phụ lỗi. Request báo cáo có timeout 60 giây, mọi nhánh thành công/lỗi/render lỗi đều giải phóng loading.
- Server xây context theo loại báo cáo; năng suất không còn nạp danh mục PT/hư hỏng/cấu hình nhóm ở context chung. Archive năm trước của tàu/bố trí chỉ đọc khi kỳ nằm trong tháng 1; `NK_SC` vẫn đọc năm trước để giữ sửa chữa kéo dài.
- `WebAppUI.html` đổi phiên bản cache HTML để trình duyệt không dùng lại view báo cáo cũ sau đồng bộ.
- Regression mới `tests/ktpt_report_async.test.js`; syntax, report logic, report UI, async/loading, waiting-time preview và client-server contract đều đạt local. Chưa `clasp push`, chưa test `/dev`/Google Sheet thật.

## 55. Luot tau trong bao cao va dieu chinh PT trong ca (12/08/2026)

### 55.1. Khoa lua chon luot tau

- Moi lua chon tau trong BC1, BC2 va BC4 dai dien cho mot lan cap cau, khoa bang `Ma_CC`, khong khoa bang `Ten_Tau`.
- Nhan hien thi bat buoc gom `Ten_Tau + TG_CC`; `Ma_CC` la value gui ve server. Vi vay hai dong cung ten tau nhung khac TG cap cau/Ma_CC la hai luot rieng.
- Danh sach duoc lay tu `KH_Tau` giao voi ky bao cao va sap xep theo `TG_CC`. Cho phep tat ca, mot hoac nhieu `Ma_CC`.
- Server loc ca dong tau va bo tri lien quan theo `Ma_CC`. Payload `Ten_Tau` cu chi giu de tuong thich nguoc, khong dung cho UI moi.

### 55.2. Dieu chinh ke hoach da ket thuc

- Dong `HIEU_LUC` da qua `TG_KT` van co the duoc dieu chinh lich su. Moc mac dinh phai nam nghiem ngat ben trong `TG_BD < Thoi_Diem_Dieu_Chinh < TG_KT`; UI dung `TG_KT - 1 phut` neu khoang du dai, nguoi dung co the sua lai moc thuc te.
- Dong chua den `TG_BD` khong dung luong dieu chinh; dung `Sua bo tri`. Dong `HUY` hoac `HET_HIEU_LUC` khong duoc dieu chinh lai.
- Khi luu: cat dong goc tai moc dieu chinh, dat `HET_HIEU_LUC`, tao dong `DIEU_CHINH` tu moc do den TGKT cu, giu `Ma_BT_Goc` va ghi ro loai/ly do/PT rut/PT bo sung.
- Ly do nghiep vu anh xa co dinh sang loai dieu chinh tuong ung; server khong tin mot loai client gui mau thuan voi ly do.
- Neu co loi sau khi cat dong cu, server phai khoi phuc TGKT/trang thai dong goc va dong noi nhan. Dong moi ghi do dang phai chuyen `HUY`, khong de lich su nua thanh cong nua that bai.

## 56. Hien thi luot tau va dieu chinh sau khi ket thuc ca (12/08/2026)

- Control `Ten tau` la multi-select tuy bien. Du lieu dau vao phai duoc chuan hoa truoc khi tao `<option>`: value=`Ma_CC`; label=`Ten_Tau - dd/MM/yyyy HH:mm`. Tuyet doi khong noi/escape truc tiep object vi se hien `[object Object]`.
- Client chap nhan response object chuan va co fallback JSON/chuoi cu de khong lam hong dropdown khi client/server lech mot phien ban trong luc dong bo.
- Dieu kien thoi gian cua `Dieu chinh PT trong ca`: chi can ca da bat dau. Ca dang chay va ca/tau da ket thuc deu duoc cap nhat bo sung sau thuc te. Ca tuong lai chua bat dau phai dung `Sua bo tri`.
- Dieu kien lich su: chi dieu chinh dong `HIEU_LUC`. `HUY` khong duoc sua; `HET_HIEU_LUC` da bi cat/thay the thi nguoi dung phai chon dong moi nhat de tranh chia lai mot doan lich su cu.
- Moc dieu chinh van phai nam nghiem ngat trong khoang goc. Voi ca da ket thuc, UI dua ra moc gan cuoi ca lam gia tri ban dau, nhung danh dau can kiem tra de nguoi dung nhap dung thoi diem phat sinh.
- Moi thao tac bi khoa phai co ly do ro: hien ngay trong menu va hien message khi click. Message nghiep vu tu xoa sau 4,5-7 giay; message loading chi xoa khi request ket thuc.
## 63. TG cap tam theo Du kien lam khi ghi chu khong co gio cap (13/08/2026)

- Quy tac da chot: neu ghi chu co moc gio cap ro rang dang `3H Cap`, `3H30 Cap` hoac co kem ngay thi dung moc do lam `TG_CC`.
- Neu ghi chu khong co gio cap nhung cot `D kien lam` doc duoc, app sao chep toan bo thoi diem `D kien lam` sang `TG_CC` nhu gia tri tam. Khong tu tru 15-30 phut va khong coi day la gio cap chinh xac.
- Modal van dien san `TG_CC` tam va to vang truong nay; nguoi dung phai kiem tra/xac nhan hoac sua lai gio truoc khi tiep tuc. Quy tac ap dung chung cho PDF va Excel.
- `D kien lam` van dong thoi la nguon cua `TG_BD`. Doi chieu ke hoach moi/tiep tuc van theo `Ten_Tau + ngay TG_CC`, khong so gio. Contract nguon tang `KTPT_SOURCE_PLAN_V5_20260813`; cache view tang `KTPT_IMPORT_V22`.
- Regression da khoa ca Excel/PDF: ghi chu co gio cap duoc uu tien; thieu gio cap thi `TG_CC` bang `D kien lam`, co co tam, to vang va bi chan cho den khi nguoi dung xac nhan/sua. Tat ca test local va 5 PDF mau thuc dat; chua test tich hop `/dev`.
## 64. Sua loi helper transaction khi luu du lieu import (13/08/2026)

- Phan hoi tich hop: preview Excel/PDF dat, nhung transaction luu loi `getSheet is not defined` truoc khi ghi du lieu.
- Transaction va ham xoa vat ly phai lay sheet qua `getSS().getSheetByName(...)`, dung helper Spreadsheet hien huu cua project; lop du lieu KT_PT khong duoc goi ham `getSheet` khong ton tai.
- Regression phai goi truc tiep `KTPT_commitPlanEntriesAtomic_`: ca hai sheet duoc ghi khi thanh cong; neu ghi `Bo_Tri_PT` loi sau khi them `KH_Tau`, dong tau vua them phai duoc xoa rollback.
## 65. Nhap lien tiep nhieu tau tu cung mot file (13/08/2026)

- Khi mo modal bo tri tu dong file, tieu de phai gom ten tau: `Bo tri phuong tien - <Ten tau>` de tranh nhap nham.
- Luu thanh cong mot tau tu Excel/PDF khong ket thuc workflow import. UI quay lai modal `Doc ban Ke hoach san xuat`, giu file/preview va tab dang xem de nguoi dung chon tau khac.
- Dong vua luu phai hien `Da nhap`, khoa nut `Nhap ke hoach` trong phien preview de ngan bam lap. Neu nhap ke hoach thu cong, hanh vi dong modal va ve trang chinh giu nguyen.
- Cache view `KTPT_IMPORT_V23`; chua test tich hop `/dev` sau thay doi.
- Regression local da khoa tieu de co ten tau, quay lai dung modal/tab, giu preview, danh dau/khoa dong da nhap; syntax, UI, contract, import, transaction save va hoi quy KT_PT dat.

## 66. Toi uu ke hoach tiep tuc va chong nhap trung (13/08/2026)

- Khoa xac dinh mot ky bo tri da nhap la `Ma_CC + Ngay_Ca + Ca_KH`, chi tinh dong `TAU` khong o trang thai `HUY`. Mot tau co the co nhieu ca/ngay bo tri trong cung lan cap, nhung cung khoa nay khong duoc ghi lap.
- Preview doi chieu dong file voi `KH_Tau` va `Bo_Tri_PT`. Ky da co du lieu bi gan `DA_NHAP`, khong tinh vao the `KH tiep tuc`, khong cho mo nut `Nhap ke hoach`.
- Ky tiep tuc chua nhap dung truc tiep `Ten_Tau`, `TG_CC`, `TG_RC`, `SL_XD`, hang, don vi va cau tu dong `KH_Tau`; khong bat nguoi dung xac nhan lai cac truong tau da luu.
- Bo tri phuong tien duoc nap tu ky gan nhat truoc do theo tung `Nhom_PT`, gom `Ma_PT`, nhu cau va ghi chu. Nguoi dung co the luu ngay neu giu nguyen, hoac sua phan thay doi truoc khi luu.
- Client gui co `Source_Import`; transaction server kiem tra lai khoa ky duoi script lock ngay truoc khi ghi. Vi vay hai request dong thoi hoac preview cu cung khong tao du lieu trung.
- Contract nguon `KTPT_SOURCE_PLAN_V6_20260813`; cache view `KTPT_IMPORT_V24`.

## 67. Doi chieu trung lich, PT lich su va nhap hai ca lien tuc (13/08/2026)

- Trung bo tri chi duoc ket luan khi cung `Ma_PT` va hai khoang thoi gian giao nhau theo dieu kien nua mo `BD1 < KT2 && BD2 < KT1`. Dong `HUY` bi bo qua; dong `HET_HIEU_LUC` van dai dien cho doan lich su truoc khi bi cat nen van tham gia trong dung khoang hieu luc cua no.
- Loi trung phai neu cu the `Ma_PT`, `Ma_BT`, tau/Ma_CC hoac bai/khu vuc, `TG_BD - TG_KT`. Nguoi dung co the doi chieu truc tiep dong gay xung dot thay vi chi nhan danh sach Ma_PT.
- Ghi chu lich su: quy tac tung doi chieu NK_SC theo khoang bo tri da bi huy. Quy tac co hieu luc nam tai muc 68: chi doi chieu NK_SC tai `Thoi_Diem_Lap_KH` cho moi ky.
- Doi chieu workbook local `QLBT_TBI.xlsx` cho thay `Bo_Tri_PT` chua co du lieu va khong co NK_SC giao 01-02/08/2026, trong khi mot so PT co trang thai hien tai `Dang sua chua`; day la nguyen nhan UI cu an PT khi test ke hoach lich su ngay 01/08.
- Sau khi luu ca dem, neu ca ngay ke tiep con giao thoi gian tau o cau va chua co du lieu, app mo san modal ca ngay D+1, sao chep Nhom_PT/Ma_PT/nhu cau/ghi chu tu ca dem. Nguoi dung chi sua phan thay doi hoac bam luu ngay. Luong nay dung cho ca import va nhap truc tiep; neu file co dong ca ngay tuong ung, dong do duoc lien ket va danh dau sau khi luu.
- Moi ky tau, ke ca nhap truc tiep, deu bi chong trung duoi transaction lock theo `Ma_CC + Ngay_Ca + Ca_KH`. Cache view `KTPT_PLAN_V25`, server `KTPT_PLAN_TWO_SHIFT_20260813`.

## 68. Quy tac NK_SC tai thoi diem lap ke hoach va xac nhan du lieu import (13/08/2026)

- Moi ke hoach, ke ca ca dem hom nay va ca ngay hom sau, deu kiem tra PT tai `Thoi_Diem_Lap_KH`. Mot PT bi loai/chan khi co NK_SC thoa `Ngay_Gio_BD <= Thoi_Diem_Lap_KH < Ngay_Gio_HT`; neu chua hoan thanh thi coi `Ngay_Gio_HT` la vo han.
- Khong dung `TG_BD/TG_KT` de kiem tra PT co sua chua, vi day la khoang bo tri sau thoi diem lap ke hoach. Hai moc nay chi dung cho trung lich bo tri PT: cung Ma_PT va hai khoang lam viec giao nhau.
- Vi du chot: lap luc 14:00 ngay 13/08/2026 cho ca dem 13/08 va ca ngay 14/08; danh sach PT cua ca hai va validate save cua ca hai cung doi chieu NK_SC tai 14:00 ngay 13/08/2026.
- Danh sach PT va validate save phai dung cung mot ket qua server. Khong duoc loc danh sach chi theo `DM_PT.Trang_thai`, vi trang thai hien tai khong thay the kha dung tai moc lap KH; chi `Thanh ly` va `Chuyen don vi` bi loai vo dieu kien.
- Truong import can kiem tra: neu da co gia tri, `focus` hoac `click` la hanh vi xac nhan hop le va bo mau vang; neu rong, focus/click khong xac nhan va validate van bat buoc nguoi dung nhap.

## 69. Ngoai le PT du kien sua xong truoc khai thac (13/08/2026)

- Hai nguon chon PT co y nghia khac nhau. Checkbox `Danh sach PT dang hoat dong` chi hien PT san sang theo NK_SC tai `Thoi_Diem_Lap_KH`. O `Bo sung Ma_PT` cho phep nguoi lap ke hoach chu dong dua PT dang sua vao vi du PT du kien hoan thanh truoc khi ca bat dau.
- Ma nhap trong `Bo sung Ma_PT` bo qua duy nhat kiem tra NK_SC. Van bat buoc ton tai trong DM_PT, dung nhom, khong vuot nhu cau va khong trung khoang bo tri voi Ma_BT khac.
- `Bo_Tri_PT.Ma_PT` giu danh sach day du de bao cao/khai thac. Cot moi `Ma_PT_Bo_Sung` chi giu cac ma duoc nhap theo ngoai le, de save ca sau va ke hoach tiep tuc khong bien chung thanh PT chon thong thuong.
- Khi sao chep ca dem sang ca ngay, `Ma_PT_Bo_Sung` phai duoc sao chep cung. Vi du GW03 bo sung cho ca dem va tiep tuc ca ngay se khong bi NK_SC tai 14:00 chan lai; neu GW03 trung Ma_BT trong khoang ca ngay thi van bao loi trung lich.

## 70. Thoi gian cap/roi du kien va xac nhan thuc te (14/08/2026)

- `KH_Tau` bo sung toi thieu `TG_CC_Du_Kien`, `TG_RC_Du_Kien`, `Thoi_Diem_Xac_Nhan`. `TG_CC/TG_RC` la moc thuc te; khi chua xac nhan, ke hoach va bao cao fallback tung moc sang thoi gian du kien.
- Du lieu cu duoc di chuyen an toan: sao chep `TG_CC/TG_RC` sang hai cot du kien, giu nguyen moc cu va xem la da xac nhan. Khong xoa/doi cho cot hien huu.
- Sheet `KTPT_Xac_Nhan_Thoi_Gian_Tau` chi gom `Ma_CC`, `Noi_Dung_Thieu`, `Lan_Dau_Phat_Hien`, `Lan_Quet_Gan_Nhat`, `Trang_Thai`. Khoa cho la mot dong/Ma_CC; quet lai chi cap nhat, khong tao trung.
- Trigger quet sau ca vao khoang 07:00 va 19:00. Quet chi tao/cap nhat danh sach cho, khong tu sua `KH_Tau` hay `Bo_Tri_PT`.
- Xac nhan CC muon hoac RC som tu cat bien dong `Bo_Tri_PT` hien co. CC som/RC muon chi mo rong neu nguoi dung chon `Dieu chinh`; neu chon `Giu nguyen` thi khong thay doi bo tri. Mo rong phai kiem tra trung va bao ro Ma_PT/Ma_BT.
- Hieu chinh gio tau giu nguyen `Ma_BT`, cap nhat dong cu tai cho va ghi `Thoi_Diem_Dieu_Chinh/Ly_Do_Dieu_Chinh`; khong phat sinh dong moi. Neu sau khi cat khong con khoang hop le, dong cu chuyen `HUY`. Chi nghiep vu thay doi PT trong ca moi tao dong lich su `DIEU_CHINH`.
- Bao cao dung moc thuc te neu co, neu thieu thi dung du kien theo tung dau. Dong tam tinh co cot `Trang thai thoi gian`; o TG_CC/TG_RC du kien to vang. Nang suat va tong gio tren dong do duoc hieu la tam tinh.
- UI `Ke hoach KT_PT` co nut `Xac nhan TG cap/roi`, bang tau cho xac nhan va lua chon giu/dieu chinh ca dau, ca cuoi. Thong bao nam cung header modal theo skill UI.
- Test local dat: cu phap cac service; contract, plan save, import Excel/PDF, report logic/async/UI, allocation, codegen, waiting-time va `ktpt_vessel_time`; `git diff --check` khong co loi whitespace.
- Chua `clasp push`, chua GitHub push, chua tao trigger tren Apps Script that va chua test ghi Google Sheet that.

## 71. Phan cong gia dinh, cho dieu dong va hang doi xac nhan chung (14/08/2026)

### 71.1 Nguyen tac lap ke hoach khi nhu cau vuot nang luc

- `Nhu_Cau_Khai_Thac` la nhu cau mong muon, khong bat buoc bang so `Ma_PT` duoc gan dau ca.
- Tong nhu cau cua nhieu tau co the vuot tong PT hien co. App chi canh bao phan thieu, khong chan luu neu khong co trung lich cua ma PT cu the.
- `Ma_PT` dau ca la phan cong gia dinh. Phan nhu cau chua co ma PT duoc xem `CHO_DIEU_DONG`.
- Muc uu tien gan voi tau/nhu cau, khong gan co dinh voi tung Ma_PT. App khong tu suy doan GW nao se bi rut.
- Chi khi nhan thong tin dieu hanh thuc te moi ghi chinh xac PT rut, thoi diem, noi di va noi nhan.

### 71.2 Vong doi xac nhan bo tri

`Bo_Tri_PT` bo sung:

| Cot | Y nghia |
| --- | --- |
| Trang_Thai_Xac_Nhan | `CHO_XAC_NHAN` hoac `DA_XAC_NHAN` |
| Thoi_Diem_Xac_Nhan_Thuc_Te | Thoi diem nguoi phu trach chot dien bien bo tri sau ca |

- Dong moi `KE_HOACH`/`PHAN_CONG`/`DIEU_CHINH` mac dinh `CHO_XAC_NHAN`.
- Du lieu da ton tai truoc migration duoc gan `DA_XAC_NHAN` de khong tao canh bao gia cho lich su.
- Ky da ket thuc ma con dong chua xac nhan phai vao hang doi. Queue khong tu sua KH_Tau hoac Bo_Tri_PT.
- Khi xac nhan TG_CC/TG_RC lam thay doi khoang TG_BD/TG_KT cua Bo_Tri_PT, dong bi thay doi phai tro lai `CHO_XAC_NHAN`; khong duoc giu trang thai da xac nhan cu cho mot khoang thoi gian moi.
- Truoc khi xac nhan, bao cao co the dung phan cong gia dinh nhung phai ghi `Tam tinh: chua xac nhan dieu dong` va hien trang thai can xem lai.

### 71.3 Sheet xac nhan chung

Chi dung mot sheet `KTPT_Xac_Nhan_KTPT`:

| Cot | Y nghia |
| --- | --- |
| Loai_Xac_Nhan | `THOI_GIAN_TAU` hoac `DIEU_DONG_PT` |
| Ma_Doi_Tuong | Khoa ghep `Loai_Xac_Nhan|Ma_CC` hoac `Loai_Xac_Nhan|Ma_BT_Goc` |
| Noi_Dung_Can_Xac_Nhan | Moc thoi gian thieu, phan cong gia dinh, cho dieu dong, so PT thieu |
| Lan_Dau_Phat_Hien | Lan dau trigger phat hien |
| Lan_Quet_Gan_Nhat | Lan quet gan nhat |
| Trang_Thai | `CHO_XAC_NHAN` hoac `DA_XAC_NHAN` |

- Du lieu cu trong `KTPT_Xac_Nhan_Thoi_Gian_Tau` duoc chuyen sang loai `THOI_GIAN_TAU`; chi xoa sheet cu sau khi da ghi du cac dong sang sheet chung.
- Mot doi tuong chi co mot dong cho. Quet lai cap nhat, khong append trung.
- Dung chung trigger sau ca luc 07:00 va 19:00. Handler moi la `KTPT_scanPendingConfirmations`; handler cu goi lai handler moi de tuong thich trigger chua kip thay.

### 71.4 Xac nhan dieu dong PT

Ba ket qua nghiep vu:

1. `GIU_NGUYEN`: phan cong gia dinh trung voi thuc te; khong phat sinh dong dieu chinh.
2. `KHONG_DUOC_DIEU_DONG`: nhu cau khong duoc bo sung den het ca; giu chenh lech de bao cao dap ung.
3. `CAP_NHAT_DIEU_CHUYEN`: nhap mot hoac nhieu su kien thuc te.

Moi su kien co thoi diem, loai/ly do dieu chinh, PT rut, PT bo sung, nhu cau sau dieu chinh va `Ma_BT_Goc` noi nhan khi chuyen PT. Server sap xep su kien tang dan theo thoi gian va tai moi moc phai tim dong `HIEU_LUC` trong chuoi `Ma_BT_Goc`.

Chuc nang xac nhan chi la lop phat hien/huong dan. Moi thay doi PT van bat buoc dung `KTPT_adjustAllocation`:

- cat dong cu thanh `HET_HIEU_LUC`;
- tao `DIEU_CHINH`, giu `Ma_BT_Goc`;
- chuyen PT cap nhat ca nguon/noi nhan va lien ket `Ma_BT_Lien_Quan`;
- kiem tra trung lich;
- ghi chuoi su kien trong script lock; neu mot su kien loi thi khoi phuc toan bo Bo_Tri_PT ve snapshot truoc giao dich.

### 71.5 UI va test

- Nut nghiep vu: `Cong viec cho xac nhan`.
- Modal full-screen co hai tab `Thoi gian tau` va `Dieu dong PT`; message nam cung header, bang chon dong va editor chi hien theo tab.
- Su kien dieu dong co the them/xoa trong modal; save bi khoa khi thieu thoi diem, loai hoac ly do.
- Test bat buoc: migration queue cu, khong tao trung khi quet, phan cong thieu vao queue, giu nguyen, khong duoc dieu dong, chuoi dieu chuyen theo thu tu, rollback toan bo, contract UI/server va trang thai tam tinh trong bao cao.
## Cap nhat 20/08/2026 - Toi uu lich tai nen khong doi nghiep vu KT_PT

- Giai doan nang cap chung cua app da doi prefetch sau dang nhap tu danh sach rong/nhieu worker sang 1 worker va tap view thuong dung; `KTPT_Plan` va `KTPT_Report` van nam trong danh sach tai truoc cua Quan ly.
- Prefetch chi chay khi browser idle va tam dung neu dang navigate, tab bi an hoac global hydration dang chay. Hover menu van tai truoc view cu the theo nhu cau.
- Global danh muc hydrate `full` mot lan sau view dau tien; bo hai request `lite -> full` lien tiep. Khong thay doi service KT_PT, schema `KH_Tau`/`Bo_Tri_PT`, logic dieu chinh, TDR hay cong thuc bao cao.
- Cache client tang `V39`; test performance, contract va regression KT_PT phai dat truoc khi dong bo Apps Script.

## Cap nhat 20/08/2026 - Hoan tat nang cap an toan chung

- Cac helper doc/ghi sheet, cache va audit dung chung da chuyen thanh ham private Apps Script; cac file `KTPT_DataSource.js`, `KTPT_MasterDataService.js` va `KTPT_VesselTimeService.js` chi doi ten tham chieu noi bo, khong doi logic Ke hoach/Bo tri PT.
- Trigger email, auto import checklist va auto archive xac minh dung `triggerUid` cua trigger da dang ky. API chay thu cong van yeu cau phien Quan ly.
- Cac nghiep vu sua chua ghi nhieu sheet dung transaction/rollback; cap nhat theo row number doi chieu lai ma ban ghi; checklist nghi thay dong ho bat buoc Quan ly xac nhan.
- Khong thay doi schema `KH_Tau`/`Bo_Tri_PT`, cong thuc nang suat, ket qua bao cao hay quy tac dieu chinh PT.
- Test local: syntax toan bo JavaScript, `check_ktpt.ps1`, 23 bo test thuong va `git diff --check` dat. Hai harness PDF actual/batch can fixture JSON qua stdin.
## 76. Chốt phương án tách KT_PT thành app riêng ngày 30/08/2026

- Người dùng xác nhận tách Kế hoạch khai thác và Bố trí PT thành một Web App Google Apps Script riêng vì nghiệp vụ còn nhiều dữ liệu cần làm rõ và nguồn kế hoạch chưa được cập nhật trực tuyến.
- App mới dùng file dữ liệu KT_PT riêng để ghi `KH_Tau`, `Bo_Tri_PT`, hàng đợi xác nhận và các danh mục KT_PT. Dữ liệu `DM_PT`, `NK_SC`, `DM_HU_HONG`, `DM_NV` của QLBT_TBI chỉ được đọc tham chiếu; hai app không cùng ghi một sheet.
- Đã lập tài liệu `KTPT_APP_SEPARATION_20260830.md`, kiểm kê 12 file `KTPT_*`, các liên kết ở `Auth_Session.js`, `WebAppUI.html`, Dashboard và trigger xác nhận.
- Đã tạo bộ mã nguồn tại `standalone/KTPT_STANDALONE`; các file nghiệp vụ giữ mốc hiện tại, riêng lớp nguồn dữ liệu được điều chỉnh tối thiểu để định tuyến hai file. Thư mục này được thêm vào `.claspignore` của QLBT_TBI để không thể bị đẩy nhầm bằng clasp hiện tại.
- Đã tạo cấu hình fail-closed, core/cache/guard ghi, phiên đăng nhập riêng và shell chỉ chứa ba màn hình KT_PT. Kiểm thử local xác nhận nguồn QLBT_TBI chỉ đọc và các lời gọi giao diện đều có hàm máy chủ trong allowlist.
- Chưa tạo Apps Script/Google Sheet/Script Properties/deployment mới; chưa sửa logic KT_PT, chưa di chuyển dữ liệu thật và chưa gỡ menu/thẻ Dashboard khỏi QLBT_TBI.
- Bước tiếp theo là tạo môi trường Test riêng, sao chép và đối chiếu dữ liệu, sau đó kiểm thử live. Chỉ gỡ KT_PT khỏi QLBT_TBI sau khi app mới vượt kiểm thử riêng.
## 77. Triển khai tách project và dữ liệu ngày 30/08/2026

- KT_PT dùng Apps Script project và Google Sheet riêng; QLBT_TBI chỉ là nguồn tham chiếu đọc cho danh mục PT, nhật ký sửa chữa, mã hư hỏng và người dùng.
- Lần mở app KT_PT đầu tiên sao chép các sheet KT_PT còn thiếu sang file mới, kể cả sheet archive theo năm; không ghi đè sheet đã tồn tại.
- QLBT_TBI không còn menu/view/RPC KT_PT, thẻ tàu, đọc `KH_Tau` ở Dashboard hoặc trigger quét xác nhận KTPT.
- Code KTPT gốc đã được xóa khỏi repository QLBT_TBI sau khi xác nhận app online cũ không còn file KTPT. App độc lập dùng bản trong thư mục ngang cấp `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`.
- Sheet KT_PT cũ trong QLBT_TBI chưa xóa. Điều kiện xóa là đối chiếu đạt số dòng, khóa `Ma_CC`/`Ma_BT` và người dùng nghiệm thu app mới.

## 78. Hoàn tất tách thư mục mã nguồn ngày 30/08/2026

- Đã dời toàn bộ app `KTPT_STANDALONE` ra ngoài `03-08-2026(524)`, tách hẳn phạm vi `clasp` và vòng đời mã nguồn khỏi QLBT_TBI.
- Đã chuyển các test nghiệp vụ/runtime KTPT đi cùng app mới; QLBT_TBI chỉ giữ test xác nhận cắt menu/RPC/Dashboard/trigger và không còn file KTPT cũ.
- Đối chiếu Apps Script API trước khi dọn xác nhận QLBT_TBI local khớp `54/54` file online và online có `0` file `KTPT_*`.
- Việc xóa sheet KT_PT cũ vẫn chưa được phép; chỉ thực hiện sau khi migration và đối chiếu dữ liệu app mới đạt.

## 79. Hoàn tất cắt dữ liệu KT_PT khỏi QLBT_TBI ngày 30/08/2026

- Người dùng xác nhận dữ liệu đã chuyển sang file KTPT mới và cho phép xóa các sheet KTPT khỏi QLBT_TBI.
- Đã xóa `KH_Tau`, `Bo_Tri_PT`, `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`, `KTPT_Xac_Nhan_KTPT` khỏi file QLBT_TBI.
- Đối chiếu sau xóa xác nhận file KTPT mới vẫn giữ đủ 7 sheet; QLBT_TBI vẫn giữ các nguồn tham chiếu chỉ đọc `DM_PT`, `DM_NV`, `DM_HU_HONG`, `NK_SC`.
- `QLBT_TBI_BACKUP_LATEST` tồn tại trước khi xóa. Deployment QLBT_TBI `@HEAD` vẫn mở được màn hình đăng nhập sau thao tác; không thay đổi mã nguồn hoặc deployment trong bước này.
