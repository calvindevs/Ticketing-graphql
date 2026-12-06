# Project Status — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan:** menjawab "kita di mana, langkah berikutnya apa?" dalam waktu kurang dari satu menit.
> **Aturan agent:** baca file ini *sebelum* mulai kerja. Perbarui dalam **commit yang sama** dengan perubahan yang mengubah kondisi di bawah.
> **Handoff:** sebelum berhenti, tulis ulang **§7 Session Handoff** — itu cara agent berikutnya (OpenCode atau Antigravity) melanjutkan.
> **Terakhir diperbarui:** 2026-12-06

---

## 1. Fase Saat Ini

Spesifikasi sistem enterprise **v2.1** (3 role internal, auth bertahap 1A–1E, eskalasi satu level) **selesai diselaraskan dan seluruh keputusan terbuka sudah dikonfirmasi pengguna (2026-12-06)** pada branch `docs/enterprise-spec-v2`. Posisi: **dokumentasi v2.1 siap di-PR.** Implementasi v2.1 belum dinyatakan selesai; working tree memuat perubahan kode GraphQL yang belum di-commit dan belum diaudit kesesuaiannya dengan spesifikasi. Jangan menyimpulkan status implementasi dari keberadaan berkas saja.

| Fase | Cakupan | Status |
| :--- | :--- | :--- |
| **Spesifikasi v2.1** | PRD, ARCHITECTURE, DATABASE, API_SPEC, ROADMAP, UI_SPECIFICATION, LOOKUP_REFERENCE, STATUS | ✅ Diselaraskan & dikonfirmasi (2026-12-06) |
| **Persiapan (15 jam)** | Lingkungan, pipeline codegen, pemahaman skema | ⚪ Belum dimulai |
| **Increment 1A–1E (45 jam)** | Auth bertahap (register/login → reset → verifikasi email → OTP) + master data + RBAC 3 role | ⚪ Belum dimulai |
| **Increment 2–5** | Inti tiket/SLA/chat → jadwal/audit → portal tamu → polishing | ⚪ Belum dimulai |

**Kode yang ada saat ini** berasal dari sistem versi lama (hari 1–3 roadmap 26 hari) dan **sebagian sudah tidak sesuai** dengan spesifikasi v2.1 — lihat §3.

---

## 2. Yang Sebenarnya Ada di Kode (diverifikasi lewat pencarian, bukan ingatan)

### Backend — `backend/`

| Area | Kondisi |
| :--- | :--- |
| Framework | Laravel 12, PHP ^8.2, terpasang & berjalan |
| GraphQL | `nuwave/lighthouse` ^6.74 + `mll-lab/laravel-graphiql`; route `/graphql` & `/graphiql` terdaftar |
| Schema | `graphql/schema.graphql` — dasar `User`/`me`; **ada perubahan tak ter-commit** untuk Conversation/Message/Ticket/TicketMilestone/User (kerja sesi lain, JANGAN disentuh di branch dokumentasi) |
| Auth | ✅ Fortify + Sanctum cookie/session, `'views' => false`, `statefulApi()` — **belum ada OTP email** |
| Real-time | ✅ `laravel/reverb` ^1.0 terpasang & terkonfigurasi; `routes/channels.php` masih default (hanya `App.Models.User.{id}`) — **channel `ticket.{id}` belum ada** |
| Migrasi | `users`, sesi/otp bawaan, `tickets`, `ticket_milestones`, `conversations`, `messages` (**skema lama 5 status**) — **tabel v2 (rooms, categories, assets, asset_logs, sla_policies, ticket_schedules, kbm_slots, attachments, otp_tokens, audit_logs, push_subscriptions) BELUM ADA** |
| Model/Seeder | `User`, `Ticket`, `TicketMilestone`, `Conversation`, `Message` + factory & seeder (skema lama) |
| Test | `LoginTest` (3 test) + `MeQueryTest` (2 test) — lulus |
| PDF | ❌ `barryvdh/laravel-dompdf` belum dipasang |
| Queue | Konfigurasi bawaan; worker produk untuk OTP/notifikasi/PDF belum ada |

