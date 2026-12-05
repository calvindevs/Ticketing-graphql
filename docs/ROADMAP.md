# Development Roadmap — Enterprise School Helpdesk & Asset Ticketing System

Dokumen ini memetakan rencana implementasi proyek **Enterprise School Helpdesk & Asset Ticketing System** (5 inkremen, ±275 jam kerja) menggunakan metode **Incremental Development**, berdasarkan `docs/PRD.md` dan dokumen rancangan lainnya.

> **Status & keputusan terbaru:** `docs/STATUS.md` · **Arsitektur:** `docs/ARCHITECTURE.md` · **Kontrak API:** `docs/API_SPEC.md` · **Skema DB:** `docs/DATABASE.md` · **UI:** `docs/UI_SPECIFICATION.md`
>
> Versi lama (roadmap 26 hari / 4 minggu) diarsipkan di `docs/archive/ROADMAP-v1-26hari.MD`.

---

## 0. Keputusan Arsitektur yang Berlaku (Binding)

Keputusan berikut sudah final. Jika dokumen/kode lain bertentangan, ikuti keputusan ini dan **laporkan konfliknya**.

| Topik | Keputusan | Alasan / Tanggal |
| :--- | :--- | :--- |
| Autentikasi | **Fortify + Sanctum mode cookie/session (SPA)** + **OTP email 2 langkah**, bukan token `Bearer` | Keputusan 2026-11-24; OTP email ditambahkan pada spesifikasi enterprise |
| Database | **MySQL** (bukan SQLite) | PRD §2; `.env` test tetap SQLite `:memory:` |
| Real-time | **Laravel Reverb + Echo**, channel privat **`ticket.{id}`** | GraphQL untuk query/mutation; Reverb + Echo untuk event real-time, tanpa GraphQL subscription |
| Library PDF | **`barryvdh/laravel-dompdf`** | Keputusan 2026-11-24 |
| Tailwind | Terpasang di **`frontend/`**, bukan `backend/` | Keputusan 2026-11-24 |
| Queue/Worker | Driver **`database`** [ASUMSI] | Cukup untuk satu server tanpa biaya infra; Redis = future work |
| Akses tamu | **Endpoint terpisah** `/graphql/public` + rate limit + depth/complexity ketat | Isolasi total dari sistem internal |
| Upload lampiran | **Endpoint REST terpisah** `POST /api/attachments` [ASUMSI] | Validasi MIME/ukuran lebih jelas daripada multipart GraphQL |
| Kontrak | `docs/PRD.md` adalah sumber kebenaran aturan bisnis; `docs/API_SPEC.md` sumber kontrak GraphQL | Nama operasi tidak boleh menyimpang |

---

## 1. Alasan Pemilihan Incremental Development

Metode ini dipilih dan dipertanggungjawabkan untuk laporan PKL karena:

1. **Cocok dengan batas waktu PKL yang tetap** (±2 bulan 15 hari, 275 jam): pekerjaan dipotong menjadi potongan yang masing-masing punya batas jam, sehingga slip jadwal terlihat lebih awal.
2. **Setiap inkremen menghasilkan sistem yang berjalan dan dapat didemokan** — bukan modul setengah jadi — sehingga selalu ada bukti progres nyata untuk pembimbing dan laporan.
3. **Risiko ditangani lebih dulu pada inkremen terpisah**: kompleksitas real-time (Inkremen 2) dan akses publik (Inkremen 4) diperiksa sedini mungkin, bukan di akhir.
4. **Umpan balik per inkremen**: perbaikan arsitektur dapat dilakukan sebelum pekerjaan berikutnya menumpuk di atasnya.
5. **Sejalan dengan alur dokumen & pengujian**: bab analisis dan perancangan (dokumen ini) selesai mendahului implementasi, dan tiap inkremen memiliki rencana UAT + Definition of Done terukur sebagai bahan bab pengujian.
6. **Fondasi lebih dulu** (skema, auth, RBAC) lalu fitur bisnis, sesuai prinsip incremental: modul paling mendasar dan paling berisiko mengunci lainnya dibangun lebih dahulu.

