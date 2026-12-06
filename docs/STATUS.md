# Project Status — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan:** menjawab "kita di mana, langkah berikutnya apa?" dalam waktu kurang dari satu menit.
> **Aturan agent:** baca file ini *sebelum* mulai kerja. Perbarui dalam **commit yang sama** dengan perubahan yang mengubah kondisi di bawah.
> **Handoff:** sebelum berhenti, tulis ulang **§7 Session Handoff** — itu cara agent berikutnya (OpenCode atau Antigravity) melanjutkan.
> **Terakhir diperbarui:** 2026-12-04

---

## 1. Fase Saat Ini

Spesifikasi sistem enterprise (5 dokumen baru/ditulis ulang) **selesai disusun** pada branch `docs/enterprise-spec-v2`. Posisi: **Langkah 3 (cek konsistensi lintas dokumen) SELESAI — menunggu konfirmasi pengguna atas §4.2/§5 (Langkah 4); implementasi kode BELUM dimulai.**

| Fase | Cakupan | Status |
| :--- | :--- | :--- |
| **Spesifikasi v2** | PRD, ARCHITECTURE, DATABASE, API_SPEC, ROADMAP, UI_SPECIFICATION, STATUS | ✅ Selesai ditulis (2026-12-04) |
| **Persiapan (15 jam)** | Lingkungan, pipeline codegen, pemahaman skema | ⚪ Belum dimulai |
| **Increment 1 (45 jam)** | Auth OTP, master data, RBAC | ⚪ Belum dimulai |
| **Increment 2–5** | Inti tiket/SLA/chat → jadwal/audit → portal tamu → polishing | ⚪ Belum dimulai |

**Kode yang ada saat ini** berasal dari sistem versi lama (hari 1–3 roadmap 26 hari) dan **sebagian sudah tidak sesuai** dengan spesifikasi v2 — lihat §3.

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
| `docs/PRD.md` | ✅ v2.0 enterprise (2026-12-04) — sumber kebenaran aturan bisnis |
| `docs/ARCHITECTURE.md` | ✅ v2 — arsitektur, 4 sequence diagram, optimasi |
| `docs/DATABASE.md` | ✅ v2 — ERD + 30 tabel target (15 inti + 15 lookup) |
| `docs/LOOKUP_REFERENCE.md` | Isi kanonikal tabel lookup dan seeder. | Perubahan pada pilihan domain dan kode lookup. |
| `docs/API_SPEC.md` | ✅ BARU — kontrak GraphQL internal/publik |
| `docs/ROADMAP.md` | ✅ BARU — 5 inkremen, 275 jam, DoD, risiko (menggantikan `ROADMAP.MD`) |
| `docs/UI_SPECIFICATION.md` | ✅ v2 — token warna **tetap sama**, halaman 4 role + portal tamu |
| `docs/STATUS.md` | ✅ file ini |
| `docs/LEARNING_RULES.md` | ✅ disinkronkan ke istilah v2 |
| `docs/archive/*` | 📦 5 versi sistem lama (bahan analisis "kondisi lama" laporan PKL) |

---

## 3. Kesenjangan Spesifikasi vs Kode (jangan menganggap ini sudah bekerja)

Semua di bawah ini **ada di dokumen v2 tetapi nihil implementasi**:

1. **OTP email 2 langkah** — belum ada tabel `otp_tokens`, endpoint, maupun queue email.
2. **Skema database v2** — 15 tabel target; skema lama (`conversations`, `ticket_milestones`, enum status 5) belum dimigrasikan.
3. **State machine 11 status** — tidak ada validasi transisi server sama sekali (baik lama maupun baru).
4. **RBAC 4 role** — `users.role` di kode masih enum `user/admin/agent` (3 role lama), belum `super_admin/supervisor/technician/requester`; belum ada policy.
5. **SLA & prioritas `critical`** — tabel `sla_policies`, countdown, pause, overdue alert belum ada.
6. **Chat `ticket.{id}` + Internal Note** — masih desain; channel `ticket.{id}` belum ada.
7. **Public Guest Portal** — 3 layar, endpoint publik, rate limit, moderasi spam: semua belum ada.
8. **Penjadwalan & jam KBM, notifikasi in-app, audit log, asset/riwayat, CSAT, analytics/PDF** — belum ada.
9. **Seluruh frontend** — belum ada satu pun halaman v2.

