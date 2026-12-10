# UI & Frontend Specification — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan dokumen:** Panduan resmi desain UI _frontend_ (Vue 3 + Tailwind CSS) untuk sistem **Enterprise School Helpdesk & Asset Ticketing System**, yaitu studi kasus arsitektur kompleks pada laporan akhir PKL yang dibangun dengan metode **Incremental Development** (migrasi dari sistem ticketing sederhana 3 role ke sistem enterprise dengan 3 role internal + Public Guest Portal). Dokumen ini menjadi rujukan bab perancangan dan acuan token visual serta aturan pemakaian warna untuk seluruh halaman.
>
> **Kebijakan warna (direvisi 2026-12-10 — D30 di `docs/STATUS.md`):** tujuh token pada Bagian 1 tetap menjadi **lapisan brand** dan hex-nya tidak boleh diubah; palette default Tailwind **aktif** dan dipakai untuk status, feedback (termasuk pesan error/validasi), serta aksen sekunder. Permukaan brand — sidebar, kanvas, kartu, CTA, hover CTA — tetap wajib memakai token. Revisi ini menggantikan komitmen awal "hanya 7 warna" atas permintaan pengguna; riwayat keputusannya ada di D6 dan D30.
>
> **Cakupan inkremen (sudah dikonfirmasi pengguna 2026-12-04, D8 di `docs/STATUS.md`):** Persiapan 15 jam; Increment 1–4 masing-masing 45 jam; Increment 5 30 jam; laporan + buffer 50 jam; total 275 jam; satu orang; 5 jam/hari. Angka ini mengikat perencanaan bab laporan (`docs/ROADMAP.md`).
>
> Penanda **[ASUMSI]** menandai default teknis/desain yang dapat dikalibrasi; **seluruh asumsi produk A1–A30 sudah dikonfirmasi pengguna 2026-12-06** (`docs/STATUS.md` §4.2, D17–D24). Kontrak kanonikal (role, status lookup, prioritas, SLA, chat, portal tamu) wajib konsisten dengan dokumen lain — jangan mengarang di luar kontrak.

---

## 1. Design System & Color Palette

Gaya visual mengadopsi _modern SaaS dashboard_ dengan kontras tinggi antara _sidebar_ gelap dan kanvas utama yang terang. Tujuh token berikut adalah **lapisan brand wajib**; palette Tailwind dipakai untuk status, feedback, dan aksen sekunder sesuai §1.3.

| Token / Peran               | Hex         | Penggunaan                                                                                             |
| :-------------------------- | :---------- | :----------------------------------------------------------------------------------------------------- |
| **Dark Sidebar Surface**    | `#0f172a`   | Latar _sidebar_, teks _heading_, angka metrik.                                                          |
| **Main Canvas Background**  | `#f1f5f9`   | Latar halaman, _bubble chat_ masuk (_incoming_).                                                        |
| **Card & Modal Surface**    | `#ffffff`   | Kartu, tabel, _form_ (radius 16px / `rounded-2xl`).                                                     |
| **Primary Brand & CTA**     | `#2563eb`   | Tombol utama, menu/tab aktif, _bubble chat_ keluar (_outgoing_).                                        |
| **Secondary Accent & Hover**| `#3b82f6`   | _Hover_ tombol utama, garis _chart_, progres.                                                           |
| **Soft Outline & Border**   | `#93c5fd`   | _Border_ fokus input, aksen _chart_.                                                                    |
| **Soft Tint & Icon Badge**  | `#e0f2fe`   | _Icon badge_, _badge_ status ringan, _hover_ baris tabel.                                               |

### 1.1 Aturan Radius

| Elemen                        | Radius            |
| :---------------------------- | :---------------- |
| Kartu, panel, modal, tabel    | `rounded-2xl` (16px) |
| Tombol, input, select, tab    | `rounded-xl`      |
| Item menu aktif _sidebar_     | `rounded-xl`      |
| _Icon badge_ bulat            | `rounded-full`    |

### 1.2 Skala Tipografi [ASUMSI]

Keluarga huruf memakai _default_ Tailwind (`ui-sans-serif, system-ui, …`) karena belum ada keputusan _font brand_ dari pengguna; skala ukuran memakai _step_ bawaan Tailwind agar konsisten tanpa token tambahan.

| Elemen                       | Kelas default (indikatif)        | Warna teks        |
| :--------------------------- | :------------------------------- | :---------------- |
| Judul halaman (h1)           | `text-2xl font-semibold`         | `#0f172a`         |
| Sub-judul / _section_ (h2)   | `text-lg font-semibold`          | `#0f172a`         |
| Angka metrik (_metric_)      | `text-3xl font-bold`             | `#0f172a`         |
| Teks badan / isi             | `text-sm` / `text-base`          | `#0f172a`         |
| Teks sekunder / keterangan   | `text-sm` + opasitas token `#0f172a` (±60–70%) [ASUMSI] | `#0f172a` |
| Label _form_                 | `text-sm font-medium`            | `#0f172a`         |

### 1.3 Aturan Warna