---

## 2. Anggaran Waktu & Alokasi Jam

**Kondisi pengerjaan:** 1 orang · 5 jam kerja/hari · **full Senin–Minggu untuk mengejar** · total 275 jam.

| Fase | Jam | Hari Kerja (×5 jam) | Prioritas |
| :--- | ---: | ---: | :--- |
| Persiapan (lingkungan, konfigurasi, pemahaman dokumen, pipeline) | **15** | 3 | Wajib |
| Increment 1 — Fondasi, Auth & Master Data | **45** | 9 | **Wajib (inti)** |
| Increment 2 — Lifecycle Tiket, SLA & Chat Real-Time | **45** | 9 | **Wajib (inti)** |
| Increment 3 — Penjadwalan, Notifikasi & Audit | **45** | 9 | **Wajib (inti)** |
| Increment 4 — Public Guest Portal & Moderasi | **45** | 9 | **Target** (ciri utama studi kasus) |
| Increment 5 — Polishing, Push & Hardening | **30** | 6 | Tambahan (jika waktu cukup) |
| **Subtotal Development** | **225** | **45** | Dalam batas wajib ±210–230 jam |
| Laporan PKL + buffer | **50** | 10 | Wajib |
| **Total** | **275** | **55** | |

**Penjelasan alokasi:**

* Total development **±210–230 jam** dipenuhi oleh 15 + (4×45) + 30 = **225 jam**. Persiapan 15 jam karena proyek ini migrasi: skema, kontrak GraphQL, dan RBAC harus dipahami sebelum menulis kode.
* Increment 1–4 masing-masing 45 jam karena semuanya menyentuh tiga lapis sekaligus (backend, GraphQL, frontend). Increment 5 hanya 30 jam karena sifatnya pemrosesan akhir.
* Sisa **50 jam** untuk laporan PKL, UAT menyeluruh, dan buffer — dialokasikan terpisah agar penulisan laporan tidak "makan" jam development.
* **Kalender:** dengan 5 jam × 7 hari = **35 jam/minggu**, total 275 jam ≈ **8 minggu kerja (55 hari kerja)**. Rentang waktu 2 bulan 15 hari (±75 hari kalender) menyisakan **±20 hari kalender (≈3 minggu) sebagai buffer** penyerapan keterlambatan.

### 2.1 Kalender Indikatif (35 jam/minggu)

| Minggu | Fase | Akumulasi jam |
| :--- | :--- | ---: |
| 1 | Persiapan (15 jam) + Inkremen 1A–1B (20 jam) | 35 |
| 2 | Inkremen 1C–1E (25 jam) → **Inkremen 1 selesai** + Inkremen 2 (10 jam) | 70 |
| 3 | Inkremen 2 (35 jam) | 105 |
| 4 | Inkremen 2 selesai (10 jam) + Inkremen 3 (25 jam) | 140 |
| 5 | Inkremen 3 selesai (20 jam) + Inkremen 4 (15 jam) | 175 |
| 6 | Inkremen 4 selesai (30 jam) + Inkremen 5 (5 jam) | 210 |
| 7 | Inkremen 5 selesai (25 jam) + mulai laporan (10 jam) | 245 |
| 8 | Laporan (40 jam) → selesai | 275 (sisa 5 jam = buffer) |

> Catatan: total 8 minggu × 35 jam = 280 jam; alokasi sah 275 jam menyisakan **5 jam buffer** pada minggu 8. Angka akumulasi di atas sudah menjumlah persis 275 (225 jam development + 50 jam laporan/buffer), bukan 305. **Setiap akhir inkremen, 1–2 jam dipakai menulis catatan laporan** (bahan bab perencanaan/pengujian) agar laporan tidak menumpuk di akhir.