### Frontend — `frontend/`

| Area | Kondisi |
| :--- | :--- |
| Stack | Vue 3.5 + Vite + TypeScript (template awal) |
| App | `App.vue` masih template HelloWorld |
| Belum ada | `vue-router`, Pinia, Apollo Client, laravel-echo, Tailwind (di `frontend/`), GraphQL Code Generator, seluruh halaman & komponen |

### Dokumentasi

| File | Kondisi |
| :--- | :--- |
| `docs/PRD.md` | ✅ v2.1 enterprise (2026-12-05) — sumber kebenaran aturan bisnis, 3 role |
| `docs/ARCHITECTURE.md` | ✅ v2.1 — arsitektur, 4 sequence diagram, otorisasi 3 role |
| `docs/DATABASE.md` | ✅ v2.1 — ERD + 30 tabel target (15 inti + 15 lookup) |
| `docs/LOOKUP_REFERENCE.md` | ✅ v2.1 — isi kanonikal lookup: 3 role, 27 baris transisi, 2 level eskalasi |
| `docs/API_SPEC.md` | ✅ v2.1 — kontrak GraphQL internal/publik, auth REST bertahap |
| `docs/ROADMAP.md` | ✅ v2.1 — 5 inkremen (Inkremen 1 dipecah 1A–1E), 275 jam, DoD, risiko |
| `docs/UI_SPECIFICATION.md` | ✅ v2.1 — token warna **tetap sama**, halaman 3 role + portal tamu |
| `docs/STATUS.md` | ✅ file ini |
| `docs/LEARNING_RULES.md` | ✅ disinkronkan ke istilah v2 |
| `docs/archive/*` | 📦 5 versi sistem lama (bahan analisis "kondisi lama" laporan PKL) |

---

## 3. Kesenjangan Spesifikasi vs Kode (jangan menganggap ini sudah bekerja)

Semua di bawah ini **ada di dokumen v2 tetapi belum terverifikasi implementasinya**. Working tree juga memuat perubahan GraphQL yang belum di-commit; perubahan tersebut belum diperiksa dalam pembaruan STATUS ini.

1. **OTP email 2 langkah** — belum ada tabel `otp_tokens`, endpoint, maupun queue email.
2. **Skema database v2** — 30 tabel target (15 inti + 15 lookup); skema lama (`conversations`, `ticket_milestones`, enum status 5) belum dimigrasikan.
3. **State machine 11 status** — tidak ada validasi transisi server sama sekali (baik lama maupun baru).
4. **RBAC 3 role** — `users.role` di kode masih enum `user/admin/agent` (3 role lama), belum `SUPER_ADMIN/TECHNICIAN/REQUESTER`; belum ada policy. Role `SUPERVISOR` tidak dipakai.
5. **SLA & prioritas `critical`** — tabel `sla_policies`, countdown, pause, overdue alert belum ada.
6. **Chat `ticket.{id}` + Internal Note** — masih desain; channel `ticket.{id}` belum ada.
7. **Public Guest Portal** — 3 layar, endpoint publik, rate limit, moderasi spam: semua belum ada.
8. **Penjadwalan & jam KBM, notifikasi in-app, audit log, asset/riwayat, CSAT, analytics/PDF** — belum ada.
9. **Seluruh frontend** — belum ada satu pun halaman v2.

---

## 4. Keputusan & Asumsi

### 4.1 Keputusan yang Sudah Final (jangan dibuka lagi)