1. **Lapisan brand = 7 token Bagian 1.** Sidebar (`ink`), kanvas (`canvas`), kartu/modal (`surface`), CTA (`primary`), hover CTA (`primary-hover`), border fokus (`primary-soft`), dan tint/ikon badge (`primary-tint`) **wajib** memakai token, bukan kelas palette. Hex token tidak boleh diganti.
2. **Palette Tailwind aktif** (D30) dan dipakai untuk badge status/SLA, prioritas `CRITICAL`, pesan error/validasi, notifikasi, serta aksen sekunder. Pakai **satu keluarga** palette untuk satu peran (mis. `red` untuk error dan bahaya, `emerald` untuk sukses) agar tidak muncul tiga merah berbeda dalam satu layar.
3. **Merah & hijau** khusus untuk status akhir/peringatan (`RESOLVED`, `CLOSED`, `ESCALATED`, `REJECTED_SPAM`, _overdue_) dan `CRITICAL` [ASUMSI]: alasan — kontras status tidak dapat diwakili biru tanpa menurunkan keterbacaan. Pesan error form juga memakai merah, dengan intensitas lebih ringan (tint, bukan _solid_).
4. Ikon, ilustrasi, dan grafik memakai token brand; **garis _chart_** `primary-hover` `#3b82f6`, **aksen** `primary-soft` `#93c5fd`, **isian utama** `primary` `#2563eb` (boleh dengan alpha).
5. **Dilarang menulis hex arbitrer** seperti `bg-[#123456]` atau `text-[#dc2626]`. Gunakan token brand atau kelas palette bernama; bila butuh warna di luar keduanya, **berhenti dan tandai [ASUMSI]** beserta alasannya.
6. Variasi visual (teks sekunder, garis pemisah, isian _chart_ tipis) tetap boleh memakai alpha token: `text-ink/60`, `border-ink/10`, `bg-primary/10`.

---

## 2. Global Layout & Navigasi

Seluruh halaman terautentikasi memakai **1 SPA Vue 3** (`vue-router` untuk navigasi, Apollo Client untuk data, Pinia untuk _state_ sesi/notifikasi [detail teknis]) dengan _guard_ rute berdasarkan `role`. Portal tamu berada di rute publik yang sama tetapi **tanpa** _sidebar_ maupun autentikasi.

```mermaid
flowchart LR
    subgraph SPA["1 SPA Vue 3"]
        subgraph SIDEBAR["Left Sidebar - surface gelap - lebar tetap 240px"]
            LOGO["Logo & nama: School Helpdesk"]
            MENU["Menu per role - item aktif: background primary, rounded-xl, teks putih"]
            AKUN["Kartu info akun/role + tombol Logout"]
        end
        subgraph CANVAS["Main Canvas - background kanvas utama"]
            HEADER["Top Header: judul halaman + subtitle, pencarian cepat, Notification Bell + badge, avatar"]
            CONTENT["Konten halaman - kartu surface putih, radius rounded-2xl"]
        end
    end
    GUEST["Public Guest Portal - rute publik, tanpa sidebar"]
    SPA --> GUEST
```

### 2.1 Left Sidebar (gelap, `240px` tetap)

1. **Header:** logo + nama aplikasi **"School Helpdesk"**.
2. **Navigation menu:** item aktif _highlight_ `#2563eb` dengan `rounded-xl` dan teks putih; _hover_ memakai `#3b82f6`/alpha dari `#ffffff` [ASUMSI].
3. **Bottom card:** kartu ringkas info akun (nama, role, avatar) dan tombol **Logout**.

### 2.2 Top Header Bar

- **Kiri:** judul halaman aktif + _subtitle_ singkat.
- **Kanan:** pencarian cepat, **Notification Bell** dengan _badge_ jumlah notifikasi belum dibaca (`#2563eb`), avatar pengguna.

### 2.3 Navigasi per Role

Penamaan rute di bawah adalah **default [ASUMSI]** (alasan: PRD tidak menetapkan string rute; pola dipilih agar konsisten dengan pola `/role/…` dan mudah dijaga oleh _route guard_).

| Role                | Menu _sidebar_ (urut)                                                                                      | Rute default [ASUMSI]                                                                                                                                 |
| :------------------ | :--------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPER_ADMIN`       | Dashboard, Moderation, Tickets, SLA Monitor, Schedule, Master Data, SLA Policy, Audit Log, Analytics        | `/admin/dashboard`, `/admin/moderation`, `/admin/tickets`, `/admin/sla-monitor`, `/admin/schedule`, `/admin/master-data`, `/admin/sla-policy`, `/admin/audit-log`, `/admin/analytics` |
| `TECHNICIAN`        | Dashboard, My Tickets, Jadwal, Assets                                                                       | `/technician/dashboard`, `/technician/tickets`, `/technician/schedule`, `/technician/assets`                                                            |
| `REQUESTER`         | Dashboard, My Tickets, Create Ticket                                                                        | `/requester/dashboard`, `/requester/tickets`, `/requester/tickets/create`                                                                              |
| Semua role internal | — (bukan menu, melainkan rute bersama)                                                                      | `/tickets/:id` (detail tiket, panel dibedakan per role)                                                                                                |
| Tamu publik         | Tanpa _sidebar_; akses via tautan/beranda publik                                                            | `/pengaduan`, `/pengaduan/terkirim`, `/lacak`                                                                                                          |

```mermaid
flowchart TD
    A["Login internal (password + OTP email)"] --> B{"role"}
    B --> C["super_admin<br/>Dashboard / Moderation / Tickets / SLA Monitor / Schedule / Master Data / SLA Policy / Audit Log / Analytics"]
    B --> E["technician<br/>Dashboard / My Tickets / Jadwal / Assets"]
    B --> F["requester<br/>Dashboard / My Tickets / Create Ticket"]
    G["Tamu publik - tanpa akun"] --> H["Pengaduan / Receipt / Lacak Status"]
    C & E & F --> I["Detail tiket /tickets/:id<br/>panel & aksi dibedakan per role"]
