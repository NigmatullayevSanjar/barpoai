# BARPO AI — butun platformani qo‘lda tekshirish (yig‘ma test case, 2026-11-28)

> **Qamrov:** `main` (PR #32 gacha) va `main-vxg6su` dagi commit qilinmagan o‘zgarish (Ombor → «Materiallar» obyekt bo‘yicha, smeta arxivi materiallarni ham arxivlaydi — 11-bo‘lim). Platforma egasi, super admin, support; kompaniyaning 8 roli (admin, bosh muhandis, PTO injeneri, prorab, ombor mudiri, finansist, buxgalter + admin bergan alohida ruxsatlar); barcha modullar: domen bilan kirish, obyekt, xonadon, smeta (oddiy, Form 5, fayldan reviziya), ombor (narxsiz kirim, «Chiqim», prorab sarfi), invoys narxi bilan qayta baholash, vazifa, hisobot, dalolatnoma F-2/F-3, buyurtmachi materiallari, moliya, ish haqi, narx varaqasi, billing, Telegram, audit, interfeys.
> **11-16 dagi hujjatdan farqi:** brigadir roli, akkord (brigada stavkasi), material talabnomalari yo‘q (2026-11-23); PTO injeneri qo‘shildi (D44); kompaniya domeni bilan kirish (D43); omborchi narx yozmaydi, narxni buxgalter invoysi beradi; N-02 tuzatilgan.
> **Kim uchun:** platformani qo‘lda sinovchi odam (egasi yoki QA). Kod bilish shart emas: har qatorda nima bosish va ekranda nima chiqishi yozilgan.
> **Davomiyligi:** to‘liq o‘tish — 1 ish kuni (5–7 soat). 1–9-bo‘limlar ketma-ket bajariladi (oldingi qadam natijasi keyingisiga kerak); 10–16-bo‘limlar mustaqil.
> **Batafsil manbalar:** bo‘lim oxirida havola bor. Bu hujjat ular o‘rnini bosmaydi — yig‘ma yo‘l xaritasi. Qoidalar manbai: `docs/backend/BARPO_BUSINESS_RULES.md`.

---

## 0. Sinovdan oldin

### 0.1. Muhit (15 daqiqa)

1. `git pull` (`main`).
2. `backend` papkasida: `docker compose up --build -d`. `docker compose logs migrate` → «Migratsiyalar bajarildi.», oxirgisi `039_pto_engineer_role.sql`. `docker compose ps` — `db`, `api`, `worker` ishlayapti.
3. `frontend` papkasida: `pnpm install`, so‘ng `pnpm dev`.
4. Brauzerda **faqat `http://localhost:5173`** oching. LAN IP manzil (`http://10.x.x.x:5173`) orqali kirish ishlamaydi (ma‘lum nuqson, 0.4).
5. Ixtiyoriy tezkor tekshiruv (1 daqiqa): `backend` da PowerShell’da `$env:QA_OWNER_LOGIN='...'; $env:QA_OWNER_PASSWORD='...'; npm run qa:smoke`. Natijada `"checks"` ro‘yxati, oxirgi band «Tozalash…». Yiqilsa — qo‘lda testni boshlamang, avval xabar bering.

### 0.2. Brauzer oynalari

Bir vaqtda bir nechta rol bilan ishlash uchun **4 ta alohida brauzer profili** (yoki Chrome + Edge + ikkita inkognito) oching. Bitta profilda ikkita rol bilan kirmang — cookie almashib ketadi.

| Oyna | Kim bilan ishlaydi |
|---|---|
| 1 — Egasi | platforma egasi (keyin super admin, support) |
| 2 — Admin | `qa.admin` |
| 3 — Ofis | bosh muhandis, PTO injeneri, finansist, buxgalter — navbat bilan (chiqib-kirib) |
| 4 — Dala | prorab, ombor mudiri — navbat bilan |

Har oynada F12 → Console ochiq tursin. Qizil xato chiqsa — skrinshot oling, shu qadamni «yiqildi» deb yozing.

### 0.3. Sinov ma‘lumotlari (nomlar qat’iy)

- Kompaniya: **«QA To‘liq MCHJ»**, ro‘yxat raqami **`QA-TOLIQ-2`** (albatta `QA-` bilan boshlansin — oxirida tozalash shunga qaraydi), domen **`qa-toliq`**.
- Kompaniya xodimlari kirishda **domen `qa-toliq`** + login + parol kiritadi; platforma xodimlari domen maydonini bo‘sh qoldiradi.
- Xodimlar (login → rol): `qa.admin` (admin), `qa.muhandis` (bosh muhandis), `qa.pto` (PTO injeneri), `qa.prorab` (prorab), `qa.ombor` (ombor mudiri), `qa.finansist` (finansist), `qa.buxgalter` (buxgalter).
- Parollar hech qayerga (hujjat, chat, skrinshot) yozilmaydi. Haqiqiy kompaniya nomi, INN, hisob raqami ishlatilmaydi.
- Barcha sarf, hisobot va hujjatlar **bir oy ichida** kiritilsin (dalolatnoma va ish haqi shu oy uchun tekshiriladi).

### 0.4. Ma‘lum nuqsonlar (qayta xabar qilmang)

| Kod | Nuqson |
|---|---|
| N-01 | Form 5 haqiqiy «ОБЩЕЕ» varag‘idagi «ИТОГО ПО ЛОКАЛЬНОЙ РЕСУРСНОЙ ВЕДОМОСТИ» blokini ish qatorlari sifatida import qiladi |
| N-03 | Narxsiz bosh pudratchi qatorlari «buyurtmachi» deb belgilanadi |
| K-1 | Smeta qatoridagi «Fakt» va «Umumiy» tab ombor stornosini ayirmaydi (dalolatnoma va S5 hisobotida to‘g‘ri) |
| LAN | `http://<IP>:5173` orqali login ishlamaydi — faqat `localhost` |
| BQ | Boshlang‘ich qoldiq taxminiy narxda qoladi: unga invoys yo‘q, buxgalter tuzatmaydi |
| TG | Bir xil bot tokeni bilan ikki kompyuterda stack ishlasa Telegram «Conflict: terminated by other getUpdates request» |

N-02 (bosh muhandis dalolatnomani ocholmasdi) **tuzatilgan** — 7-bo‘limda ochilishi kerak.

### 0.5. Natijani qanday yozish

Har qator uchun: **o‘tdi** / **yiqildi** / **ma‘lum nuqson** / **o‘tkazib yuborildi (sabab)**. Yiqilganda hujjat oxiridagi jadvalga yozing: ID, nima qildingiz, nima kutilgan edi, nima chiqdi, skrinshot nomi. Xatoni o‘zingiz tuzatmang.

**Raqamlar:** summalar `25 600 000` ko‘rinishida (bo‘sh joy bilan) chiqadi. Kasr vergul yoki nuqta bilan bo‘lishi mumkin — qiymat mos kelsa «o‘tdi».

---

## 1. Platforma egasi: kompaniya ochish va domen

Oyna 1, platforma egasi bilan kiring (domen maydoni bo‘sh).

| ID | Qadam | Kutilgan natija |
|---|---|---|
| P-01 | Bosh sahifa | KPI kartalari, daromad dinamikasi, kompaniyalar holati; konsolda xato yo‘q |
| P-02 | Mijozlar → «Yangi kompaniya»: nom «QA To‘liq MCHJ», ro‘yxat raqami `QA-TOLIQ-2`, kontakt ismi, telefon `901234567`; 2-qadamda domenga avval `qa_toliq` yozing | Domen maydoni ostida xato «3–32 belgi: a–z, 0–9 va chiziqcha…»; keyingi qadamga o‘tmaydi |
| P-03 | Domenni `QA-Toliq` ga almashtiring, tarif tanlang, boshlanish sanasini bo‘sh qoldiring → yarating | Kompaniya ro‘yxatda, holati «Ro‘yxatdan o‘tmagan»; kartada «Domen: qa-toliq» (kichik harfda); telefon `+998 90 123 45 67` |
| P-04 | Kompaniya kartasi → «Taklif havolasi» → nusxalang | Havola to‘liq manzil: `http://localhost:5173/register#token=…` (vergul bilan ikki manzil yoki `APP_ORIGIN=` qismi yo‘q) |
| P-05 | Oyna 2 da havolani oching | Ro‘yxatdan o‘tish formasi; ko‘k xabar «Kompaniya domeni: qa-toliq…» |
| P-06 | Login `qa.admin`, parol (6+ belgi), ism → ro‘yxatdan o‘ting | Admin paneliga kiradi; yuqorida «QA To‘liq MCHJ» |
| P-07 | Xuddi shu havolani yana oching | «Havola yaroqsiz» (bir martalik) |
| P-08 | Oyna 2: chiqing; domen **bo‘sh**, `qa.admin` + parol | «Domen, login yoki parol noto‘g‘ri.» |
| P-09 | Domen `QA-TOLIQ` (katta harf) + `qa.admin` + parol | Kiradi; keyingi kirishda domen maydoni o‘zi to‘ladi |
| P-10 | Oyna 1 → Mijozlar → kompaniya kartasi | Holat «Faol (sinov)», sinov 14 kun, keyingi davr sinov tugash sanasidan boshlanadi; avtomatik invoys **yo‘q** |
| P-11 | Tariflar; Daromad va qarz; Qarzdorlar | Xatosiz ochiladi; «QA To‘liq MCHJ» qarzdorlarda **yo‘q** (sinovda); ma‘lumot yo‘q joyda bo‘sh holat (soxta raqam emas) |

Batafsil: `DOMEN_BILLING_QOLDA_TEST_CASE_2026_11_20.md`.

## 2. Admin: xodimlar, ruxsatlar, sozlamalar

Oyna 2, `qa.admin`.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| A-01 | Chap menyu | Uch guruh: Asosiy (Bosh sahifa, Obyektlar, Smetalar, Vazifalar, Hisobotlar, Ombor, Xodimlar), Moliya (15 band), Boshqaruv (Rollar va ruxsatlar, Obuna, Kamera kuzatuvi, Integratsiyalar, Audit jurnali, Fayllar, Sozlamalar) |
| A-02 | Xodimlar → «Xodim qo‘shish» → «Rol» ro‘yxati | «PTO injeneri» bor, **«Brigadir» yo‘q** |
| A-03 | 6 xodim qo‘shing: muhandis (bosh muhandis), pto (PTO injeneri), prorab, ombor (ombor mudiri), finansist, buxgalter; har biriga boshlang‘ich parol | 6 xodim ro‘yxatda, holati «Boshlang‘ich parolni almashtiring» |
| A-04 | Yana `qa.prorab` loginli xodim qo‘shishga urining | Modal yopilmaydi; login maydoni ostida «Bu login kompaniyangizda band…» |
| A-05 | `qa.ombor` ga telefon T bering; boshqa xodimga ham T ni berishga urining | Telefon maydoni ostida «Bu telefon raqami boshqa foydalanuvchiga biriktirilgan.» |
| A-06 | Oyna 3/4: har 6 xodim bilan domen `qa-toliq` orqali bir martadan kirib parolni almashtiring | Avval faqat parolni almashtirish sahifasi; keyin har biri o‘z paneliga tushadi (PTO — «PTO paneli») |
| A-07 | `qa.ombor` bilan domen + **telefon T** + parol | Kiradi |
| A-08 | Rollar va ruxsatlar → «Prorab» qatori | Moliya sahifalari o‘chiq; narx (`prices.read`) yo‘q; hisobotni qabul qilish yo‘q. **Hech narsani o‘zgartirmang** |
| A-09 | Sozlamalar → kompaniya nomi, telefon, manzil → saqlang | «Saqlandi»; chap paneldagi nom yangilangan; domen `qa-toliq` faqat o‘qish uchun |
| A-10 | Sozlamalar → bildirishnoma toifalari | Ro‘yxat ochiladi; o‘zgartirmang |

## 3. Obyekt, zona, xonadon

Oyna 2, admin.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| O-01 | Obyektlar → «Obyekt qo‘shish»: «QA obyekt», maydon `1250.50`, buyurtmachi «QA Buyurtmachi», manzil | Obyekt kartasi; **«Brigada stavkasi» maydoni yo‘q**; «Omborlar» tabida «Asosiy ombor» avtomatik bor |
| O-02 | «Zonalar / bloklar» → «A blok», turi blok, 3 qavat; so‘ng «1-qavat», turi qavat, ota «A blok» | Blok kartasi «3 qavat»; daraxtda 1-qavat A blok ichida |
| O-03 | Blok kartasi → reja sanalari (tugash boshlanishdan oldin) | Xato: sana oralig‘i noto‘g‘ri; to‘g‘ri sana bilan saqlanadi |
| O-04 | «Xonadonlar» → raqam 1, A blok, 1-qavat, 45 m², 2 xona; raqam 2, 55 m², 3 xona | Jami 2 ta, 100 m² (server jami) |
| O-05 | Yana raqam «1» (A blok) | Rad etiladi: raqam blok ichida takrorlanadi |
| O-06 | Qavat 5 bilan xonadon (blokda 3 qavat) | Rad etiladi |
| O-07 | «Shablonni yuklab olish» → 1 qator: A blok, Kirish bo‘sh, Qavat 1, Raqam 3, Kvartira, 1 xona, 30 m² → «Excel’dan import»; so‘ng shu faylni qayta import | Preview «Yangi: 1» → 3 ta xonadon; qayta importda «O‘zgarmagan: 1», dublikat yo‘q |
| O-08 | Faylga qator: Kirish «A blok», raqam 4 → import | «Xato — Kirish: Kirish topilmadi»; «Import qilish» o‘chiq |
| O-09 | Xonadon 3 ni arxivlang | Jami 2 ta, 100 m² |
| O-10 | «Xodimlar» tabi → 6 xodimni biriktiring; ombor mudiriga «Asosiy ombor» ni ham | Hammasi ro‘yxatda; obyekt kartasidagi «Mas’ul» — prorab yoki bosh muhandis, **PTO emas** |
| O-11 | «Qavatlar progressi» tabi | Yo‘riqnoma: ish qatori yo‘q |

## 4. Smeta: oddiy smeta, reviziya, smeta yakuni

| ID | Qadam | Kutilgan natija |
|---|---|---|
| S-00 | Oyna 4, `qa.ombor` → Materiallar (obyekt «QA obyekt») → «Material qo‘shish»: «Sement», kg | Material yaratiladi. **Ro‘yxatda hozircha ko‘rinmaydi** — bu obyektda harakat yo‘q (11-bo‘limga qarang). Oyna 2 (admin) Ombor → Materiallar: «Material qo‘shish» tugmasi **yo‘q** (D18) |
| S-01 | Oyna 3, `qa.muhandis` → Smetalar → «Yangi smeta», «QA obyekt»: 1-qator **ish** «Beton quyish», m3, 100, narx 250 000, zona 1-qavat; 2-qator **material** «Sement» (katalogdan), kg, 500, narx 1 200 → saqlang | «Smeta saqlandi (reviziya 1)»; jami **25 600 000**; qatorda «Brigada stavkasi» ustuni **yo‘q** |
| S-02 | Miqdorga `5000`, narxga `1200000` yozing (saqlamang) | `5 000` va `1 200 000` ko‘rinadi |
| S-03 | «Tahrirlash»: Sement 600 → saqlang | Reviziya 2; «Reviziyalar tarixi»da 2 yozuv; jami **25 720 000** |
| S-04 | «Sarlavhani tahrirlash»: shartnoma `QA-1`, sana — oyning 1-kuni, summa **34 855 744** | Saqlanadi; reviziya **2 bo‘lib qoladi** |
| S-05 | «Sozlamalar»: «Erkin», boshqa xarajatlar 21, foyda 0, ishlab chiqarish 0, QQS 12 → «Smeta yakuni» | Ish haqi 25 000 000; pudratchi materiallari 720 000; to‘g‘ridan-to‘g‘ri 25 720 000; boshqa xarajatlar **5 401 200**; QQSsiz **31 121 200**; QQS **3 734 544**; QQS bilan **34 855 744** |
| S-06 | VMQ 583, foyda 7 emas | Rad etiladi; keyin «Erkin» 21/0/0/12 ga qaytaring |
| S-07 | «Resurslar yig‘masi» | Mehnat: Beton quyish 100 m3 / 25 000 000; Materiallar: Sement 600 kg / 720 000 |
| S-08 | «Excel eksport» (muhandis) | «Smeta» va «Resurslar yig‘masi» varaqlari; narx/summa bor; oxirida «QQS bilan jami» 34 855 744 |
| S-09 | Oyna 3, `qa.pto` → shu smeta | Narx va summa ko‘rinadi; qatorni tahrirlay oladi; «Arxivlash» **yo‘q** |
| S-10 | Oyna 4, `qa.prorab` → Smetalar → shu smeta | Hajmlar bor; narx, summa, «Smeta yakuni», «Dalolatnoma» **yo‘q**; Excel — narxsiz |
| S-11 | Oyna 4, `qa.ombor` → manzil `/app/estimates` | Ochilmaydi |
| S-12 | Admin: smetada «Arxivlash» bor (bosmang); muhandisda yo‘q | D24 |

Batafsil: `SMETA_EXCEL_TEKSHIRUV_2026_11_02.md`, `RAQAM_AJRATISH_TEST_CASES.md`.

## 5. Ombor: narxsiz kirim, chiqim, prorab sarfi

Oyna 4. Omborchi hech qayerda narx yoki so‘m ko‘rmasligi kerak.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| W-01 | `qa.ombor` → menyu | Bosh sahifa, Kirim/Chiqim, Omborlar, Transferlar, Inventarizatsiya, Materiallar, Buyurtmachi materiallari. Vazifa, Hisobot, Talabnomalar **yo‘q** |
| W-02 | Omborlar (Qoldiqlar), Asosiy ombor | Sement qatori bor; **«Reja (smeta)» ustuni yo‘q** (omborchi smeta ma‘lumotini ko‘rmaydi) |
| W-03 | Kirim/Chiqim → «Kirim»: Sement, Asosiy ombor, 1000 kg | Oynada **narx maydoni yo‘q**; «yetarli emas» kabi soxta ogohlantirish yo‘q; qoldiq 1000; hech qayerda so‘m ustuni yo‘q |
| W-04 | Oyna 3, `qa.muhandis` → Xomashyolar → Qoldiqlar | Sement: Reja 600, qoldiq 1000, «Rejadan oshgan» |
| W-05 | `qa.ombor` → «Chiqim»: Sement 300 kg → **qabul qiluvchi faqat prorablar ro‘yxatidan** (`qa.prorab`) | Harakat «Kutilmoqda»; omborda rezerv 300, mavjud 700; prorabda bildirishnoma |
| W-06 | Oyna 4, `qa.prorab` → menyu | Bosh sahifa, Obyektlar, Smetalar, Vazifalar, Xomashyolar, Hisobotlar. «Material talabnomasi» **yo‘q** |
| W-07 | Prorab → chiqimni **250 kg** qabul qiling | «Qisman»; prorabda 250, omborda 50 rezervda |
| W-08 | Qolgan 50 ni qabul qiling | «Qabul qilindi»; prorabda 300; omborda 700, rezerv 0 |
| W-09 | Prorab → «Sarf»: Sement 100 kg, smeta qatori «Sement», zona 1-qavat | Darhol **«O‘tkazildi»** (tasdiq kutilmaydi); prorabda 200. Hech kimda «Tasdiqlash» tugmasi yo‘q |
| W-10 | Oyna 2 (admin) obyekt kartasi, moliya bloki | Fakt xarajat **120 000** (100 × taxminiy 1 200 — smetadagi o‘rtacha narx) |
| W-11 | Prorab → «Qaytarish» 20 kg; ombor mudiri qabul qiladi | Omborda 720; prorabda 180 |
| W-12 | Prorab → boshqa prorab hisobini ko‘rish imkoni | Faqat o‘z hisobi |
| W-13 | Ombor mudiri → Qoldiqlar → Sement → «Minimal qoldiq» 900 | «Kam qoldi»; ombor mudirida bildirishnoma |
| W-14 | Inventarizatsiya: Sement haqiqiy 715 (hisobda 720) | Tuzatish −5; qoldiq 715; harakatlarda «Tuzatish»; **narx so‘ralmaydi** |
| W-15 | Kirim 10 kg Sement → shu kirimni «Teskari qilish» | Asl yozuv qoladi, teskari yozuv qo‘shiladi; qoldiq 715 |
| W-16 | Ombor → «Excel» eksport (ombor mudiri) | Narx/summa va smeta rejasi ustunlari yo‘q |
| W-17 | Admin → Ombor | Kirim, Chiqim, Sarf, Inventarizatsiya, Material qo‘shish tugmalari **yo‘q** (D18) |

## 6. Vazifa, hisobot, progress

| ID | Qadam | Kutilgan natija |
|---|---|---|
| T-01 | `qa.muhandis` → Vazifalar → «Vazifa qo‘shish»: «Beton quyish 1-qavat», ijrochi prorab, tekshiruvchi muhandis, yuqori, smeta qatori «Beton quyish» | Kanban «Rejada»: qator nomi va 0 % |
| T-02 | Ijrochi va tekshiruvchiga bir odam | Rad etiladi |
| T-03 | Prorab → «Boshlash», «Topshirish» | Bajarilmoqda → Tekshiruvda; muhandisda bildirishnoma |
| T-04 | Prorabda «Qabul qilish» | Yo‘q |
| T-05 | Muhandis → «Qabul qilish» izoh bilan | «Qabul qilingan»; tahrirlab/arxivlab bo‘lmaydi |
| T-06 | `qa.pto` → Vazifalar | Ro‘yxat bor, «Vazifa qo‘shish» yo‘q |
| R-01 | Prorab → Hisobotlar → kunlik: matn, zona 1-qavat, smeta qatori «Beton quyish», hajm **40**, foto | «Yuborilgan»; foto ochiladi; kartada pul/«Ishlab topilgan» **yo‘q** |
| R-02 | Prorab → o‘z hisobotida «Qabul qilish» | Tugma yo‘q |
| R-03 | `qa.pto` → Bosh sahifa | «Tekshiruvdagi hisobotlar» = 1 |
| R-04 | `qa.muhandis` → «Qaytarish» sabab bilan | «Qaytarilgan»; prorabda bildirishnoma |
| R-05 | Prorab → tuzatib «Qayta yuborish» | «Yuborilgan» |
| R-06 | `qa.pto` → «Qabul qilish» | «Qabul qilingan»; vazifada reja 100 / qabul 40 / 40 %; Qavatlar progressi: 1-qavat × Beton quyish **40 %** |
| R-07 | Muhandis → «Progressni tuzatish»: −5, sabab | Amalda 35; Qavatlar progressi 35 % |
| R-08 | Muhandis → smetada Beton quyish narxini 260 000 ga (reviziya 3) | Vazifa yangi reviziya qatoriga o‘tgan, «Eski reviziya qatori» belgisi yo‘q; qabul qilingan 35 saqlangan |

Izoh: R-08 dan keyin 7-bo‘limdagi raqamlar 260 000 narx bilan chiqadi. Raqamlar quyidagidek bo‘lishi uchun R-08 ni **bajarmang** yoki keyin reviziya 4 da narxni 250 000 ga qaytaring.

## 7. Dalolatnoma F-2/F-3 (S4)

6-bo‘limdan keyin, shu oy uchun (Beton quyish narxi 250 000).

| ID | Qadam | Kutilgan natija |
|---|---|---|
| AK-01 | `qa.buxgalter` → Smetalar → QA smeta → «Dalolatnoma (F-2/F-3)», joriy oy | Beton quyish 35 m3 / 8 750 000; Sement 100 kg / 120 000 (smeta narxida, bog‘langan sarf); to‘g‘ridan-to‘g‘ri **8 870 000**; boshqa xarajatlar 1 862 700; QQSsiz **10 732 700**; QQS 1 287 924; QQS bilan **12 020 624**; shartnomadan ≈ **34,49 %** |
| AK-02 | Sana oralig‘i: boshlanish tugashdan keyin | Xato |
| AK-03 | O‘tgan oy | «Tanlangan davrda qabul qilingan ish yo‘q» |
| AK-04 | «Excel (F-2, F-3)» | `akt-…xlsx`; F-2 va F-3 varaqlari; qiymatlar (formula emas) |
| AK-05 | Admin, finansist, **bosh muhandis**, **PTO** dalolatnomani ochadi | Hammasida ochiladi, raqamlar AK-01 dagidek (N-02 tuzatilgan) |
| AK-06 | Prorab, ombor mudiri | Tugma yo‘q |
| AK-07 | Admin → Audit jurnali | `export.estimate_act` yozuvi |

Batafsil: `S4_DALOLATNOMA_TEST_CASES.md`, `PTO_INJENER_QOLDA_TEST_CASE_2026_11_24.md`.

## 8. Moliya: invoys narxi, to‘lovlar, avans

| ID | Qadam | Kutilgan natija |
|---|---|---|
| F-01 | `qa.buxgalter` → menyu | Bosh sahifa, Birlamchi hujjatlar, Hisoblar va dalolatnomalar, Smetalar, Bank va kassa, Kontragentlar, Ish haqi, Solishtirish, Moliyaviy hisobotlar, Mablag‘ ajratish |
| F-02 | Bank va kassa → «QA kassa» (kassa) | Qoldiq 0 |
| F-03 | Kontragentlar: «QA Buyurtmachi» (buyurtmachi), «QA Yetkazuvchi» (yetkazib beruvchi), «QA Subpudrat» (subpudratchi) | «Subpudratchi» bor, «Pudratchi» yo‘q |
| F-04 | «Operatsiya»: Tushum 10 000 000, QA Buyurtmachi, QA obyekt | Kassa 10 000 000; obyekt kartasida tushum 10 000 000 |
| F-05 | Hisoblar → yetkazuvchi invoysi, QA Yetkazuvchi, **W-03 dagi 1000 kg kirimga bog‘lang** | Summa **oldindan to‘lmaydi**; izohda «Omborchi narx yozmagan, taxminiy qiymat (smeta narxi)» va 1 200 000 |
| F-06 | Summa **1 300 000** (1 300 so‘m/kg) → saqlang | Rad etilmaydi («Narx tuzatish talab qilinadi» yo‘q); «Kutilmoqda» |
| F-07 | Muhandis → smeta → Sement qatori «Fakt» | **130 500** (120 000 + farqning sarflangan ulushi 10 500). Qolgan 89 500 qoldiq qiymatiga: ombor 715 kg → 71 500, prorab 180 kg → 18 000 |
| F-08 | «To‘lash» 1 300 000, QA kassa | «To‘langan»; kassa **8 700 000**; obyekt: to‘langan 1 300 000, qarz 0 |
| F-09 | Yana 1 so‘m | «Summa hujjat qoldig‘idan oshadi» |
| F-10 | QA Subpudrat: avans 1 000 000; xizmat dalolatnomasi 3 000 000; «Avansdan yopish» | Yopishda 1 000 000 oldindan, kassa maydoni yo‘q; qoldiq qarz 2 000 000; kassa 7 700 000 (yopishda o‘zgarmaydi) |
| F-11 | Dalolatnomani «Teskari qilish» | Rad etiladi: avval avans hisobini teskari qiling |
| F-12 | Kontragentlar va Solishtirish (QA Subpudrat) | Qarz 2 000 000, avans 0 |
| F-13 | Admin → QA obyekt kartasi, moliya bloki | Reja 25 720 000; fakt **3 136 500** (sarf 130 500 + inventarizatsiya kamomadi 5 × 1 200 = 6 000 + xizmat 3 000 000); tushum 10 000 000 |
| F-14 | `qa.finansist` → menyu | Bosh sahifa, Budjetlar, Reja–fakt, Prognoz, To‘lov so‘rovlari, To‘lov kalendari, Moliyaviy hisobotlar, Narx varaqasi |
| F-15 | Budjet joriy oy 5 000 000; Reja–fakt; Prognoz | Fakt va foiz; xatosiz |
| F-16 | To‘lov so‘rovi 500 000 (QA Yetkazuvchi); buxgalter tasdiqlaydi va to‘laydi | Kutilmoqda → Tasdiqlangan → To‘langan; kalendarda bor |
| F-17 | Finansistda «To‘lash», «Avansdan yopish» | Yo‘q |
| F-18 | O‘tgan oy sanasi bilan xizmat dalolatnomasi 100 000 | Reja–fakt va budjetda o‘tgan oyda (O12) |
| F-19 | *Ixtiyoriy, alohida obyektda:* kirim → invoys (boshqa narx) → material butunlay sarflab bo‘lingach invoysni «Teskari qilish» | Farq va sarflardagi juftliklar qaytariladi; agar qiymat obyektdan chiqib ketgan bo‘lsa — «STOCK_ALREADY_MOVED» rad etish |

Batafsil: `AVANS_HISOBI_TEST_CASES.md`, `BOSQICH_2_3_4_TEST_CASES.md`.

## 9. Ish haqi

| ID | Qadam | Kutilgan natija |
|---|---|---|
| Z-01 | Buxgalter → Ish haqi → «Yangi davr»: joriy oy, QA obyekt | «Ochiq»; «Kutilayotgan akkord» bloki **yo‘q** |
| Z-02 | «Xodim qo‘shish»: prorab, oklad 2 000 000 | Prorab qatori, net 2 000 000; akkord ustunlari yo‘q |
| Z-03 | Buxgalter → «Davrni yopish» | Rad etiladi (standartda admin yopadi) |
| Z-04 | Admin → «Davrni yopish» | «Yopilgan»; mehnat hujjati yaratilgan |
| Z-05 | Admin → prorab qatori «To‘lash», QA kassa | «To‘langan»; kassa 2 000 000 ga kamaygan |
| Z-06 | Admin → Rollar va ruxsatlar → buxgalterga ish haqi yopish/to‘lash ruxsatini bering; keyingi oy davrida buxgalter yopadi; so‘ng ruxsatni qaytaring | Ruxsat bilan ishlaydi, olingach yana rad etiladi |

---

Quyidagi bo‘limlar mustaqil — istalgan tartibda.

## 10. Form 5 namuna smeta (S1–S5)

Fayl: `docs/research/NAMUNA_SMETA_FORM5_2026_11_10.xlsx` (sintetik). Admin «QA Namuna ofis» obyektini ochadi, xodimlarni biriktiradi.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| N-01a | Muhandis yoki PTO → «Excel import» | Form 5 deb taniladi |
| N-02a | «Tekshirish» | 28 qator, jami **75 537 564**; Excel jamlari farqi 0; «ИТОГО С НДС» 81 077 530,73; «П» ogohlantirishi |
| N-03a | Sozlamalar | Boshqa xarajatlar 21, QQS 12, bosh pudratchi materiallari — Buyurtmachi |
| N-04a | Smetani yaratish → «Smeta yakuni» | QQS bilan **81 077 530,73**; ish qatorlarida stavka ustuni yo‘q |
| N-05a | Ombor mudiri → shu obyekt Materiallar | Smetadagi materiallar **ko‘rinmaydi** (harakat yo‘q); muhandisda ko‘rinadi |
| N-06a | Ombor, sarf, hisobot, dalolatnoma, «Buyurtmachi materiallari» — `NAMUNA_SMETA_QOLDA_TEST_CASE_2026_11_11.md` Q-13…Q-31 bo‘yicha (brigadir qadamlarini prorab bajaradi, sarf tasdiqsiz, kirimda narx yo‘q) | Dalolatnoma **47 065 711,86** (58,05 %) — sarflar smeta qatoriga bog‘langanda |

## 11. Ombor «Materiallar» obyekt bo‘yicha va smeta arxivi (yangi, commit qilinmagan)

Egasi qarori (2026-11-28). Admin yangi «QA Mat obyekt» ochadi, muhandis va ombor mudirini biriktiradi.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| M-01 | Ombor mudiri → Materiallar, obyekt «QA Mat obyekt» | Bo‘sh holat: «Bu obyektda materiallar yo‘q: smeta yuklanmagan va ombor harakati bo‘lmagan» |
| M-02 | Muhandis → shu obyektda smeta: material «G‘isht» (dona, 100, 1 000) | Muhandisning Materiallar tabida «G‘isht» bor; **ombor mudirida yo‘q** |
| M-03 | Ombor mudiri → «Boshlang‘ich qoldiq» yoki «Kirim»: G‘isht 10 | Endi ombor mudirining Materiallar tabida «G‘isht» bor |
| M-04 | Obyekt tanlovini «QA obyekt» ga almashtiring | Faqat Sement (va shu obyektdagi boshqalar); «G‘isht» yo‘q |
| M-05 | Muhandis → «QA Mat obyekt» da 2-smeta: yangi material «Arxiv materiali» (kg, 1, 5) va «G‘isht» (1, 1 000) | Materiallarda ikkalasi bor |
| M-06 | Admin → 2-smetani «Arxivlash» (sabab bilan) | «Arxiv materiali» Materiallardan **yo‘qoladi** va qidiruvda topilmaydi; «G‘isht» qoladi (1-smetada va omborda ishlatilgan) |
| M-07 | Admin → Audit jurnali | `estimate.archive` yozuvida `archived_materials: 1` |
| M-08 | Ombor mudiri → «Material qo‘shish» bilan yangi material yarating | Yaratiladi, lekin tanlangan obyekt ro‘yxatida harakat bo‘lmaguncha ko‘rinmaydi; kirim oynasining material tanlovida topiladi |

## 12. Smetani fayldan qayta yuklash (D42)

`SMETA_REVIZIYA_OMBOR_D35_TEST_CASES.md` dagi `smeta-v1.xlsx` va `smeta-v2.xlsx`; yangi «D35 obyekt».

| ID | Qadam | Kutilgan natija |
|---|---|---|
| D42-01 | Import, «Yangi smeta», v1 | Rev. 1; «3 ta material yaratildi»; muhandisda qoldiqlarda Reja 100 / 5 / 4, «Kirim yo‘q» |
| D42-02 | Ombor mudiri: kirim Sement 120, Gips 2 (narxsiz); «D35 Sement M400» → «Shu materialmi?» → muqobil nom | Muhandisda Sement «Rejadan oshgan»; muqobil nom saqlangan |
| D42-03 | Import v2 → shu smeta, yangi reviziya | «1 ta material yaratildi» (Shag‘al); rev. 2 |
| D42-04 | Muhandis → Qoldiqlar | Sement Reja 80, qoldiq 120; Gips Reja «—», qoldiq 2; Shag‘al Reja 3; Qum yo‘q |
| D42-05 | Ikki oynada v2 ni tekshirib ketma-ket tasdiqlang | Ikkinchisi: «Smeta shu orada o‘zgargan… Faylni qayta tekshiring» |
| D42-06 | Finansist bilan import | Faqat yangi smeta |

## 13. Narx varaqasi va valyuta

| ID | Qadam | Kutilgan natija |
|---|---|---|
| NV-01 | Finansist → Narx varaqasi → QA obyekt → ustama 20 % → «Hisoblash» | Versiya 1; xonadon 1 va 2; sotuv m² narxi 1 000 ga karrali |
| NV-02 | Ustama 25 % | Versiya 2; versiya 1 tarixdan ochiladi |
| NV-03 | Xonadonsiz obyektda | Xato: xonadon yo‘q |
| NV-04 | Excel UZS va USD | Ikkalasi yuklanadi |
| NV-05 | Yuqori panel UZS/USD → USD | Jadvallar USD (2 kasr); formalar va Excel UZS; kurs yo‘q bo‘lsa tugma o‘chiq |
| NV-06 | Buxgalter, prorab → `/app/finance/pricing` | Ochilmaydi |

## 14. Rol bo‘yicha cheklovlar (salbiy tekshiruvlar)

Manzilni **qo‘lda** yozing. Kutilgan: «Bu sahifaga ruxsat yo‘q» yoki bosh sahifaga qaytadi; konsolda 403 dan boshqa xato yo‘q.

| ID | Rol | Manzil yoki amal | Kutilgan natija |
|---|---|---|---|
| RL-01 | prorab | `/app/finance`, `/app/finance/payroll` | Ochilmaydi |
| RL-02 | prorab | Obyekt kartasi, Bosh sahifa, Xomashyolar | Hech qayerda so‘m yo‘q (D20) |
| RL-03 | ombor mudiri | `/app/estimates`, `/app/tasks`, `/app/reports` | Ochilmaydi |
| RL-04 | ombor mudiri | Qoldiq, kirim, harakatlar | Narx, summa, smeta rejasi yo‘q |
| RL-05 | PTO | `/app/finance`, `/app/employees`, `/app/permissions`, `/app/settings` | Ochilmaydi; «Obyekt qo‘shish» yo‘q |
| RL-06 | PTO | Xomashyolar | Kirim/Chiqim/Storno/Inventarizatsiya yo‘q |
| RL-07 | finansist | Bank va kassada operatsiya | Tugma yo‘q |
| RL-08 | bosh muhandis | `/app/finance`; Xodimlar | Moliya ochilmaydi; xodimlar ro‘yxati bor, qo‘shish yo‘q |
| RL-09 | admin | Ombor amallari | Tugmalar yo‘q (D18), ruxsat berilsa ham |
| RL-10 | admin | Prorabga «Moliya: o‘qish» bering → prorab yangilaydi → qaytarib oling | Berilganda Moliya chiqadi; olingach yo‘qoladi |
| RL-11 | admin | PTO uchun «Smetalar: o‘zgartirish» ni o‘chiring → PTO tahrirlashga urinadi → qaytaring | Tahrirlash yo‘q, keyin yana bor |
| RL-12 | har qanday | `/app/yoq` va mavjud bo‘lmagan obyekt id | «Topilmadi» (oq ekran emas) |

## 15. Platforma: rollar, billing, tuzatish, blok

Oyna 1.

| ID | Qadam | Kutilgan natija |
|---|---|---|
| PL-01 | Texnik xodimlar → super admin va support | Ikkalasi ro‘yxatda |
| PL-02 | Super admin bilan kirish (Telegram ulanmagan) | Faqat profil va Telegram ulash (2FA majburiy) |
| PL-03 | Telegram ulangan egasi/super admin bilan kirish | Botga 6 xonali kod; 5 marta xato — kod bekor; to‘g‘ri kod — kirish |
| PL-04 | Support | Mijozlar (domen ustuni bilan), Tariflar, Daromad, Qarzdorlar, Murojaatlar, Diagnostika; yaratish, bloklash, tarif o‘zgartirish, storno yo‘q |
| PL-05 | Platforma ruxsatlari → supportga ruxsat berib qaytaring | Ta‘sir qiladi; auditda |
| PL-06 | Super admin egasini bloklashga urinadi | Rad etiladi |
| PL-07 | Kompaniya kartasi → «Tahrirlash» → domen `qa-toliq-2` | Ogohlantirish; saqlangach eski domen bilan kirish yo‘q, yangisi bilan bor; auditda `tenant.domain`; keyin `qa-toliq` ga qaytaring |
| PL-08 | Qo‘lda invoys, qisman to‘lov, ortiqcha to‘lov | Qarz kamayadi; ortiqcha qism kredit bo‘lib o‘tadi |
| PL-09 | Foydalanuvchi `qa.prorab` → «Parolni tiklash» | 30 daqiqalik bir martalik to‘liq havola; eski sessiya chiqadi |
| PL-10 | Foydalanuvchi rolini almashtirish ro‘yxati | «PTO injeneri» bor, «Brigadir» yo‘q |
| PL-11 | Tuzatish: W-15 dan boshqa ombor harakatini sabab bilan storno | Teskari yozuv; izohda «BARPO AI (<xodim>): <sabab>»; admin bildirishnoma oladi |
| PL-12 | Admin → Obuna → murojaat; egasi javob beradi | Ikkala tomonda ko‘rinadi |
| PL-13 | **Bloklash** (sabab bilan); `qa.prorab` kirishi | Kira olmaydi; admin faqat Obuna va murojaatni ko‘radi |
| PL-14 | «Qayta ochish» | Hamma narsa joyida |
| PL-15 | «Arxivlash» → «Arxivdan chiqarish» | Arxivda kirish yo‘q; chiqarilgach avvalgi domen/login bilan kiradi |
| PL-16 | Audit, kompaniya filtri | Kompaniya amallari; shartnoma summasi o‘rnida «o‘zgargan» belgisi |
| PL-17 | Diagnostika | Xatolar, Telegram bot, CBU kursi holati |
| PL-18 | *Texnik, ixtiyoriy:* sinovi tugagan, to‘lanmagan kompaniyani worker avtomatik bloklashi (D33) | «Bloklangan»; to‘lov ochadi; qo‘lda blokni to‘lov ochmaydi (sanani dasturchi o‘zgartiradi) |

Batafsil: `PLATFORMA_ROLLARI_D21_TEST_CASES.md`, `DOMEN_BILLING_QOLDA_TEST_CASE_2026_11_20.md`.

## 16. Interfeys, bildirishnoma, Telegram, audit

| ID | Qadam | Kutilgan natija |
|---|---|---|
| UI-01 | Til RU: Bosh sahifa, Smeta, Ombor, Moliya, Profil | Hamma yozuv ruscha; `page.xxx` kalitlari yo‘q; PTO — «Инженер ПТО» |
| UI-02 | Profil → Shrift → Katta, yangilang; keyin O‘rtacha | Saqlanadi |
| UI-03 | Summa maydoniga `3000000`, `65,4`, `1250.50` | `3 000 000`, `65,4`, `1 250.50` |
| UI-04 | Qidiruv va sahifalash (Obyektlar, Harakatlar, Birlamchi hujjatlar) | Ishlaydi; jamlar serverdan |
| UI-05 | ≈ 375 px kenglik | Menyu tugma orqali; gorizontal aylantirish yo‘q |
| UI-06 | Qo‘ng‘iroqcha — prorab, muhandis, ombor mudiri | Chiqim/qaytarish/hisobot xabarlari; bosilganda manba sahifa ochiladi |
| UI-07 | Admin → Bosh sahifa filtrlari | KPI va grafiklar filtrga mos |
| UI-08 | Prorab → Bosh sahifa | Pul yo‘q; hajm va vazifalar bor |
| UI-09 | Telegram (bot sozlangan bo‘lsa): prorab, PTO, ombor mudiri ulaydi | Menyu rolga mos: prorabda «Material so‘rash» yo‘q; PTO: Obyektlar, Hisobotlar, Bildirishnomalar, Profil |
| UI-10 | Prorab botdan hisobot yuboradi | Saytda «Yuborilgan» hisobot |
| UI-11 | Audit jurnali → filtr va Excel | Amallar ijrochi nomi bilan; Excel yuklanadi |
| UI-12 | Fayllar | Hisobot fotosi ochiladi |
| UI-13 | Chiqish → orqaga tugmasi | Login sahifasi |
| UI-14 | Boshqa origin’dan chiqish (masalan, `127.0.0.1:5173`) | Chiqish ishlaydi (PR #25) |

Batafsil: `TUGMA_SHRIFT_TEST_CASES.md`, `FIKR_2026_10_12_TEST_CASES.md`.

---

## 17. Tozalash (majburiy)

1. Hamma oynalardan chiqing.
2. `backend` papkasida: `npm run qa:cleanup -- QA-TOLIQ-2` (boshqa `QA-` kompaniyalar ochilgan bo‘lsa — `npm run qa:cleanup -- --all-qa`). Natijada `"deleted": true`.
3. Egasi → Mijozlar: «QA To‘liq MCHJ» yo‘q; `qa-toliq` + `qa.admin` bilan kirish — «Domen, login yoki parol noto‘g‘ri.»
4. `docker compose ps` — hamma konteyner ishlayapti; haqiqiy kompaniyalar joyida.

## 18. Natijalar

**Yig‘ma:** jami ___ qator · o‘tdi ___ · yiqildi ___ · ma‘lum nuqson ___ · o‘tkazib yuborildi ___
**Sinovchi:** ________ **Sana:** ________ **Commit:** `git rev-parse --short HEAD` → ________

| ID | Nima qilindi | Kutilgan | Haqiqiy natija | Skrinshot |
|---|---|---|---|---|
| | | | | |
