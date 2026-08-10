# Thiet Ke Chuc Nang Khai Thac Tau Va Bo Tri Phuong Tien

Tai lieu nay tong hop cac noi dung da thong nhat ve viec bo sung chuc nang cap nhat thoi gian tau cap/roi cau, bo tri phuong tien theo tau/bai/khac, va lap cac bao cao lien quan den dap ung khai thac, sua chua phuong tien, tinh trang phuong tien con lai va nang suat khai thac.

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