```

> Catatan: role `SUPERVISOR` dihapus dari versi ini (keputusan 2026-12-05); seluruh halaman operasionalnya (triase, manajemen tiket, monitoring SLA, kalender) dilebur ke menu `SUPER_ADMIN`.

---

## 3. Spesifikasi Halaman per Role

Setiap halaman menyebut **Route**, **Isi**, **Komponen**, dan **Aksi**. Tombol aksi perubahan status **mengikuti _state machine_ di `docs/PRD.md`**; daftar tombol yang tampil per role adalah [ASUMSI] dan wajib diverifikasi ulang ke PRD sebelum implementasi.

### A. Super Admin

#### A1. Dashboard Analitik — Route `/admin/dashboard`

- **Isi:**
  - Baris 1: 4+ `MetricCard` (mis. Total Tiket, Open, Overdue Hari Ini, Resolved Bulan Ini) — angka `#0f172a`.
  - Baris 2 (grid 65% : 35%): _chart_ tren volume tiket (garis `#3b82f6`/`#2563eb`) dengan _dropdown_ filter waktu; **Distribusi Status** berupa _horizontal progress bar_ (`#2563eb`/`#93c5fd`).
  - Baris 3: **Tiket Terbaru** (daftar dengan `icon badge` `#e0f2fe`, `StatusBadge`, waktu relatif) dan **Action Banner Card** `#2563eb` menuju antrean moderasi.
- **Komponen:** `MetricCard`, `StatusBadge`, `PriorityBadge`, `NotificationBell`, `EmptyState`.
- **Aksi:** navigasi cepat ke moderasi/tiket; filter rentang tanggal [ASUMSI].

#### A2. Moderasi Tiket Tamu/Spam — Route `/admin/moderation`

- **Isi:** antrean tiket berstatus `PENDING_VERIFICATION`; tiap baris/kartu menampilkan kode tiket, judul, identitas siswa + kelas, kontak pelapor, jumlah lampiran, waktu submit; panel detail memuat deskripsi + lampiran.
- **Komponen:** `TicketFilterBar`, `StatusBadge`, `ConfirmDialog`, `EmptyState`, `TimelineStatus`.
- **Aksi:**
  - **Verifikasi** → status berubah ke `OPEN` (masuk alur tiket internal) — lewat `ConfirmDialog`.
  - **Tolak Spam** → status `REJECTED_SPAM` — lewat `ConfirmDialog` dengan **alasan penolakan wajib diisi** [ASUMSI]: alasan — audit moderasi memerlukan jejak alasan, tanpa menambah kode status lookup.
  - **Buka detail** untuk melihat lampiran sebelum memutuskan.

#### A3. Master Data — Route `/admin/master-data`

- **Isi:** _tab_ **Pengguna & Role** (CRUD pengguna + pemilihan 1 dari 3 role internal), **Ruangan**, **Kategori**, **Aset**. Tiap _tab_: tabel data + tombol tambah (modal `rounded-2xl`), pencarian, pagination.
- **Komponen:** `TicketFilterBar` (dipakai ulang sebagai _toolbar_ tabel) [ASUMSI], `ConfirmDialog`, `EmptyState`, `AssetPicker`/`RoomPicker` (daftar sumber data).
- **Aksi:** Tambah, Ubah, Hapus (dengan `ConfirmDialog`), Aktif/Nonaktifkan.

#### A4. Kebijakan SLA — Route `/admin/sla-policy`

- **Isi:** tabel 4 prioritas → waktu _response_ & _resolution_; catatan aturan **pause saat status `PENDING`/`PENDING_VERIFICATION`**; legenda ketiga kondisi _countdown_ (aman `#2563eb`, mendekati limit `#3b82f6`, lewat limit = badge merah).
- **Komponen:** tabel data, `PriorityBadge`, `SlaCountdown` (contoh _preview_), `ConfirmDialog`.
- **Aksi:** ubah nilai SLA per prioritas (nilai awal = D18: `LOW` 8 jam/3 hari; `MEDIUM` 4 jam/2 hari; `HIGH` 2 jam/1 hari; `CRITICAL` 30 menit/4 jam; kalender 24/7).

#### A5. Audit Log — Route `/admin/audit-log`

- **Isi:** tabel read-only: waktu, aktor, aksi, objek (tiket/pengguna/aset), ringkasan detail; pagination.
- **Komponen:** `TicketFilterBar` (filter **aksi**, **aktor**, **rentang tanggal**, _search_), `EmptyState`.
- **Aksi:** filter & export CSV/PDF [ASUMSI]; versi dasar (tanpa visualisasi lanjutan).

#### A6. Analytics & Export PDF — Route `/admin/analytics`

- **Isi:** **1 rekap dashboard** (rekap per divisi/teknisi/kategori/bulan) + **1 template PDF** [ASUMSI]: alasan — sesuai pembatasan scope "analytics & PDF = 1 rekap + 1 template dulu" pada kontrak versi awal.
- **Komponen:** `MetricCard`, _chart_ (garis `#3b82f6`, aksen `#93c5fd`), tombol **Export PDF** `#2563eb`.
- **Aksi:** pilih periode → lihat rekap → **Export PDF** (progres memakai `#3b82f6`).

#### A7. Triase & Manajemen Tiket — Route `/admin/tickets`

- **Isi:**
  - `MetricCard`: Antrean Masuk, Belum Ditugaskan, Overdue Hari Ini, Kepatuhan SLA.
  - **Antrean triase:** daftar tiket baru/tanpa teknisi dengan `SlaCountdown` (hitung mundur) dan `StatusBadge`.
  - **Daftar overdue:** daftar lewat batas dengan badge merah.
  - **Tabel tiket:** `TicketFilterBar` + tabel `id`, judul, pelapor, teknisi, `StatusBadge`, `PriorityBadge`, `SlaCountdown`, tanggal, aksi.