| # | Keputusan | Status |
| :--: | :--- | :--- |
| D1 | **MySQL** (bukan SQLite); test suite tetap SQLite `:memory:` | ✅ 2026-11-24 |
| D2 | **Reverb** dipasang sejak awal | ✅ 2026-11-24 |
| D3 | **Auth: Fortify + Sanctum cookie/session SPA** + OTP email (OTP ditambahkan pada spesifikasi v2) | ✅ 2026-11-24 / v2 |
| D4 | **PDF: `barryvdh/laravel-dompdf`** | ✅ 2026-11-24 |
| D5 | **Tailwind di `frontend/`** (bukan `backend/`) | ✅ 2026-11-24 |
| D6 | **Token warna UI tetap** persis sistem lama: `#0f172a`, `#f1f5f9`, `#ffffff`, `#2563eb`, `#3b82f6`, `#93c5fd`, `#e0f2fe` | ✅ kebutuhan eksplisit pengguna |
| D7 | **Status `CLOSED`**: terdefinisi — manual (Super Admin), **auto-close 72 jam setelah `RESOLVED`**, dan `CLOSED → REOPENED` hanya Super Admin. *(Jawaban atas D7 lama yang belum terjawab.)* | ✅ 2026-12-04 (nilai 72 jam = [ASUMSI]); role diperbarui 2026-12-05 |
| D8 | **Jumlah personel & hari kerja:** 1 orang, 5 jam/hari, full Senin–Minggu | ✅ 2026-12-04 |
| D9 | **Chat = satu ruang per tiket** (`messages.is_internal`), menggantikan dua ruang `user_admin`/`agent_admin` | ✅ 2026-12-04 (spesifikasi v2) |

**D10 — Pilihan domain disimpan sebagai tabel lookup dengan foreign key ke `code`; tidak memakai SQL `ENUM` maupun GraphQL enum. Real-time memakai Laravel Reverb + Echo, tanpa GraphQL subscription.** Dikonfirmasi pengguna 2026-12-04.

| # | Keputusan | Status |
| :--: | :--- | :--- |
| D11 | **Role internal = 3**: `SUPER_ADMIN`, `TECHNICIAN`, `REQUESTER`. `SUPERVISOR` dihapus dari versi ini; tugas dispatcher dilebur ke `SUPER_ADMIN`. `GUEST`/`SYSTEM` tetap kode khusus transisi, bukan role akun. | ✅ 2026-12-05 |
| D12 | **Eskalasi satu level**: `NONE` + `L1` (`TECHNICIAN` → `SUPER_ADMIN`); `L2` dihapus. | ✅ 2026-12-05 |
| D13 | **Auth bertahap**: register/login/logout → forgot/reset → verifikasi email → OTP email (2FA). Verifikasi email ditempatkan **sebelum** OTP. Gerbang: boleh login, belum boleh membuat tiket sampai email terverifikasi. | ✅ 2026-12-05 |
| D14 | **Registrasi publik terbuka** untuk email apa pun (tanpa allowlist domain) dan selalu menghasilkan `REQUESTER`; akun `TECHNICIAN`/`SUPER_ADMIN` hanya dibuat Super Admin. | ✅ 2026-12-05 |
| D15 | **Requester tidak memilih prioritas**; default `MEDIUM`, ditetapkan Super Admin saat triase (`setPriority`). | ✅ 2026-12-05 |
| D16 | **Submit tamu hanya REST** (`POST /api/public/tickets`); pelacakan via GraphQL `guestTicket`/`publicTicket`; `statusHistory` diturunkan dari `audit_logs` aksi `TICKET_STATUS_CHANGED` (tanpa tabel baru). | ✅ 2026-12-05 |
| D17 | **`PENDING` memakai catatan teks bebas**, tanpa enum sub-alasan; alasan tetap tercatat di audit log. | ✅ 2026-12-06 |
| D18 | **SLA final**: LOW 8j/3h, MEDIUM 4j/2h, HIGH 2j/1h, CRITICAL 30m/4j; kalender **24/7** (`working_hours_only = false`); auto-close **72 jam**. | ✅ 2026-12-06 |
| D19 | **Infrastruktur**: lampiran di disk **lokal privat + signed URL**; queue `database` (Redis = future work); arsip `audit_logs` >1 tahun; pembersihan `otp_tokens`/`tracking_*` masuk scope scheduler. | ✅ 2026-12-06 |
| D20 | **Pesan tamu** disimpan `sender_id = NULL` + `guest_name`/`guest_contact`; tamu **tanpa** baris `users`. | ✅ 2026-12-06 |
| D21 | **Divisi user satu kolom** (`division_code`); tidak ada `tech_division` terpisah. | ✅ 2026-12-06 |
| D22 | **`ticket_number` `TK-YYYYMM-NNN` restart bulanan**; nomor dibuat saat submit tamu (sebelum verifikasi). | ✅ 2026-12-06 |
| D23 | **Kontrak API**: mutation memakai verba (`startWork`, `pauseTicket`); antrean teknisi hanya `assignedTo = me`; `cancelTicket` memakai `CLOSED` + alasan wajib; perubahan SLA hanya untuk tiket baru (snapshot); codegen preset default Vue/Apollo. | ✅ 2026-12-06 |
| D24 | **`SlaCountdown` tidak ditampilkan ke `REQUESTER`** (hanya Super Admin/Technician); **`fileTypes` tersedia di skema publik**. | ✅ 2026-12-06 |