---

## 4. Keputusan & Pertanyaan Terbuka

### 4.1 Keputusan yang Sudah Final (jangan dibuka lagi)

| # | Keputusan | Status |
| :--: | :--- | :--- |
| D1 | **MySQL** (bukan SQLite); test suite tetap SQLite `:memory:` | ✅ 2026-11-24 |
| D2 | **Reverb** dipasang sejak awal | ✅ 2026-11-24 |
| D3 | **Auth: Fortify + Sanctum cookie/session SPA** + OTP email (OTP ditambahkan pada spesifikasi v2) | ✅ 2026-11-24 / v2 |
| D4 | **PDF: `barryvdh/laravel-dompdf`** | ✅ 2026-11-24 |
| D5 | **Tailwind di `frontend/`** (bukan `backend/`) | ✅ 2026-11-24 |
| D6 | **Token warna UI tetap** persis sistem lama: `#0f172a`, `#f1f5f9`, `#ffffff`, `#2563eb`, `#3b82f6`, `#93c5fd`, `#e0f2fe` | ✅ kebutuhan eksplisit pengguna |
| D7 | **Status `Closed`**: terdefinisi — manual (supervisor/super_admin), **auto-close 72 jam setelah `Resolved`**, dan `Closed → Reopened` hanya super_admin. *(Jawaban atas D7 lama yang belum terjawab.)* | ✅ 2026-12-04 (bagian dari spesifikasi v2, nilai 72 jam = [ASUMSI]) |
| D8 | **Jumlah personel & hari kerja:** 1 orang, 5 jam/hari, full Senin–Minggu | ✅ 2026-12-04 |
| D9 | **Chat = satu ruang per tiket** (`messages.is_internal`), menggantikan dua ruang `user_admin`/`agent_admin` | ✅ 2026-12-04 (spesifikasi v2) |

**D10 — Pilihan domain disimpan sebagai tabel lookup dengan foreign key ke `code`; tidak memakai SQL `ENUM` maupun GraphQL enum. Real-time memakai Laravel Reverb + Echo, tanpa GraphQL subscription.** Dikonfirmasi pengguna 2026-12-04.

### 4.2 Daftar `[ASUMSI]` (Default yang Saya Usulkan — Silakan Tinjau)

Semua asumsi di bawah **belum dikonfirmasi pengguna**; ubah saja nilainya dan saya seleraikan seluruh dokumen.

