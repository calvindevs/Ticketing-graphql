# Project Status — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan:** menjawab "kita di mana, langkah berikutnya apa?" dalam waktu kurang dari satu menit.
> **Aturan agent:** baca file ini *sebelum* mulai kerja. Perbarui dalam **commit yang sama** dengan perubahan yang mengubah kondisi di bawah.
> **Handoff:** sebelum berhenti, tulis ulang **§7 Session Handoff** — itu cara agent berikutnya (OpenCode atau Antigravity) melanjutkan.
> **Terakhir diperbarui:** 2026-12-09

---

## 1. Fase Saat Ini

Spesifikasi **v2.1** sudah final (2026-12-06). Pengerjaan memakai **vertical slice** (D26): auth 1A dikerjakan utuh dari backend ke UI. Backend 1A ada di `main` lewat PR #7 (`f01de67`); perbaikan registrasi lewat PR #8 (`fda4f69`). Frontend 1A sedang dikerjakan pada branch `feature/auth-vertical-1a-ui` — dependency, proxy Vite, token Tailwind, helper CSRF, query `me`, dan Apollo client sudah ada; auth store, router/guard, dan halaman belum. Jangan menyimpulkan status dari keberadaan berkas saja — baca §2.

| Fase | Cakupan | Status |
| :--- | :--- | :--- |
| **Spesifikasi v2.1** | PRD, ARCHITECTURE, DATABASE, API_SPEC, ROADMAP, UI_SPECIFICATION, LOOKUP_REFERENCE, STATUS | ✅ Diselaraskan & dikonfirmasi (2026-12-06) |
| **Persiapan (15 jam)** | Lingkungan, pemahaman skema, fondasi frontend | ✅ Selesai (2026-12-07): skema **ganti total** (D25) diterapkan, lookup awal + auth backend 1A di `main`, dependency frontend terpasang |
| **Increment 1A–1E (45 jam)** | Auth bertahap (register/login → reset → verifikasi email → OTP) + master data + RBAC 3 role | 🔵 Berjalan: **1A hampir selesai** — backend + alur login/logout frontend berfungsi; sisa halaman Register & layout |
| **Increment 2–5** | Inti tiket/SLA/chat → jadwal/audit → portal tamu → polishing | ⚪ Belum dimulai |

**Kode yang ada saat ini** adalah fondasi v2: skema v1 sudah dipensiunkan (D25), dan auth 1A backend sudah terverifikasi. Sisa gap ada di §3.

---

## 2. Yang Sebenarnya Ada di Kode (diverifikasi lewat pencarian, bukan ingatan)

### Backend — `backend/`

| Area | Kondisi |
| :--- | :--- |
| Framework | Laravel 12, PHP ^8.2, terpasang & berjalan |
| GraphQL | `nuwave/lighthouse` ^6.74 + `mll-lab/laravel-graphiql`; route `/graphql` & `/graphiql` terdaftar |
| Schema | ✅ `graphql/schema.graphql` + `graphql/User/schema.graphql`: tipe `User`, `Role`, `Division`, query `me` (role sebagai objek lookup); `lighthouse:validate-schema` **valid**. Tipe v1 Conversation/Message/Ticket/TicketMilestone sudah dihapus |
| Auth | ✅ Fortify + Sanctum cookie/session, `'views' => false`, `statefulApi()` — **belum ada OTP email** |
| Registrasi | ✅ `CreateNewUser` menetapkan `role_code = REQUESTER` secara eksplisit (input client diabaikan); **default kolom `role_code` dihapus**; register JSON → `201` |
| Real-time | ✅ `laravel/reverb` ^1.0 terpasang & terkonfigurasi; `routes/channels.php` masih default (hanya `App.Models.User.{id}`) — **channel `ticket.{id}` belum ada** |
| Migrasi | ✅ `roles` (3), `divisions` (2), `priorities` (4), `users` dengan `role_code` (tanpa default kolom, diisi aplikasi) / `division_code` / `deleted_at` + FK lookup. Migrasi v1 (`tickets`, `ticket_milestones`, `conversations`, `messages`) **dipensiunkan**. Tabel v2 lain (rooms, categories, assets, asset_logs, sla_policies, ticket_schedules, kbm_slots, attachments, otp_tokens, audit_logs, push_subscriptions) **belum ada** |
| Model/Seeder | `User` (SoftDeletes + relasi `role`/`division`), `Role`, `Division`, `Priority` + seeder idempotent (`Role`, `Division`, `Priority`, `User`). Model v1 (Ticket/Conversation/Message/TicketMilestone) dihapus |
| Test | `LoginTest` (3) + `RegistrationTest` (2) + `MeQueryTest` (2) + Example (2) — **9 lulus / 30 assertions**; `lighthouse:validate-schema` valid |
| PDF | ❌ `barryvdh/laravel-dompdf` belum dipasang |
| Queue | Konfigurasi bawaan; worker produk untuk OTP/notifikasi/PDF belum ada |

### Frontend — `frontend/`