### 4.2 Daftar `[ASUMSI]` (Terkonfirmasi 2026-12-06)

Semua asumsi di bawah **dikonfirmasi pengguna pada 2026-12-06** dan menjadi keputusan final (lihat D17–D24). Ubah hanya bila kebijakan sekolah berubah; nilai teknis masih boleh dikalibrasi lewat pengujian tanpa mengubah keputusan produk.

| # | Topik | Asumsi | Alasan singkat |
| :--: | :--- | :--- | :--- |
| A1 | SLA `low` | response 8 jam kerja / resolution 3 hari kerja | Prioritas rendah tak boleh menyaingi SLA kasus mendesak |
| A2 | SLA `medium` | 4 jam / 2 hari | |
| A3 | SLA `high` | 2 jam / 1 hari | Selaras jam kerja sekolah |
| A4 | SLA `critical` | 30 menit / 4 jam | Respons cepat namun realistis untuk tim kecil |
| A5 | Aturan SLA | Mulai saat `OPEN`; **pause** di `PENDING` & `PENDING_VERIFICATION`; jalan di status lain | Waktu tunggu pelapor/moderasi tidak menyalahkan teknisi |
| A6 | OTP | 6 digit, 5 menit, maks 5 percobaan, cooldown 60 detik, hashed, 3/menit & 10/jam per email, via queue — dibangun pada sub-inkremen 1D (setelah verifikasi email 1C) | Standar keamanan OTP umum |
| A7 | Rate limit form tamu | 3/jam & 15/hari per IP; 1 tiket per kategori per 24 jam per siswa; honeypot | 3 lapis: bot, flood, spam berulang |
| A8 | Rate limit GraphQL | 60 req/menit (internal), 10 req/menit (publik) per IP | Publik jauh lebih ketat |
| A9 | Limit query | Depth 7 / complexity 250 (internal); depth 5 / complexity 100 (publik) | Mencegah query eksplosif |
| A10 | Lampiran | Gambar jpg/jpeg/png/webp ≤5 MB; pdf/docx/xlsx ≤10 MB; ≤5 file/pesan; ≤3 file submit tamu; ≤50 MB/tiket | Cukup untuk foto HP & dokumen, aman untuk storage |
| A11 | Upload lampiran | Endpoint REST terpisah `POST /api/attachments` | Validasi MIME/ukuran lebih jelas daripada multipart GraphQL |
| A12 | Eskalasi | Satu level: `L1` teknisi → `SUPER_ADMIN`; ambang otomatis 200% SLA. `L2` tidak dipakai | Satu level cukup untuk struktur 3 role versi ini |
| A13 | Auto-close | 72 jam setelah `RESOLVED` tanpa `REOPENED` | Waktu respons pelapor tanpa menghambat penutupan |
| A14 | CSAT | Bintang 1–5 + komentar opsional, sekali, saat `RESOLVED`, disimpan di kolom `tickets` | Versi dasar; analitik lanjutan future work |
| A15 | Akses tamu | Tanpa sesi & tanpa WebSocket; halaman Track polling ±60 detik | Tamu tidak berhak atas channel privat |
| A16 | Kode tiket tamu | Disimpan **hashed** + berlaku terbatas | Bila tabel bocor, kode tidak langsung bisa dipakai |
| A17 | Route publik | `/graphql/public` untuk lacak (`guestTicket`/`publicTicket`) + REST `POST /api/public/tickets` untuk submit — **diputuskan 2026-12-05 (D16)** | Isolasi total; REST alami untuk multipart + rate limit per IP |
| A18 | Nomor tiket | Format `TK-YYYYMM-NNN`; kolom `source` (`internal`/`guest`) | Konsisten dengan sistem lama + kebutuhan tamu |
| A19 | Queue/worker | Driver `database` (Redis future work) | Tanpa biaya infra untuk skala satu server |
| A20 | Kalender | `@fullcalendar/vue3`; versi awal daftar jadwal + validasi bentrok | Sesuai batasan cakupan |
| A21 | Chart | `chart.js` + `vue-chartjs` | Ringan untuk 1 rekap dashboard |
| A22 | Web push | `laravel-notification-channels/webpush` + VAPID + service worker (Inkremen 5) | Standar Laravel, ditunda ke akhir |
| A23 | GraphQL client | Apollo Client (`@vue/apollo-composable`) di atas opsi urql | Ekosistem composable & dokumentasi lebih matang |
| A24 | Jam KBM | Master `kbm_slots` diinput manual per ruang | Integrasi jadwal sekolah otomatis = future work |
| A25 | Audit log | Ditulis after-commit via queue; kolom `changes` = diff; retensi arsip baris >1 tahun | Tidak membebani request; hemat storage |
| A26 | Storage lampiran | Disk privat lokal (bukan S3/MinIO) | Cukup untuk skala sekolah |
| A27 | Data teknisi | Kolom divisi (`IT Support`/`Sarpras`) di `users` | Dibutuhkan untuk penugasan lintas divisi |
| A28 | Lookup audit, riwayat aset, alasan penolakan, dan tipe berkas | Keempat tabel termasuk 15 tabel lookup versi awal dan kolom pilihannya memakai foreign key | ✅ Dikonfirmasi pengguna (2026-12-04) |
| A29 | Pengelolaan lookup | Lookup hanya diisi seeder dan read-only pada UI versi awal | Menghindari CRUD nilai workflow pada versi awal |
| A30 | `fileTypes` publik | Metadata tipe file juga tersedia untuk portal tamu | Agar batas upload tampil sebelum pengiriman |