```mermaid
gantt
    title Rencana 5 Inkremen (275 jam / 1 orang)
    dateFormat  YYYY-MM-DD
    axisFormat  %d %b
    section Fase
    Persiapan (15 jam)        :done,    p1, 2026-12-07, 3d
    Increment 1 (45 jam)      :active,  i1, 2026-12-10, 9d
    Increment 2 (45 jam)      :         i2, after i1, 9d
    Increment 3 (45 jam)      :         i3, after i2, 9d
    Increment 4 (45 jam)      :         i4, after i3, 9d
    Increment 5 (30 jam)      :         i5, after i4, 6d
    Laporan + Buffer (50 jam) :         r1, after i5, 10d
    Buffer kalender (±20 hari) :         buf, after r1, 20d
```

*(Tanggal mulai pada diagram bersifat ilustratif; geser sesuai tanggal mulai riil.)*

---

## 3. Detail per Inkremen

Setiap inkremen berisi: **tujuan**, **cakupan modul**, **aspek optimasi/polishing**, **rencana pengujian (UAT)**, **estimasi durasi**, dan **Definition of Done (DoD) terukur**.

### Inkremen 1 — Fondasi, Auth Bertahap & Master Data (45 jam · 9 hari · Minggu 1–2)

**Tujuan:** sistem dapat dijalankan, 3 role dapat login dengan OTP, master data sekolah siap dipakai sebagai fondasi tiket. Auth dibangun **bertahap** dalam sub-inkremen 1A–1E agar setiap langkah dapat didemokan dan diuji sendiri.

**Sub-inkremen auth (total 45 jam)**

| Sub | Cakupan | Jam | Definition of Done ringkas |
| :--- | :--- | ---: | :--- |
| **1A** | Konfigurasi production-like (Laravel 12 + Lighthouse + Reverb + MySQL + queue `database`), skeleton Vue 3, pipeline GraphQL Code Generator, register/login/logout, sesi cookie, `me`, route guard 3 role | 8 | Register publik → `REQUESTER`; login/logout; unauthorized ditolak; password hashed |
| **1B** | Forgot/reset password | 4 | Token reset sekali pakai + kedaluwarsa + rate limit |
| **1C** | Verifikasi email (link bertanda tangan) | 4 | User belum verifikasi boleh login tetapi **tidak boleh membuat tiket** |
| **1D** | OTP email sebagai langkah kedua login | 8 | 6 digit, 5 menit, maks 5 percobaan, cooldown 60 detik, hashed, via queue |
| **1E** | Skema 30 tabel + seeder lookup + CRUD master data + RBAC 3 role | 21 | `migrate:fresh --seed` bersih; CRUD Ruangan/Kategori/Aset/Pengguna/SLA; otorisasi per role |

**Cakupan modul**

* Skema database seluruh 30 tabel (`docs/DATABASE.md` §2) = 15 inti + 15 lookup + seeder realistis (pengguna 3 role, ruangan, kategori, aset, kebijakan SLA).
* **15 tabel lookup + seeder idempotent**: `roles`, `ticket_statuses` + `status_transitions`, `priorities`, `asset_conditions`, `asset_statuses`, `divisions`, `notification_types`, `audit_actions`, `asset_log_actions`, `rejection_reasons`, `file_types`, `ticket_sources`, `ticket_schedule_statuses`, dan `escalation_levels` — kanonikal di `docs/LOOKUP_REFERENCE.md` §2–§3; konvensi `code` UPPER_SNAKE_CASE. Porsi ini diserap dari alokasi master data yang sudah ada, **tanpa menambah jam Inkremen 1** **[ASUMSI — bila ternyata melebihi, geser dari buffer Inkremen 1; lihat LOOKUP_REFERENCE §7]**.
* Autentikasi bertahap 1A–1E: Fortify + Sanctum cookie/session + verifikasi email + **OTP email** (parameter §5.1 PRD), guard route Vue per role.
* Master data: CRUD Ruangan, Kategori, Aset (super admin), Pengguna & Role, Kebijakan SLA.
* Skeleton aplikasi Vue 3: layout sidebar/header sesuai token warna, halaman kosong per role.
* Pipeline **GraphQL Code Generator** (schema → tipe TS → Apollo).