| Area | Kondisi |
| :--- | :--- |
| Stack | Vue 3.5 + Vite 8 + TypeScript; dependency terpasang: `vue-router` 4, Pinia, `@apollo/client` 3, `@vue/apollo-composable`, `graphql`, `axios` 1.22, Tailwind 4 (`@tailwindcss/vite`) |
| Fondasi | ✅ `vite.config.ts` memakai **satu prefix `/backend`** dengan `rewrite` (menghapus `/backend`) ke `127.0.0.1:8000` — rute SPA `/login` tidak lagi bertabrakan dengan `POST /login` Laravel; `src/style.css` memuat 7 token warna (palette default Tailwind **aktif**, D30); `src/lib/csrf.ts`, `src/lib/http.ts` (instance axios `baseURL: /backend`, `withCredentials`), `src/lib/apollo.ts` (`/backend/graphql`), `src/graphql/me.ts` |
| Store auth | ✅ `src/stores/auth.ts` (Pinia setup store via `main.ts`): state `user`/`initialized`, computed `isAuthenticated`/`roleCode`, action `fetchMe()` (menutup `initialized` di `finally`), `login()` (axios → `fetchMe`), `logout()` (reset `user` + `apolloClient.clearStore()`), `register()` (`POST /register` → `fetchMe`) |
| Router & halaman | ✅ `src/router/index.ts` (`createWebHistory`; guard: `fetchMe` saat belum `initialized`, tamu → `/login?redirect=...`, user login tidak boleh membuka `/login`/`/register`); `views/auth/LoginView.vue`, `views/auth/RegisterView.vue`, `views/DashboardView.vue`, `layouts/AuthLayout.vue` (kartu `bg-surface` di kanvas). `App.vue` = `<RouterView />` |
| Belum ada | Layout sidebar/header (app shell), dashboard nyata per role, guard berbasis `meta.roles`, GraphQL Code Generator, laravel-echo |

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

Semua di bawah ini **ada di dokumen v2 tetapi belum terverifikasi implementasinya**.

> **Status verifikasi 2026-12-07:** `lighthouse:validate-schema` valid; 9 test lulus (30 assertions). Catatan audit lama soal resolver v1 (`ShowTicket`, dll.) **sudah tidak berlaku** karena tipe/resolver v1 telah dihapus.