---

## 5. Pertanyaan Terbuka (Semua Sudah Terjawab)

1. **Modul Milestone** — ✅ **Terjawab 2026-12-05:** `ticket_milestones` **tidak dimigrasikan** pada versi ini; data lama diarsipkan (`docs/DATABASE.md` §7 Q2).
2. **Peran penyelesaian tiket** — ✅ **Terjawab:** teknisi menyelesaikan tiket `IN_PROGRESS`; `TECHNICIAN`/`SUPER_ADMIN` dapat menyelesaikan tiket `ESCALATED` (PRD §4.3.2).
3. **Endpoint submit & lacak tamu** — ✅ **Terjawab 2026-12-05 (D16):** submit lewat REST `POST /api/public/tickets`; lacak lewat GraphQL publik `guestTicket`/`publicTicket`; tidak ada mutation `createPublicTicket`.
4. **Komunikasi di halaman Track** — ✅ **Terjawab 2026-12-05:** tamu boleh membalas, **maksimal 5 balasan per tiket** (masuk tabel `messages` dengan identitas tamu); proteksi dilakukan di server.
5. **Status `PENDING`** — ✅ **Terjawab 2026-12-06 (D17):** cukup catatan teks bebas; tidak perlu enum sub-alasan.
6. **Parameter SLA & auto-close** (A1–A5, A13) — ✅ **Terjawab 2026-12-06 (D18):** angka default disetujui; kalender **24/7** (`working_hours_only = false`); auto-close 72 jam.
7. **Batas upload** (A10) & **storage** (A26) — ✅ **Terjawab 2026-12-06 (D19):** tetap disk lokal privat + signed URL; S3/MinIO = future work.
8. **OTP vs password** — ✅ **Terjawab 2026-12-05 (D13):** login = password **+** OTP (dua langkah); OTP tidak menggantikan password.
9. **Multi-role akun** — ✅ **Terjawab 2026-12-05:** satu role per akun; role disimpan di `users.role_code`.
10. **Driver queue jangka panjang** — ✅ **Terjawab 2026-12-06 (D19):** tetap `database`; Redis = future work.
11. **Query publik `fileTypes`** — ✅ **Terjawab 2026-12-06 (D24):** ya, `fileTypes` tersedia di `/graphql/public`.