- **Komponen:** `MetricCard`, `TicketFilterBar`, `StatusBadge`, `PriorityBadge`, `SlaCountdown`, `ConfirmDialog`, `AssetPicker`/`RoomPicker` (via form jadwal/aset), `EmptyState`.
- **Aksi** (semua perubahan konsekuensial lewat `ConfirmDialog`): **Verifikasi**, **Assign/Reassign**, **Set Prioritas**, **Jadwalkan**, **Eskalasi**, **Resolve**, **Reopen**, **Tutup** (→ `CLOSED`; ketersediaan tombol mengikuti aturan transisi status di `docs/PRD.md` — 11 status pada tabel lookup memuat `CLOSED`).

#### A8. Monitoring SLA/Overdue — Route `/admin/sla-monitor`

- **Isi:** daftar tiket lewat batas, diurutkan paling telat; tiap baris: tiket, teknisi, selisih keterlambatan, badge merah _overdue_; ringkasan jumlah per prioritas.
- **Komponen:** `SlaCountdown` (mode _overdue_), `PriorityBadge`, `ConfirmDialog`, `EmptyState`.
- **Aksi:** **Eskalasi**, **Reassign**, kirim pengingat in-app ke teknisi [ASUMSI].

#### A9. Kalender Penjadwalan — Route `/admin/schedule`

- **Isi:** **daftar jadwal** per hari/minggu (tampilan list, **bukan** grid drag-drop — tampilan minggu drag-drop adalah _future work_) [ASUMSI]: alasan — kontrak menetapkan "daftar jadwal + validasi bentrok dulu" untuk versi awal; **peringatan bentrok jadwal & jam KBM** ditampilkan sebagai banner `#e0f2fe` dengan aksen `#2563eb` + ikon, tanpa menambah warna baru.
- **Komponen:** `CalendarSchedule`, `ConfirmDialog`, `EmptyState`.
- **Aksi:** tambah/ubah/jadwalkan ulang jadwal teknisi; sistem menolak/meringankan bentrok (ruangan, teknisi, jam KBM) sebelum simpan.

### B. Technician

#### B1. Dashboard — Route `/technician/dashboard`

- **Isi:** `MetricCard` **Tugas Hari Ini**, **In Progress**, **Overdue**; daftar tugas hari ini (judul, prioritas, ruangan, `SlaCountdown`).
- **Komponen:** `MetricCard`, `StatusBadge`, `PriorityBadge`, `SlaCountdown`, `EmptyState`.
- **Aksi:** buka detail tiket.

#### B2. Daftar Tugas — Route `/technician/tickets`

- **Isi:** _filter_ `status`, `prioritas`, `kategori`, `rentang tanggal`, _search_; tabel/kartu tiket yang ditugaskan kepadanya (scope data = milik sendiri).
- **Komponen:** `TicketFilterBar`, `StatusBadge`, `PriorityBadge`, `SlaCountdown`, `EmptyState`.
- **Aksi:** buka detail; aksi perubahan status sesuai _state machine_ PRD (lihat catatan pembuka Bagian 3).

#### B3. Detail Tiket + Chat + Internal Note — Route `/tickets/:id`

- **Isi (layout ±65% : ±35%):**
  - **Panel kiri (~65%):** `ChatBox` — satu ruang percakapan per tiket (channel `ticket.{id}`), _bubble_ masuk `#f1f5f9`/teks `#0f172a`, _bubble_ keluar `#2563eb`/teks putih, _typing indicator_ **"Sedang mengetik..."**, _read receipts_, lampiran (≤5 file/pesan; jpg/jpeg/png/webp ≤5 MB; pdf/docx/xlsx ≤10 MB); **mode Internal Note**: latar `#e0f2fe` + aksen `#2563eb` + label `InternalNoteBadge`.
  - **Panel kanan (~35%):** ringkasan tiket (kode, judul, pelapor, ruangan, aset, prioritas), `StatusBadge`, `SlaCountdown`, `TimelineStatus`, jadwal pengerjaan, daftar lampiran.
- **Komponen:** `ChatBox`, `InternalNoteBadge`, `StatusBadge`, `PriorityBadge`, `SlaCountdown`, `TimelineStatus`, `AssetPicker`/`RoomPicker`.
- **Aksi:** kirim pesan; kirim/tandai **Internal Note** (hanya role internal berwenang — tidak terlihat oleh requester/tamu); ubah status sesuai _state machine_; tambah/ubah jadwal; ajukan selesai [ASUMSI urutan tombol].

#### B4. Jadwal Pengerjaan — Route `/technician/schedule`

- **Isi:** daftar jadwal milik teknisi (tanggal, jam, tiket, ruangan) + **form jadwal** (pilih tiket, tanggal, jam, ruangan) dengan **validasi bentrok** (teknisi/ruangan/ jam KBM) yang menampilkan pesan `#e0f2fe`/aksen `#2563eb` sebelum submit.
- **Komponen:** `CalendarSchedule`, `ConfirmDialog`, `EmptyState`.
- **Aksi:** tambah, ubah, batal jadwal; submit hanya lolos bila tanpa bentrok.

#### B5. Log Perbaikan Aset — Route `/technician/assets`

- **Isi:** tabel riwayat perbaikan aset (aset, tanggal, teknisi, tindakan, status aset) + form tambah riwayat.
- **Komponen:** `AssetPicker`, `TicketFilterBar` (_filter_ aset/tanggal), `ConfirmDialog`, `EmptyState`.
- **Aksi:** tambah riwayat perbaikan (versi dasar — tanpa analitik aset lanjutan) [ASUMSI field form: aset, tanggal, deskripsi tindakan, status hasil perbaikan, lampiran]: alasan — kontrak hanya menetapkan "form tambah riwayat perbaikan" tanpa rincian field.

### C. Internal Requester (Guru, Siswa, Staf TU)