1. **OTP email 2 langkah** — belum ada tabel `otp_tokens`, endpoint, maupun queue email.
2. **Skema database v2** — baru `roles`, `divisions`, `priorities`, `users`; 26 tabel target lain (rooms, categories, assets, asset_logs, sla_policies, ticket_schedules, kbm_slots, attachments, otp_tokens, audit_logs, push_subscriptions, lookup sisanya) belum ada.
3. **State machine 11 status** — tidak ada validasi transisi server sama sekali (baik lama maupun baru).
4. **RBAC 3 role** — `users.role_code` + relasi `role`/`division` + query `me` sudah ada; **policy/otorisasi per fitur belum ada** (direncanakan 1E).
5. **SLA & prioritas `critical`** — tabel `sla_policies`, countdown, pause, overdue alert belum ada.
6. **Chat `ticket.{id}` + Internal Note** — masih desain; channel `ticket.{id}` belum ada.
7. **Public Guest Portal** — 3 layar, endpoint publik, rate limit, moderasi spam: semua belum ada.
8. **Penjadwalan & jam KBM, notifikasi in-app, audit log, asset/riwayat, CSAT, analytics/PDF** — belum ada.
9. **Frontend** — alur login/logout 1A sudah berjalan (router + guard + halaman login + dashboard placeholder). Belum ada: halaman Register, layout sidebar/header, dashboard nyata per role.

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
| D25 | **Migrasi skema ganti total**: migrasi v1 (`tickets`, `ticket_milestones`, `conversations`, `messages`) dipensiunkan; dibuat set 30 tabel v2 dari nol lalu `migrate:fresh --seed`; data lama tidak dipertahankan (dump bila perlu). | ✅ 2026-12-06 |
| D26 | **Pengerjaan vertical slice**: alih-alih membangun semua lookup dulu, setiap sub-inkremen auth dikerjakan utuh `role → users.role_code → `me` GraphQL → Vue UI` dan didemokan sebelum lanjut. `users.role_code` (bukan `role_id`) dan auth via **REST Fortify + query `me`** (bukan mutation auth GraphQL) dikonfirmasi ulang. | ✅ 2026-12-06 |
| D27 | **`role_code` wajib diisi aplikasi**: default kolom `users.role_code` dihapus; `CreateNewUser` menetapkan `REQUESTER` eksplisit dan mengabaikan `role_code` dari input client. Test registrasi membuktikan input client tidak menaikkan privilege. | ✅ 2026-12-07 |
| D28 | **HTTP client REST = axios** (`frontend/src/lib/http.ts`) untuk login/logout/endpoint REST berikutnya. Axios memasang `X-XSRF-TOKEN` otomatis dari cookie untuk request same-origin; `ensureCsrfCookie()` tetap wajib untuk **membuat** cookie. Apollo tetap memakai `fetch` + header manual. | ✅ 2026-12-09 |
| D29 | **Proxy dev memakai satu prefix `/backend`** dengan `rewrite` (menghapus prefix) ke Laravel. Alasan: rute SPA `/login` dan `/register` bentrok dengan `POST /login` Fortify → `GET /login` tertangkap proxy dan menghasilkan 405. Path Laravel tidak berubah; prefix hanya ada di antara browser dan proxy. Aturan serupa perlu ditulis di vhost produksi. | ✅ 2026-12-09 |
| D30 | **Palette Tailwind aktif (merevisi D6):** baris `--color-*: initial` dihapus dari `frontend/src/style.css`; 7 token tetap ada sebagai **lapisan brand wajib** (sidebar `ink`, kanvas `canvas`, kartu `surface`, CTA `primary`, hover `primary-hover`, fokus `primary-soft`, tint `primary-tint`) dengan hex tidak berubah. Palette dipakai untuk status, feedback (termasuk pesan error form), prioritas `CRITICAL`, dan aksen sekunder; hex arbitrer (`bg-[#...]`) tetap dilarang. `UI_SPECIFICATION.md` §pembuka/§1/§1.3/§4.1/§7 butir 2, `ARCHITECTURE.md` §11, dan `STATUS.md` §2 disesuaikan. | ✅ 2026-12-10 (permintaan pengguna) |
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
- [x] **A2** — (Persiapan) Sejajarkan kode existing dengan skema v2. **D26:** vertical slice auth 1A. Backend **sudah di-merge ke `main`**: PR #7 (`f01de67`) untuk `roles`, `divisions`, `priorities`, `users.role_code`, FK lookup, `me`, test hijau; PR #8 (`fda4f69`) untuk `role_code` eksplisit saat register, hapus default kolom, dan `RegistrationTest`.
- [ ] **A3** — **Inkremen 1A (vertical) — nyaris selesai.** Backend ✅ (PR #7, #8). Frontend ✅ alur login/logout: Pinia store (`fetchMe`, `login`, `logout`), axios prefix `/backend`, vue-router + guard (`initialized`), `LoginView`, `DashboardView` placeholder — sudah diuji manual di browser 2026-12-09. **Sisa:** halaman Register, `?redirect=` dibaca setelah login, layout sidebar/header, dashboard per role, lalu demo 1A dan PR. Setelah itu 1B reset password → 1C verifikasi email → 1D OTP.
- [ ] **A4** — (Inkremen 2) State machine 11 status + SLA + chat `ticket.{id}`.
- [ ] **A5** — (Inkremen 3) Jadwal, notifikasi, audit, aset, analytics + PDF.
- [ ] **A6** — (Inkremen 4) Public Guest Portal + moderasi.
- [ ] **A7** — (Inkremen 5) Polishing, push, hardening.

---

## 7. Session Handoff

Slot yang **dibaca pertama** oleh agent berikutnya. **Tulis ulang tabel ini — jangan ditambahkan di bawah.** Satu tabel, selalu terkini.

| Field | Nilai |
| :--- | :--- |
| **Agent terakhir** | OpenCode — merge D30 ke branch 1A diselesaikan, tutor mode (pengguna menulis kode) |
| **Sesi berakhir** | 2026-12-10 — `main` = `df2a0a6` (PR #10 D30 merged); `feature/auth-1a-ui-flow` sudah di-merge dengan `main` |
| **Branch** | `feature/auth-1a-ui-flow`. Origin di `8195080`; lokal unggul `23c126d` (register flow), `9416aaa` (AuthLayout + styling login/register), dan merge commit dari `main`. **Belum di-push, belum ada PR.** |
| **Tindakan terakhir** | Menyelesaikan konflik `docs/STATUS.md` + `frontend/src/style.css` saat merge D30: Fondasi memakai proxy tunggal `/backend` + palette aktif; D28/D29 (1A) dan D30 (palette) dipertahankan bersama; `style.css` memakai komentar D30 tanpa `--color-*: initial`. `npm run build` diverifikasi sesudahnya. |
| **Pekerjaan belum selesai / tak ter-commit** | Tidak ada perubahan tak ter-commit. Sisa 1A: app shell (sidebar `bg-ink` 240px + header), dashboard placeholder per role, guard berbasis `meta.roles`. |
| **Aksi berikutnya** | 1) `AppShell.vue`: sidebar `bg-ink` + header. 2) Dashboard placeholder per role + guard `meta.roles`. 3) Uji login/register 3 role, lalu demo 1A → PR → merge. **Jangan kerjakan OTP 1D dulu.** |
Aturan:

1. Isi ini pada **perubahan terakhir** sesi, sebelum berhenti.
2. "Pekerjaan belum selesai" harus nyata: berkas setengah jadi, test gagal, atau perubahan belum di-commit.
3. Commit dulu baru pindah agent — handoff tanpa commit kehilangan pekerjaan.
4. Jika tabel ini bertentangan dengan kode, **kode yang menang**.