---

## 6. Aksi Berikutnya (Terurut)

- [x] **A0** — ✅ 2026-12-06: seluruh asumsi A1–A30 dan Pertanyaan Terbuka §5 dikonfirmasi pengguna (D17–D24).
- [x] **A1** — Susun ulang seluruh dokumentasi v2 (PRD, ARCHITECTURE, DATABASE, API_SPEC, ROADMAP, UI_SPEC, STATUS) + arsipkan 5 file lama.
- [ ] **A2** — (Persiapan, 15 jam) Sejajarkan kode existing dengan skema v2: cabang branch `fix/...` untuk migrasi tabel baru, ganti enum `role`, dan rapikan schema GraphQL lama.
- [ ] **A3** — (Inkremen 1A–1E) Auth bertahap (register/login/logout → reset → verifikasi email → OTP) + RBAC 3 role + master data.
- [ ] **A4** — (Inkremen 2) State machine 11 status + SLA + chat `ticket.{id}`.
- [ ] **A5** — (Inkremen 3) Jadwal, notifikasi, audit, aset, analytics + PDF.
- [ ] **A6** — (Inkremen 4) Public Guest Portal + moderasi.
- [ ] **A7** — (Inkremen 5) Polishing, push, hardening.

---

## 7. Session Handoff

Slot yang **dibaca pertama** oleh agent berikutnya. **Tulis ulang tabel ini — jangan ditambahkan di bawah.** Satu tabel, selalu terkini.

| Field | Nilai |
| :--- | :--- |
| **Agent terakhir** | OpenCode — konfirmasi seluruh keputusan terbuka & asumsi A1–A30, lalu penguncian ke dokumen (2026-12-06) |
| **Sesi berakhir** | 2026-12-06 — semua pertanyaan §5 terjawab dan A1–A30 dikonfirmasi; dokumentasi dikomit pada branch ini |
| **Branch** | docs/enterprise-spec-v2 (belum di-merge ke main) |
| **Tindakan terakhir** | Menambahkan D17–D24 (PENDING teks bebas, SLA 24/7, storage/queue lokal, pesan tamu tanpa akun, divisi satu kolom, nomor tiket bulanan, aturan API, SlaCountdown tersembunyi + `fileTypes` publik) dan menandai seluruh pertanyaan terbuka sebagai terjawab. |
| **Pekerjaan belum selesai / tak ter-commit** | Perubahan kode yang sudah ada di backend/graphql/schema.graphql, backend/app/Graphql/, dan backend/graphql/ tetap di luar perubahan dokumentasi ini dan tidak disentuh. |
| **Aksi berikutnya** | Tinjau dan ajukan PR dokumentasi dari branch docs/enterprise-spec-v2; setelah merge, lanjutkan Persiapan (15 jam), lalu demo sub-inkremen 1A sebelum memulai 1B. |

Aturan:

1. Isi ini pada **perubahan terakhir** sesi, sebelum berhenti.
2. "Pekerjaan belum selesai" harus nyata: berkas setengah jadi, test gagal, atau perubahan belum di-commit.
3. Commit dulu baru pindah agent — handoff tanpa commit kehilangan pekerjaan.
4. Jika tabel ini bertentangan dengan kode, **kode yang menang**.