#### C1. Dashboard — Route `/requester/dashboard`

- **Isi:** `MetricCard` (Tiket Aktif, Menunggu Respons, Selesai Bulan Ini, Menunggu Rating) [ASUMSI pilihan metrik]; daftar tiket terbaru; banner ajakan **+ Buat Tiket** (`#2563eb`).
- **Komponen:** `MetricCard`, `StatusBadge`, `PriorityBadge`, `EmptyState`, `NotificationBell`.
- **Aksi:** buka tiket, buka form buat tiket.

#### C2. My Tickets — Route `/requester/tickets`

- **Isi:** _header_ "My Tickets" + tombol utama **+ Ticket** (`#2563eb`); `TicketFilterBar`; daftar **kartu** tiket miliknya (`ticket_number`, judul, `StatusBadge`, `PriorityBadge`, waktu) — klik untuk membuka detail.
- **Komponen:** TicketFilterBar, StatusBadge, PriorityBadge, EmptyState. REQUESTER tidak melihat SlaCountdown atau field SLA; hanya SUPER_ADMIN dan TECHNICIAN yang berhak melihat informasi SLA sesuai otorisasi server.
- **Aksi:** filter, buka detail, buat tiket baru.

#### C3. Form Buat Tiket — Route `/requester/tickets/create`

- **Isi:** field **judul**, **deskripsi**, **kategori**, **ruangan**, **aset**; **tanpa pilihan prioritas** — prioritas default `MEDIUM` dan ditetapkan Super Admin saat triase (`setPriority`). Lampiran opsional mengikuti batas ukuran/tipe (≤5 file, total ≤50 MB per tiket) [ASUMSI]: alasan — kontrak hanya membatasi jumlah lampiran submit tamu (≤3) dan pesan chat (≤5), tidak menyebut lampiran tiket internal; keputusan 2026-12-05: requester tidak memilih prioritas agar tidak menyalahgunakan `CRITICAL`.
- **Komponen:** `RoomPicker`, `AssetPicker`, `ConfirmDialog` (batal), `EmptyState` (aset/kategori kosong).
- **Aksi:** **Simpan** (`#2563eb`), **Batal** (sekunder); validasi client-side + pesan error di bawah field.

#### C4. Detail Tiket — Route `/tickets/:id`

- **Isi (±65% : ±35%):** panel kiri `ChatBox` dengan teknisi (tanpa toggle Internal Note — **pesan `is_internal` tidak dikirim ke UI sama sekali**, bukan sekadar disembunyikan); panel kanan: `StatusBadge`, **timeline status** (`TimelineStatus`), **jadwal yang ditetapkan**, ringkasan tiket. **Tanpa** `SlaCountdown`, **tanpa** Internal Note, **tanpa** data internal (nama teknisi boleh tampil [ASUMSI]).
- **Komponen:** `ChatBox`, `TimelineStatus`, `StatusBadge`, `CsatRating`, `NotificationBell`.
- **Aksi:** kirim pesan & lampiran (≤5 file); saat status `RESOLVED`: **Rating CSAT** `CsatRating` bintang 1–5 (sekali per tiket [ASUMSI]: alasan — agar agregat CSAT tidak bias oleh rating berulang); balasan pesan.

> **Notifikasi in-app:** requester menerima toast + lonceng pada **NotificationBell** saat status berubah/ditugaskan/pesan baru; versi awal **tanpa** _browser push_ (lihat Bagian 5).

### D. Public Guest Portal (3 Layar)

Portal tamu **tanpa akun, tanpa WebSocket**, tanpa _sidebar_; tampilan publik memakai kanvas `#f1f5f9` dengan kartu `#ffffff` `rounded-2xl` [ASUMSI tata letak halaman publik: header publik ringan berisi logo + tautan "Lacak Status"]: alasan — kontrak hanya menyebut "tanpa sidebar".

```mermaid
flowchart LR
    S1["Layar 1 - Form Pengaduan Publik<br/>identitas siswa + kelas + kontak<br/>judul + deskripsi + lampiran max 3<br/>honeypot + rate limit"] --> S2["Layar 2 - Receipt<br/>kode tiket unik + instruksi simpan<br/>ringkasan pengaduan"]
    S2 --> S3["Layar 3 - Lacak Status<br/>kode tiket + verifikasi kontak<br/>timeline sederhana + balasan terbatas<br/>polling 60 detik"]
    S1 --> M["Antrean moderasi<br/>PENDING_VERIFICATION"]
    M -->|"Verifikasi (SUPER_ADMIN)"| AL["Alur tiket internal sesuai PRD"]
    M -->|"Tolak Spam"| SP["REJECTED_SPAM"]
```

#### D1. Layar 1 — Form Pengaduan Publik — Route `/pengaduan`

- **Isi field:** identitas siswa (nama + **kelas**, NIS opsional [ASUMSI — PRD hanya mensyaratkan nama + kelas]), **kontak** (email/WhatsApp), **kategori** (wajib — `tickets.category_id` NOT NULL dan rate limit dihitung per kategori), **judul**, **deskripsi**, **lampiran maksimal 3 file** (jpg/jpeg/png/webp ≤5 MB; pdf/docx/xlsx ≤10 MB); **honeypot** tersembunyi (tidak terlihat, bukan `display:none` murni [ASUMSI] agar bot sederhana terdeteksi).
- **Pesan error yang wajib jelas:**
  - Validasi field (wajib, format kontak, ukuran/tipe file, jumlah file).
  - **Rate limit** [ASUMSI: per IP 3/jam & 15/hari, honeypot] — pesan contoh: *"Terlalu banyak pengaduan dari jaringan Anda. Coba lagi dalam [waktu]."* dengan hitung mundur, tanpa mengubah token warna.