**Aspek optimasi/polishing:** composite index sejak migrasi awal; format error GraphQL konsisten; skeleton loading & empty state; secret/OTP tidak pernah log plaintext.

**Rencana UAT:** login ke-3 role dengan OTP benar; uji gagal (kode salah 5×, kedaluwarsa, cooldown); uji gerbang verifikasi email (belum verifikasi → createTicket ditolak); uji pembatasan role (teknisi membuka master data → ditolak); CRUD master data senilai nyata.

**Definition of Done (terukur)**

1. `php artisan migrate:fresh --seed` selesai tanpa error di MySQL (30 tabel: 15 inti + 15 lookup).
2. 3 role login sukses (password + OTP) dan 3 skenario penolakan OTP terbukti.
3. Register publik menghasilkan `REQUESTER`; akun `TECHNICIAN`/`SUPER_ADMIN` hanya dibuat Super Admin.
4. Forgot/reset password berfungsi dengan token sekali pakai.
5. Verifikasi email menegakkan gerbang `createTicket` di policy, bukan hanya UI.
6. CRUD Ruangan/Kategori/Aset/Pengguna/SLA berfungsi dan tercatat di audit-ready payload.
7. Uji otorisasi lintas role (min. 6 kasus) lolos.
8. `graphql-codegen` menghasilkan tipe TypeScript tanpa error pada build.
9. Demo luring: login → dashboard tiap role → kelola master data.
10. Seeder lookup idempotent: `php artisan migrate --seed` boleh dijalankan ulang tanpa duplikat, dan seluruh 15 tabel lookup terisi sesuai `docs/LOOKUP_REFERENCE.md` §3 (nilai `code` UPPER_SNAKE_CASE).
11. Query daftar lookup tersedia dan terproteksi sesuai `docs/API_SPEC.md` §3 (mis. `auditActions` hanya untuk super admin).

---

### Inkremen 2 — Lifecycle Tiket, SLA & Chat Real-Time (45 jam · 9 hari · Minggu 3–4)

**Tujuan:** inti sistem — siklus tiket 11 status terkunci di server, SLA berjalan, dan chat per tiket real-time dengan isolasi Internal Note.

**Cakupan modul**

* **State machine 11 status** server-enforced: aturan transisi **dibaca dari tabel `status_transitions`** (bukan enum hardcoded), divalidasi di server — rujuk `docs/PRD.md` §4.3.2 & `docs/LOOKUP_REFERENCE.md` §3.3 — + feature test seluruh transisi legal, penolakan transisi ilegal (≥10 kasus), dan syarat `requires_reason`/`requires_assignee`.
* Alur inti: requester membuat tiket (pilihan ruangan & aset) → Super Admin verifikasi/triase → assign/reassign → teknisi mulai/tahan/selesai → CSAT-ready.
* **Prioritas 4 level** (`LOW`/`MEDIUM`/`HIGH`/`CRITICAL`) + tabel `sla_policies` + countdown SLA, pause di `PENDING`/`PENDING_VERIFICATION`, alert overdue (scheduler).
* **Chat per tiket** `ticket.{id}`: pesan, lampiran (upload REST), Internal Note `is_internal`, typing indicator, read receipts.
* **Optimasi GraphQL:** query depth/complexity limit, pagination cursor untuk chat/daftar tiket, directive `@with`/batch loader anti N+1.

**Aspek optimasi/polishing:** infinite scroll chat, debounce filter daftar tiket, payload broadcast tidak pernah memuat Internal Note ke penerima yang tak berhak.

**Rencana UAT:** skenario lintas 3 role penuh (buat → verifikasi → assign → chat → tahan → lanjut → resolved → reopen → tutup); uji Internal Note tak terlihat di UI **dan** payload channel pelapor; uji transisi ilegal ditolak; uji pesan < 1 detik dua browser.

**Definition of Done (terukur)**