| # | Topik | Asumsi | Alasan singkat |
| :--: | :--- | :--- | :--- |
| A1 | SLA `low` | response 8 jam kerja / resolution 3 hari kerja | Prioritas rendah tak boleh menyaingi SLA kasus mendesak |
| A2 | SLA `medium` | 4 jam / 2 hari | |
| A3 | SLA `high` | 2 jam / 1 hari | Selaras jam kerja sekolah |
| A4 | SLA `critical` | 30 menit / 4 jam | Respons cepat namun realistis untuk tim kecil |
| A5 | Aturan SLA | Mulai saat `Open`; **pause** di `Pending` & `Pending Verification`; jalan di status lain | Waktu tunggu pelapor/moderasi tidak menyalahkan teknisi |
| A6 | OTP | 6 digit, 5 menit, maks 5 percobaan, cooldown 60 detik, hashed, 3/menit & 10/jam per email, via queue | Standar keamanan OTP umum |
| A7 | Rate limit form tamu | 3/jam & 15/hari per IP; 1 tiket per kategori per 24 jam per siswa; honeypot | 3 lapis: bot, flood, spam berulang |
| A8 | Rate limit GraphQL | 60 req/menit (internal), 10 req/menit (publik) per IP | Publik jauh lebih ketat |
| A9 | Limit query | Depth 7 / complexity 250 (internal); depth 5 / complexity 100 (publik) | Mencegah query eksplosif |
| A10 | Lampiran | Gambar jpg/jpeg/png/webp ≤5 MB; pdf/docx/xlsx ≤10 MB; ≤5 file/pesan; ≤3 file submit tamu; ≤50 MB/tiket | Cukup untuk foto HP & dokumen, aman untuk storage |
| A11 | Upload lampiran | Endpoint REST terpisah `POST /api/attachments` | Validasi MIME/ukuran lebih jelas daripada multipart GraphQL |
| A12 | Eskalasi | L1 teknisi → supervisor; L2 supervisor → super_admin; ambang otomatis 200% SLA | Ambang longgar agar eskalasi tidak sensitif |
| A13 | Auto-close | 72 jam setelah `Resolved` tanpa `Reopened` | Waktu respons pelapor tanpa menghambat penutupan |
| A14 | CSAT | Bintang 1–5 + komentar opsional, sekali, saat `Resolved`, disimpan di kolom `tickets` | Versi dasar; analitik lanjutan future work |
| A15 | Akses tamu | Tanpa sesi & tanpa WebSocket; halaman Track polling ±60 detik | Tamu tidak berhak atas channel privat |
| A16 | Kode tiket tamu | Disimpan **hashed** + berlaku terbatas | Bila tabel bocor, kode tidak langsung bisa dipakai |
| A17 | Route publik | `/graphql/public` untuk lacak (`guestTicket`/`publicTicket`) + REST `POST /api/public/tickets` untuk submit | Isolasi total; REST alami untuk multipart + rate limit per IP — perlu konfirmasi (§5 no. 3) |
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
| A29 | Lookup audit, riwayat aset, alasan penolakan, dan tipe berkas | Keempat tabel termasuk 15 tabel lookup versi awal dan kolom pilihannya memakai foreign key | ✅ Dikonfirmasi pengguna (2026-12-04) |
| A30 | Pengelolaan lookup | Lookup hanya diisi seeder dan read-only pada UI versi awal | Menghindari CRUD nilai workflow pada versi awal |
| A31 | `fileTypes` publik | Metadata tipe file juga tersedia untuk portal tamu | Agar batas upload tampil sebelum pengiriman |

---

## 5. Pertanyaan Terbuka (Belum Saya Karang Jawabannya)

1. **Modul Milestone** — sistem lama punya `ticket_milestones`, tetapi spesifikasi baru tidak menyebutnya sama sekali. Apakah **dihapus resmi** dari produk, atau tetap ada sebagai *checklist pekerjaan* teknisi? (Berpengaruh ke `docs/DATABASE.md` §6.)
2. **Peran penyelesaian tiket** — sudah ditetapkan di PRD §4.3.2: teknisi menyelesaikan tiket `IN_PROGRESS`; supervisor/teknisi dapat menyelesaikan tiket `ESCALATED`.
3. **Endpoint submit & lacak tamu** — saat ini **default-nya**: submit lewat REST (`POST /api/public/tickets`, `docs/API_SPEC.md` §7 & `docs/ARCHITECTURE.md` §2/§6) dan lacak lewat GraphQL publik (`guestTicket`/`publicTicket`), keduanya **[ASUMSI]**. Konfirmasi: dipertahankan, atau semua lewat `/graphql/public` saja (mutation `createPublicTicket`/`verifyTicketAccess`)?
4. **Komunikasi di halaman Track** — apakah tamu boleh membalas berkali-kali (masuk tabel `messages` dengan identitas tamu), atau cukup satu-persatu balasan admin? Berapa batasnya?
5. **Status `Pending`** — diasumsikan "menunggu pihak ketiga/komponen/pelapor". Apakah perlu sub-alasan wajib (mis. `reason` enum) untuk pelaporan SLA?
6. **Parameter SLA & auto-close** (A1–A5, A13) — apakah angka di atas sesuai kebijakan sekolah, atau ada pembagian shift kerja yang mempengaruhi "jam kerja"?
7. **Batas upload** (A10) & **storage** (A26) — apakah perlu S3/MinIO mengingat kuota hosting sekolah?
8. **OTP vs password** — diasumsikan login = password **+** OTP (dua langkah). Jika maksudnya OTP *menggantikan* password, seluruh alur autentikasi berubah.
9. **Multi-role akun** — bolehkah satu akun menjadi supervisor **sekaligus** teknisi, atau role tunggal per akun (saat ini: satu role per akun)?
10. **Driver queue jangka panjang** — tetap `database` atau pindah Redis saat beban naik?
11. **Visibilitas `SlaCountdown` ke requester** — di daftar tiket (`docs/UI_SPECIFICATION.md` D2) tampil "hanya bila role berwenang" **[ASUMSI]**, sedangkan halaman detail (D4) tanpa `SlaCountdown`. Apakah requester boleh melihat hitung mundur SLA sama sekali? (Jika ya, konsistenkan D2 dan D4.)