- **Komponen:** input/textarea `rounded-xl` (fokus `#93c5fd`), `ConfirmDialog` (batal), pesan error teks `#0f172a` dengan aksen `#2563eb`.
- **Aksi:** **Kirim Pengaduan** (`#2563eb`) → menuju Layar 2.

#### D2. Layar 2 — Receipt (Bukti & Kode Tiket) — Route `/pengaduan/terkirim`

- **Isi:** **kode tiket unik** ditampilkan besar dan kontras (`#0f172a`), instruksi **simpan/screenshot kode** untuk pelacakan, ringkasan (judul, waktu submit, kontak, jumlah lampiran), estimasi langkah berikutnya (verifikasi admin) tanpa menampilkan SLA.
- **Komponen:** kartu `#ffffff` `rounded-2xl`, tombol **Salin Kode** [ASUMSI], `StatusBadge` `PENDING_VERIFICATION`.
- **Aksi:** **Lacak Status** (menuju Layar 3), **Buat Pengaduan Lain**.

#### D3. Layar 3 — Lacak Status — Route `/lacak`

- **Isi:**
  - Form verifikasi: **kode tiket** + **kontak** (cocokkan dengan data submit) → baru isi tampil.
  - **Timeline status sederhana** (`TimelineStatus`, subset label yang relevan untuk tamu) — **tanpa SLA, tanpa Internal Note, tanpa data internal** (teknisi, divisi, catatan audit).
  - **Ringkasan balasan terbatas:** hanya balasan publik dari petugas; pesan `is_internal` tidak pernah ikut dikirim [ASUMSI: proteksi dilakukan di server, bukan hanya UI].
  - **Kotak balasan terbatas:** tamu dapat membalas pada tiket terverifikasi; jumlah pesan/balasan dibatasi [ASUMSI: maksimal 5 balasan per tiket agar sesuai semangat pembatasan anti-spam].
  - **Polling ±60 detik** [ASUMSI] dengan indikator terakhir diperbarui ("Diperbarui 12:33") — tanpa WebSocket.
- **Komponen:** `TimelineStatus`, `StatusBadge`, `EmptyState`, input fokus `#93c5fd`.
- **Aksi:** verifikasi kode, kirim balasan terbatas, muat ulang manual.

#### D4. Catatan Moderasi

Tiket hasil submit tamu **selalu** masuk berstatus `PENDING_VERIFICATION` dan muncul di antrean moderasi **Super Admin** (Bagian A2). Tiket baru tampil bagi internal hanya setelah **Verifikasi**; **Tolak Spam** menghasilkan `REJECTED_SPAM` dan menyembunyikannya dari pelacak publik [ASUMSI perilaku tampil setelah ditolak]: alasan — kontrak tidak merinci tampilan tiket ditolak pada Layar 3; keputusan paling konservatif adalah tidak menampilkan detail internal ke publik.

---

## 4. Komponen Reusable

Aturan struktural: **pisahkan _layout_ dari logika _state_ (Pinia) serta _query/mutation_ (Apollo)** — komponen di bawah menerima data & callback sebagai props/slot dan tidak memanggil GraphQL langsung, agar mudah diuji dan dipakai ulang. Setiap komponen **wajib dipakai di ≥2 halaman**.