1. Seluruh 11 status terwujud dan seluruh baris matriks §4.3.2 terbukti lolos/tolak lewat test otomatis atas tabel `status_transitions` (≥10 transisi ilegal gagal, termasuk transisi yang melanggar syarat `requires_reason`/`requires_assignee`).
2. Dua browser saling menerima pesan chat **< 1 detik tanpa reload**.
3. Inspeksi payload channel/pesan oleh akun requester: **0 Internal Note** dan **0 field SLA internal**.
4. Countdown SLA akurat per prioritas dan terbukti pause saat status `PENDING`/`PENDING_VERIFICATION`.
5. Depth/complexity limit aktif: query melebihi batas ditolak dengan error jelas.
6. Demo penuh alur tiket inti lintas 3 role.

---

### Inkremen 3 — Penjadwalan, Notifikasi & Audit (45 jam · 9 hari · Minggu 4–5)

**Tujuan:** operasi harian terjadwal dan terawasi: kalender teknisi, notifikasi instan, jejak audit, riwayat aset, rekap + PDF pertama.

**Cakupan modul**

* **Penjadwalan:** `ticket_schedules` + master jam KBM (`kbm_slots`) + **validasi bentrok** (overlap teknisi & jam KBM) + daftar jadwal harian teknisi.
* **Notifikasi real-time** (database + broadcast `App.Models.User.{id}`) untuk seluruh pemicu PRD §4.5; lonceng notifikasi + toast in-app.
* **Audit trail** (`audit_logs`, penulisan after-commit/queue) + halaman audit log super admin.
* **Asset & location:** riwayat kerusakan per aset/ruangan (`asset_logs`) + form log perbaikan teknisi.
* **Analytics versi awal** (1 rekap dashboard) + **export PDF** (1 template, `barryvdh/laravel-dompdf`) + **CSAT versi dasar**.

**Aspek optimasi/polishing:** queue worker untuk email/notifikasi/PDF; caching master data (Apollo + Pinia + Laravel cache); index laporan waktu; ekspor PDF berjalan sebagai job.

**Rencana UAT:** dua skenario bentrok jadwal wajib gagal; setiap pemicu notifikasi terbukti tiba < 1 detik; audit log memuat aksi kunci; PDF terunduh untuk yang berhak dan **403** untuk yang tidak; CSAT hanya bisa sekali.

**Definition of Done (terukur)**

1. Validasi bentrok terbukti menolak 2 skenario uji (overlap teknisi, bentrok jam KBM).
2. ≥8 pemicu notifikasi teruji, tampil < 1 detik tanpa reload.
3. ≥8 aksi kunci tercatat di audit log lengkap dengan actor/diff/IP.
4. 1 template PDF rekap + 1 PDF detail tiket berhasil diunduh; uji 403 lolos.
5. Riwayat perbaikan aset tampil pada halaman aset/ruangan terkait.
6. Demo: dashboard analitik → jadwal → notifikasi → unduh PDF.

---

### Inkremen 4 — Public Guest Portal & Moderasi (45 jam · 9 hari · Minggu 6)

**Tujuan:** ciri utama studi kasus — akses publik 3 layar yang aman, terisolasi, dan termoderasi.

**Cakupan modul**

* **3 layar portal tamu**: Form Pengaduan Publik → Halaman Bukti & Kode Tiket → Halaman Lacak Status (`docs/PRD.md` §4.2, `docs/UI_SPECIFICATION.md` §3D).
* Kode tiket unik **hashed** + verifikasi kode & kontak pada halaman Track.
* **Endpoint publik terpisah** (`/graphql/public`) + **rate limiting** (3/jam & 15/hari per IP) + honeypot + depth/complexity ketat.
* **Alur moderasi**: antrean `PENDING_VERIFICATION` → Verifikasi (→ `OPEN`) / Tolak spam (→ `REJECTED_SPAM`) + pemulihan oleh super admin.
* Komunikasi terbatas tamu (balasan terbatas, polling ±60 detik).
* Analytics dasar: rasio tiket tamu sah vs spam.