---

13. **Query publik `fileTypes`** — apakah portal tamu perlu membaca metadata tipe/ukuran file dari GraphQL publik?

---

## 6. Aksi Berikutnya (Terurut)

- [ ] **A0** — Review asumsi yang belum diputuskan dan Pertanyaan Terbuka §5; konfirmasi/koreksi sebelum implementasi fitur terkait.
- [x] **A1** — Susun ulang seluruh dokumentasi v2 (PRD, ARCHITECTURE, DATABASE, API_SPEC, ROADMAP, UI_SPEC, STATUS) + arsipkan 5 file lama.
- [ ] **A2** — (Persiapan, 15 jam) Sejajarkan kode existing dengan skema v2: cabang branch `fix/...` untuk migrasi tabel baru, ganti enum `role`, dan rapikan schema GraphQL lama.
- [ ] **A3** — (Inkremen 1) OTP login + RBAC 4 role + master data.
- [ ] **A4** — (Inkremen 2) State machine 11 status + SLA + chat `ticket.{id}`.
- [ ] **A5** — (Inkremen 3) Jadwal, notifikasi, audit, aset, analytics + PDF.
- [ ] **A6** — (Inkremen 4) Public Guest Portal + moderasi.
- [ ] **A7** — (Inkremen 5) Polishing, push, hardening.

---

## 7. Session Handoff

Slot yang **dibaca pertama** oleh agent berikutnya. **Tulis ulang tabel ini — jangan ditambahkan di bawah.** Satu tabel, selalu terkini.

| Field | Nilai |
| :--- | :--- |
| **Agent terakhir** | Codex — sinkronisasi dokumentasi lookup, foreign key, dan Reverb (2026-12-04) |
| **Sesi berakhir** | 2026-12-04 — sinkronisasi dokumen selesai; perubahan dokumentasi belum di-commit; keputusan D10 dicatat |
| **Branch** | `docs/enterprise-spec-v2` (dibuat dari `feature/graphql-tickets` == `main`) |
| **Tindakan terakhir** | Menyelaraskan `AGENTS.md` dan dokumen aktif `docs/*.md` tentang lookup + FK untuk pilihan domain, Laravel Reverb + Echo tanpa GraphQL subscription, jumlah tabel dan rujukan silang. Dokumen historis `docs/archive/` tetap menjadi arsip v1. |
| **Pekerjaan belum selesai / tak ter-commit** | Perubahan dokumentasi sesi ini belum di-commit. Perubahan kode yang telah ada sebelumnya (`backend/graphql/schema.graphql`, `backend/app/Graphql/`, `backend/graphql/*`) bukan bagian dari sinkronisasi ini dan tetap dipertahankan. |
| **Aksi berikutnya** | Tinjau pertanyaan terbuka yang masih tercatat di §5; kemudian buat PR dokumentasi dari branch aktif. |

Aturan:

1. Isi ini pada **perubahan terakhir** sesi, sebelum berhenti.
2. "Pekerjaan belum selesai" harus nyata: berkas setengah jadi, test gagal, atau perubahan belum di-commit.
3. Commit dulu baru pindah agent — handoff tanpa commit kehilangan pekerjaan.
4. Jika tabel ini bertentangan dengan kode, **kode yang menang**.