| # | Komponen         | Tanggung jawab & perilaku kunci                                                                                                                                                                                                                                                              | Dipakai di (≥2 halaman)                                                                                          |
| :- | :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| 1 | `MetricCard`     | Kartu statistik: angka tebal `#0f172a`, label, keterangan tren, _icon badge_ bulat `#e0f2fe`; permukaan `#ffffff` `rounded-2xl`.                                                                                                                                                              | Dashboard super_admin, technician, requester                                                                      |
| 2 | `StatusBadge`    | Badge untuk **11 status** dari tabel lookup (tabel peta warna di bawah); prop `status` saja — label & warna terpusat.                                                                                                                                                                                      | Semua halaman daftar & detail tiket                                                                              |
| 3 | `PriorityBadge`  | Badge 4 prioritas (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) — tabel peta di bawah.                                                                                                                                                                                                                | Daftar tiket semua role, form buat tiket, kebijakan SLA                                                          |
| 4 | `SlaCountdown`   | Hitung mundur _response/resolution_; **pause** saat `PENDING`/`PENDING_VERIFICATION` (label "Dijeda"); warna: aman `#2563eb`, mendekati limit `#3b82f6`, lewat limit = **badge merah**; angka memakai _font_ tabular [ASUMSI] agar tidak "goyang".                                              | Dashboard super_admin, manajemen tiket, monitoring SLA, detail tiket                                               |
| 5 | `TicketFilterBar`| _Search_ + filter `status`, `prioritas`, `kategori`, `rentang tanggal`; **debounce** pencarian **300 ms** [ASUMSI]; tombol reset; dapat dipakai sebagai _toolbar_ tabel non-tiket (master data, audit log).                                                                                      | My Tickets, daftar tugas, manajemen tiket, master data, audit log                                                 |
| 6 | `ChatBox`        | Satu ruang per tiket (channel `ticket.{id}`); _bubble_ masuk `#f1f5f9`/teks `#0f172a`, keluar `#2563eb`/teks putih; mode **Internal Note** `#e0f2fe` + aksen `#2563eb`; _typing indicator_ "Sedang mengetik..."; _read receipts_; lampiran ≤5 file/pesan (jpg/jpeg/png/webp ≤5 MB; pdf/docx/xlsx ≤10 MB); input `rounded-xl` fokus `#93c5fd`. | Detail tiket technician, detail tiket requester, (admin bila ada akses)                                            |
| 7 | `InternalNoteBadge` | Label kecil `#e0f2fe` + teks/aksen `#2563eb` bertuliskan "Internal Note"; dirender **hanya** untuk pesan `is_internal` pada role berwenang.                                                                                                                                                 | ChatBox (mode internal), detail tiket technician                                                                  |
| 8 | `TimelineStatus` | Linimasa status: simpul aktif `#2563eb`, selesai `#93c5fd`/`#e0f2fe`, label status memakai `StatusBadge`; mode "sederhana" untuk tamu (tanpa info internal).                                                                                                                                  | Detail tiket requester/technician, layar Lacak Status, detail moderasi                                             |
| 9 | `CalendarSchedule` | Tampilan **daftar** jadwal + **peringatan bentrok** (teknisi/ruangan/jam KBM) sebagai banner `#e0f2fe` aksen `#2563eb`; tanpa grid drag-drop di versi awal.                                                                                                                                    | Kalender penjadwalan super_admin, jadwal pengerjaan technician                                                     |
| 10| `AssetPicker`    | Dropdown/pencarian aset (kode, nama, ruangan) dengan `EmptyState`; hanya menampilkan aset aktif [ASUMSI].                                                                                                                                                                                     | Form buat tiket, log perbaikan aset, detail tiket                                                                 |
| 11| `RoomPicker`     | Pilihan ruangan (kode, nama, gedung) dengan `EmptyState`.                                                                                                                                                                                                                                    | Form buat tiket, jadwal pengerjaan, master data                                                                   |
| 12| `NotificationBell` | Lonceng dengan _badge_ jumlah notifikasi belum dibaca (`#2563eb`); panel daftar notifikasi in-app (status berubah, ditugaskan, pesan baru); menandai sudah dibaca.                                                                                                                            | Top header semua role internal                                                                                    |
| 13| `EmptyState`     | Ilustrasi/ikon + pesan + aksi sekunder; memakai token `#e0f2fe`/`#2563eb` tanpa warna baru.                                                                                                                                                                                                  | Semua halaman daftar                                                                                              |
| 14| `ConfirmDialog`  | Modal `#ffffff` `rounded-2xl` atas latar `#0f172a` (alpha); konfirmasi aksi destruktif/status; fokus terkunci di dialog; tombol utama `#2563eb`.                                                                                                                                             | Moderasi, manajemen tiket, master data, hapus jadwal                                                              |
| 15| `CsatRating`     | Rating bintang 1–5 saat status `RESOLVED`; bintang terpilih `#2563eb`, kosong `#93c5fd`; sekali kirim [ASUMSI]; menampilkan pesan terima kasih setelah submit.                                                                                                                                | Detail tiket requester, ringkasan CSAT (dasar versi awal)                                                          |

### 4.1 Peta Warna `StatusBadge` (11 status)

Variasi antar-status **biru** dibedakan lewat gaya (solid/tint/outline) dan ikon — bukan warna baru.

| Status                | Label                | Gaya badge                                                                                     |
| :-------------------- | :------------------- | :--------------------------------------------------------------------------------------------- |
| `PENDING_VERIFICATION`| Pending Verification | Tint: bg `#e0f2fe`, teks `#2563eb`                                                            |
| `OPEN`                | Open                 | Outline: bg `#ffffff`, border `#93c5fd`, teks `#2563eb`                                        |
| `ASSIGNED`            | Assigned             | Tint: bg `#e0f2fe`, teks `#2563eb` + ikon                                                       |
| `SCHEDULED`           | Scheduled            | Tint + border: bg `#e0f2fe`, border `#93c5fd`, teks `#2563eb`                                   |
| `IN_PROGRESS`         | In Progress          | Solid: bg `#2563eb`, teks `#ffffff`                                                             |
| `PENDING`             | Pending              | Netral: bg `#f1f5f9`, border `#93c5fd`, teks `#0f172a`                                          |
| `ESCALATED`           | Escalated            | **Merah sekunder** [ASUMSI]                                                                     |
| `RESOLVED`            | Resolved             | **Hijau sekunder** [ASUMSI]                                                                     |
| `CLOSED`              | Closed               | **Hijau sekunder, gaya outline** [ASUMSI]                                                       |
| `REOPENED`            | Reopened             | Outline `#93c5fd`/`#2563eb` + ikon refresh (pembeda dari `OPEN`)                                 |
| `REJECTED_SPAM`       | Rejected-Spam        | **Merah sekunder** [ASUMSI]                                                                     |

> Merah/hijau mengikuti Bagian 1.3 butir 3; kelas palette-nya dipilih sekali di komponen badge (bukan diulang per halaman) dan tidak dipakai untuk elemen dekoratif. Status netral/biru tetap memakai token.

### 4.2 Peta Warna `PriorityBadge` (4 prioritas)

| Prioritas  | Gaya badge                                          |
| :--------- | :-------------------------------------------------- |
| `LOW`      | Netral: bg `#f1f5f9`, teks `#0f172a`                |
| `MEDIUM`   | Tint: bg `#e0f2fe`, teks `#2563eb`                  |
| `HIGH`     | Solid: bg `#2563eb`, teks `#ffffff`                 |
| `CRITICAL` | **Merah sekunder** [ASUMSI] (lihat Bagian 1.3 butir 4) |

---

## 5. Perilaku Real-Time & Notifikasi