**Aspek optimasi/polishing:** isolasi payload publik (tanpa SLA, tanpa Internal Note, tanpa data internal), pesan error ramah pengguna awam, caching ringan halaman Track; **cache tabel lookup + eager-loading relasi lookup (anti N+1)** — detail di `docs/ARCHITECTURE.md` §10 dan `docs/DATABASE.md` §4.5.

**Rencana UAT:** alur tamu end-to-end dari submit sampai track; percobaan ke-4 submit/IP ditolak; audit payload publik (min. 5 query) tidak mengandung field terlarang; spam ditolak tidak muncul di antrean teknisi.

**Definition of Done (terukur)**

1. Ketiga layar berfungsi tanpa akun, kode tiket tampil sekali lalu tidak dapat dibaca ulang dari DB plaintext.
2. Rate limit & honeypot aktif: percobaan ke-4/jam ditolak dengan pesan jelas.
3. Uji isolasi: ≥5 query publik tidak mengembalikan SLA/Internal Note/data internal.
4. Tiket spam masuk `REJECTED_SPAM` dan **tidak pernah** muncul di antrean teknisi.
5. Demo penuh: submit sebagai orang tua → moderasi → balasan → lacak status.

---

### Inkremen 5 — Polishing, Push & Hardening (30 jam · 6 hari · Minggu 7)

**Tujuan:** pengerasan akhir dan bahan serah terima; bersifat **tambahan** — Inkremen 1–4 tetap prioritas.

**Cakupan modul**

* **Browser push** (VAPID + service worker, `laravel-notification-channels/webpush`) — bila waktu tidak cukup, dicatat sebagai future work.
* Performa frontend: lazy loading/route code splitting, caching Apollo untuk master data, optimasi bundle.
* Pengerasan: introspeksi GraphQL nonaktif di produksi, rate limit final, pembersihan error/edge case.
* Uji regresi menyeluruh + perbaikan bug sisa; dokumentasi operasional (`README.md`) & bahan laporan (diagram, tabel UAT).

**Aspek optimasi/polishing:** audit checklist keamanan 3 permukaan, tuning complexity budget berdasarkan log, kapasitas chat (pagination & retention pesan).

**Rencana UAT:** regresi seluruh alur Inkremen 1–4; pengujian beban ringan (mis. 50 pesan berturut, 100 tiket) untuk memastikan tidak ada N+1 yang muncul.

**Definition of Done (terukur)**

1. Seluruh test otomatis hijau dan checklist keamanan 3 permukaan tercentang.
2. Browser push aktif **atau** dicatat resmi sebagai future work di `docs/STATUS.md`.
3. README cukup bagi orang baru menjalankan aplikasi dari nol.
4. Tidak ada bug prioritas tinggi yang terbuka; laporan PKL mencapai tahap final.

---

## 4. Prioritas Saat Waktu Terbatas

**Urutan pertahankan** (diurutkan nilai terhadap tenggat):

MVP adalah target bertahap, bukan satu paket yang harus selesai sebelum sistem dapat didemokan. Di Inkremen 1, selesaikan dan demo tiap sub-inkremen secara berurutan: 1A menjadi irisan auth pertama yang berjalan (register/login/logout); setelah itu lanjutkan 1B reset password, 1C verifikasi email, dan 1D OTP. 1E melengkapi master data dan otorisasi per fitur. Baru setelah fondasi tersebut, lanjutkan fungsi tiket di Inkremen 2 dan operasi pendukung di Inkremen 3.

1. **MVP inti (Inkremen 1–3):** auth bertahap, master data, state machine server, SLA, dan chat per tiket dengan isolasi Internal Note. Tahapan 1A–1E tetap memiliki demo dan DoD masing-masing; keberhasilan 1A tidak menunggu fitur 1B–1E.
2. **Target (Inkremen 4):** Public Guest Portal + moderasi — ciri utama studi kasus.
3. **Tambahan (Inkremen 5):** browser push, hardening, pemrosesan halus.