1. **Chat real-time:** pesan masuk tampil **< 1 detik tanpa reload** melalui channel `ticket.{id}` (Laravel Reverb + Laravel Echo pada _frontend_); _bubble_ baru ditambahkan optimistis lalu direkonsiliasi dengan Apollo cache.
2. **Typing indicator & read receipts** hidup dalam `ChatBox` (label "Sedang mengetik..." dan status terbaca per pesan).
3. **Notifikasi in-app:** setiap perubahan status, penugasan (assign/reassign), dan pesan baru memicu **toast** (bottom-right, kartu `#ffffff` `rounded-2xl`) **dan** penambahan badge pada `NotificationBell` (`#2563eb`).
4. **Daftar tiket _live_:** perubahan status tiket ter-update pada daftar/tabel yang sedang terbuka tanpa _refresh_ (event Reverb/Echo yang memperbarui cache Apollo).
5. **Status SLA** pada `SlaCountdown` diperbarui berkala; saat masuk kondisi _overdue_, badge merah muncul langsung + notifikasi in-app.
6. **Versi awal = in-app saja.** **Browser push** baru di **Increment 5** (future work) [ASUMSI]: alasan — kontrak menetapkan notifikasi in-app dulu, push browser diinkremen terakhir.
7. **Portal tamu tanpa WebSocket:** pembaruan via **polling ±60 detik** pada Layar 3 [ASUMSI].

---

## 6. Responsif & Aksesibilitas

### 6.1 Breakpoint

| Kondisi        | Perilaku                                                                                                                                                                     |
| :------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Laptop ≥1280px** | _Sidebar_ `240px` tetap; detail tiket memakai grid **±65% : ±35%**; tabel tampil penuh.                                                                                   |
| **<1024px** [ASUMSI] | _Sidebar_ berubah menjadi **drawer** (tombol hamburger, latar `#0f172a`, item aktif tetap `#2563eb`); alasan — lebar 1280 ke bawah sudah terlalu sempit untuk 240px + konten. |
| **Mobile ≥375px**   | **Tabel berubah menjadi kartu** (`#ffffff` `rounded-2xl`, label field sebagai pengganti header kolom); grid detail tiket menjadi satu kolom (chat dulu, panel ringkasan menyusul); tombol aksi utama selebar penuh. |

### 6.2 Aksesibilitas

1. **Kontras teks:** teks `#0f172a` di atas `#ffffff`/`#f1f5f9`; teks `#ffffff` di atas `#2563eb`. `#93c5fd` **hanya** untuk border/aksen — bukan teks utama di atas putih (kontras rendah) [ASUMSI].
2. **Label form:** setiap input punya `<label>` terhubung (`for`/`id`); pesan error terhubung via `aria-describedby` dan ditampilkan dengan teks `#0f172a` + aksen `#2563eb` (bukan warna saja sebagai satu-satunya penanda).
3. **Fokus:** indikator fokus input/tombol memakai `#93c5fd` (ring/garis) dan tidak pernah dihapus.
4. **Navigasi keyboard:** menu _sidebar_, tabel (baris dapat diakses), modal `ConfirmDialog` (fokus terkunci, Esc menutup), dan `CsatRating` (panah kiri/kanan untuk bintang).
5. **Dinamis:** toast & _typing indicator_ memakai region `aria-live`; ikon lonceng punya label "Notifikasi (n belum dibaca)".
6. **Gambar/lampiran:** teks alternatif berasal dari judul file; preview gambar `jpg/jpeg/png/webp` ditampilkan sebelum kirim dengan progres `#3b82f6`.

---

## 7. Panduan untuk AI Coding Agent

Saat meminta AI _coding agent_ membangun halaman/komponen Vue 3:

1. **Rujukan wajib:** file ini (`docs/UI_SPECIFICATION.md`) beserta gambar _mockup_ (mis. hasil Stitch) yang bersangkutan; untuk logika di luar UI (state machine, kontrak GraphQL, skema tabel) rujuk `docs/PRD.md`, `docs/ARCHITECTURE.md`, dan `docs/DATABASE.md` — **jangan mengarang di luar kontrak**.
2. **Warna:** 7 token Bagian 1 adalah lapisan brand **wajib** untuk sidebar, kanvas, kartu, CTA, dan hover — jangan mengganti hex-nya. Palette Tailwind aktif dan **hanya** dipakai untuk status, feedback, dan aksen sekunder (Bagian 1.3). Jangan menulis hex arbitrer (`bg-[#...]`).
3. **Radius & proporsi:** `rounded-2xl` untuk kartu/modal/tabel, `rounded-xl` untuk tombol/input/tab, _sidebar_ `240px`, detail tiket ±65% chat / ±35% panel kanan.
4. **Pisahkan _layout_ dari logika:** komponen presentasional menerima props/slot; `query`/`mutation` Apollo dan listener Reverb/Echo dan _state_ Pinia berada di `composables`/`stores`, bukan di dalam komponen tampilan. Komponen tetap reusable di ≥2 halaman.
5. **Kontrak kanonikal:** 3 role internal + tamu publik; **11 status** dan **4 prioritas** kode lookup tidak boleh ditambah/diubah tanpa revisi kontrak; label badge sesuai tabel Bagian 4.1/4.2; portal tamu 3 layar tanpa SLA/internal note; chat satu ruang per tiket dengan mode Internal Note.
6. **Keamanan UI:** pesan `is_internal` tidak boleh dirender untuk requester/tamu — dan penyembunyian dilakukan di server, bukan hanya lewat `v-if`.
7. **Rute & aksi:** ikuti rute default Bagian 2.3; aksi status mengikuti _state machine_ `docs/PRD.md`. Bila menemukan celah keputusan yang belum ditetapkan pengguna, **tandai [ASUMSI] + alasan** — jangan memutuskan sendiri diam-diam.
8. **Inkremen:** patuhi pembatasan versi awal vs future work (in-app notifikasi dulu, kalender daftar dulu, 1 rekap analytics + 1 template PDF, audit/CSAT/riwayat aset versi dasar) agar lingkup Increment 1–5 tetap terkendali.