**Batas otorisasi per tahap:** 1A wajib melindungi sesi dan endpoint privat serta menolak pengguna tanpa sesi; route guard hanya membantu navigasi dan bukan pengganti pemeriksaan server. Kebijakan akses server untuk tiap aksi/fitur dan CRUD master data diselesaikan di 1E sebelum operasi tersebut tersedia.

**Urutan fitur yang dipotong lebih dahulu** bila jadwal makin mepet (dari yang paling aman dipotong):

1. Browser push (tetap in-app).
2. Grafik analitik (pertahankan 1 tabel rekap + 1 template PDF).
3. Tampilan kalender drag-drop (pertahankan daftar jadwal + validasi bentrok).
4. Typing indicator & read receipts (pertahankan kirim/terima pesan).
5. Komentar CSAT (pertahankan rating bintang) dan diff audit lengkap (pertahankan pencatatan aksi).
6. Lampiran dokumen non-gambar pada chat (pertahankan lampiran gambar).

**TIDAK BOLEH dikorbankan dalam kondisi apa pun** (syarat keamanan PRD §7):

* Validasi transisi status & otorisasi di sisi server (GraphQL, channel WebSocket, endpoint REST).
* Isolasi Internal Note dan SLA dari requester/tamu.
* Rate limiting + pemisahan endpoint publik.
* Penolakan transisi ilegal di backend (bukan sekadar tombol tersembunyi).

---

## 5. Risiko & Mitigasi

| # | Risiko | Dampak | Probabilitas | Mitigasi |
| :--: | :--- | :--- | :--- | :--- |
| 1 | **Jadwal molor** — pengerjaan 1 orang (275 jam), ketergantungan pada satu orang | Tinggi | Sedang | Buffer kalender ±20 hari; checkpoint mingguan melawan kalender §2.1; daftar potong §4; hentikan fitur baru begitu satu inkremen meleset >1 hari |
| 2 | **Kompleksitas real-time** (race condition, duplikasi pesan, channel bocor) | Tinggi | Sedang | Spike Reverb di awal Inkremen 2; uji dua browser + uji otorisasi channel sejak hari pertama fitur; typing indicator bersifat opsional |
| 3 | **State machine bocor** (transisi ilegal lolos) | Tinggi | Rendah | Fitur test seluruh matriks transisi; aturan di domain service, bukan resolver/UI |
| 4 | **OTP/email gagal** (SMTP lambat/gagal) | Sedang | Sedang | Pengiriman via queue + retry; kode uji dicatat di log **hanya** di environment development |
| 5 | **Spam portal publik mengganggu SLA** | Sedang | Sedang | Moderasi `PENDING_VERIFICATION` + rate limit 3 lapis (IP, siswa, honeypot); tiket spam tidak pernah masuk antrean teknisi |
| 6 | **Scope creep master data/aset** | Sedang | Tinggi | Versi dasar pada Inkremen 1 & 3; analitik aset lanjutan = future work |
| 7 | **Data jam KBM tidak tersedia/berubah** | Sedang | Sedang | Input manual master `kbm_slots`; integrasi otomatis jadwal sekolah = future work |
| 8 | **Laporan PKL tertunda** oleh development | Sedang | Sedang | 50 jam dialokasikan khusus; catatan laporan 1–2 jam setiap akhir inkremen; materi bab dari dokumen ini |
| 9 | **Beban query melambat saat data tumbuh** | Sedang | Rendah | Composite index + eager loading sejak Inkremen 1; uji beban ringan di Inkremen 5 |

---

## 6. Aturan Sinkronisasi Dokumen

* Setiap kali perilaku produk berubah: perbarui `docs/PRD.md` (+ dokumen terkait: `ARCHITECTURE`, `DATABASE`, `API_SPEC`, `UI_SPECIFICATION`) **dalam commit yang sama**, lalu perbarui `docs/STATUS.md`.
* Setiap akhir inkremen: tandai status di `docs/STATUS.md` §Fase dan isi §Handoff.
* Inkremen dianggap selesai **hanya** jika DoD terukurnya terpenuh dan terbukti di demo, bukan karena kodenya sudah ditulis.
