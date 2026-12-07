# Database Schema — Enterprise School Helpdesk & Asset Ticketing System

> **Status:** Dokumen desain skema target (target schema) untuk laporan akhir PKL, metode *Incremental Development*.
> **Rujukan kanonikal:** aturan bisnis (role, status tiket, SLA, batas lampiran, dsb.) berada di `docs/PRD.md`; penempatan kode, alur real-time, dan tiga permukaan otorisasi berada di `docs/ARCHITECTURE.md`. Dokumen ini tidak menggantikan keduanya — bila terjadi konflik, `docs/PRD.md` menang untuk aturan bisnis. **Isi seeder seluruh tabel lookup menjadi tanggung jawab `docs/LOOKUP_REFERENCE.md`** — dokumen itu satu-satunya sumber daftar nilai (`code`) per tabel; dokumen ini hanya mendefinisikan skemanya. Konsolidasi seluruh `[ASUMSI]` dan pertanyaan terbuka proyek berada di `docs/STATUS.md` (§4.2 dan §5).
>
> **Konvensi basis data**
>
> * Engine: **MySQL** (InnoDB), collation `utf8mb4_unicode_ci`.
> * Semua primary key (kecuali `notifications.id` yang UUID) adalah `BIGINT UNSIGNED AUTO_INCREMENT`.
> * Semua tabel memiliki `created_at` dan `updated_at` (`DATETIME`, nullable) kecuali `audit_logs` yang hanya memiliki `created_at` [ASUMSI — tabel audit bersifat append-only, `updated_at` tidak bermakna].
> * Skema ini adalah **desain target** yang menggantikan sistem ticketing lama (3 role, 5 status): **30 tabel (15 inti + 15 lookup)**. Rincian perubahan dan strategi datanya ada di **Bagian 6 — Migrasi dari Skema Sistem Lama**.
> * Setiap default teknis yang dapat dikalibrasi ditandai **[ASUMSI]** beserta alasannya; **seluruh asumsi produk A1–A30 sudah dikonfirmasi pengguna 2026-12-06** (`docs/STATUS.md` §4.2).
>
> **Konvensi tabel lookup** (rincian kanonikal di `docs/LOOKUP_REFERENCE.md`):
>
> * Semua pilihan domain disimpan sebagai tabel lookup dengan foreign key ke `.code`; tidak ada kolom SQL `ENUM`. Tipe boolean/numerik seperti `day_of_week`, `csat_rating`, dan `is_internal` tetap primitif karena bukan daftar pilihan berlabel.
> * Kolom `code` bersifat **UNIQUE** dan memakai **UPPER_SNAKE_CASE** (`PENDING_VERIFICATION`, `MEDIUM`, `SUPER_ADMIN`) serta stabil setelah dipakai.
> * **Foreign key lookup menunjuk ke kolom `.code`** (MySQL mengizinkan FK ke kolom UNIQUE); kolom FK memakai suffix `_code` dan tipe `VARCHAR(30)`.
> * Semua pilihan domain memiliki FK ke `.code`, termasuk kode aksi, alasan penolakan, notifikasi, dan tipe file. `audit_logs.action_name` tetap menyimpan label saat peristiwa.
> * Nilai yang tidak lagi dipakai **tidak dihapus** — cukup `is_active = false`; seeder **idempotent** (natural key `code`) sehingga `migrate --seed` aman dijalankan ulang.

---

## 1. ERD

Diagram pertama mencakup **15 tabel inti**, diagram kedua **15 tabel lookup** — total **30 tabel**. Relasi polimorfik (`notifiable` pada `notifications`, `auditable` pada `audit_logs`) hanya ditandai sebagai keterangan; seluruh pilihan domain mengarah ke tabel lookup melalui foreign key.

### 1.1 ERD Inti (15 tabel)

```mermaid
erDiagram
    users ||--o{ tickets : "user_id (pelapor internal)"
    users |o--o{ tickets : "assigned_to (teknisi)"
    users |o--o{ tickets : "triaged_by (super admin)"
    categories ||--o{ tickets : "category_id (wajib)"
    rooms |o--o{ tickets : "room_id (opsional)"
    assets |o--o{ tickets : "asset_id (opsional)"
    sla_policies ||..o{ tickets : "priority_code (dicocokkan lewat priorities)"
    users }o--|| roles : "role_code"
    tickets }o--|| ticket_statuses : "status_code"
    tickets }o--|| priorities : "priority_code"
    tickets ||--o{ ticket_schedules : "ticket_id"
    users ||--o{ ticket_schedules : "technician_id (wajib)"
    rooms ||--o{ kbm_slots : "room_id"
    categories ||--o{ assets : "category_id"
    rooms ||--o{ assets : "room_id"
    assets ||--o{ asset_logs : "asset_id"
    tickets |o--o{ asset_logs : "ticket_id (opsional)"
    users ||--o{ asset_logs : "actor_id"
    tickets ||--o{ messages : "ticket_id (satu ruang per tiket)"
    users |o--o{ messages : "sender_id (NULL untuk pesan tamu)"
    tickets |o--o{ attachments : "ticket_id (opsional)"
    messages |o--o{ attachments : "message_id (opsional)"
    users |o--o{ attachments : "uploader_id (opsional)"
    users ||..o{ notifications : "notifiable (polimorfik, tanpa FK)"
    users ||--o{ push_subscriptions : "user_id"
    users |o--o{ audit_logs : "actor_id (NULL untuk aksi sistem)"
    tickets ||..o{ audit_logs : "auditable (polimorfik, tanpa FK)"
    users ||..o{ otp_tokens : "email (tanpa FK, autentikasi berbasis email)"
    categories |o--o{ categories : "parent_id (hierarki opsional)"
```

### 1.2 ERD Lookup (15 tabel)

```mermaid
erDiagram
    roles ||--o{ users : "role_code"
    roles ||--o{ status_transitions : "role_code (tanpa FK, plus GUEST/SYSTEM)"
    ticket_statuses ||--o{ tickets : "status_code"
    ticket_statuses ||--o{ status_transitions : "from_status_code"
    ticket_statuses ||--o{ status_transitions : "to_status_code"
    priorities ||--o{ tickets : "priority_code"
    priorities ||--o{ sla_policies : "priority_code"
    ticket_sources ||--o{ tickets : source_code
    escalation_levels ||--o{ tickets : escalation_level_code
    ticket_schedule_statuses ||--o{ ticket_schedules : status_code
    asset_conditions ||--o{ assets : "condition_code"
    asset_conditions ||--o{ asset_logs : "condition_before_code / condition_after_code"
    asset_statuses ||--o{ assets : "status_code"
    divisions ||--o{ users : "division_code"
    notification_types |o--o{ notifications : type_code
    audit_actions ||--o{ audit_logs : action_code
    asset_log_actions ||--o{ asset_logs : action_code
    rejection_reasons |o--o{ tickets : rejected_reason_code
    file_types ||--o{ attachments : file_type_code
```

**Legenda cardinality:** `||` = tepat satu, `|o` = nol atau satu (FK nullable), `o{` = nol atau banyak, `|{` = satu atau banyak, `..` = relasi logis tanpa FK fisik (polimorfik/snapshot).

---

## 2. Definisi Tabel

### 2.1 `users`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `name` | `VARCHAR(100)` | Nama lengkap. |
| `email` | `VARCHAR(255)` | Unique; dipakai login dan pencocokan `otp_tokens`. |
| `password` | `VARCHAR(255)` | Hash bcrypt; wajib untuk akun internal. |
| `role_code` | `VARCHAR(30)` FK → `roles.code` | 3 role internal (`SUPER_ADMIN`, `TECHNICIAN`, `REQUESTER`); **tanpa default kolom** — registrasi menetapkan `REQUESTER` secara eksplisit (D27). Otorisasi tetap di Policy kode (§2.16.2). |
| `division_code` | `VARCHAR(30)` NULL FK → `divisions.code` | Divisi/unit kerja (nilai yang diharapkan `IT_SUPPORT` / `SARPAS`); **satu kolom** (keputusan D21). |
| `avatar_url` | `VARCHAR(255)` NULL | URL foto profil. |
| `email_verified_at` | `DATETIME` NULL | Waktu email terverifikasi (link bertanda tangan). NULL = belum terverifikasi; boleh login tetapi **tidak boleh membuat tiket** (gerbang policy `createTicket`, keputusan D13). |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps bawaan Laravel. |
| `deleted_at` | `DATETIME` NULL | Soft delete agar riwayat tiket/audit tetap utuh [ASUMSI — audit trail tidak boleh putus]. |

**Indexes:** `UNIQUE(email)`; `INDEX(role_code)`; `INDEX(division_code)`.

**Catatan:** Tamu publik **tidak** memiliki baris di tabel ini (tanpa akun). Kolom `remember_token` dan kolom bawaan Laravel/Fortify lainnya mengikuti migrasi bawaan framework dan tidak didokumentasikan di sini.

### 2.2 `rooms`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `code` | `VARCHAR(20)` | Unique; kode ruang (mis. `R-203`, `LAB-1`). |
| `name` | `VARCHAR(100)` | Nama ruang. |
| `building` | `VARCHAR(50)` NULL | Gedung/wing [ASUMSI — kebutuhan filter lokasi belum didefinisikan di PRD]. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(code)`.

**Catatan:** Sumber data ruangan adalah master data sekolah; digunakan juga oleh `kbm_slots` untuk validasi bentrok jadwal.

### 2.3 `categories`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `name` | `VARCHAR(100)` | Nama kategori tiket. |
| `slug` | `VARCHAR(120)` | Unique; dipakai URL/filter. |
| `description` | `TEXT` NULL | Deskripsi opsional. |
| `parent_id` | `BIGINT UNSIGNED` NULL | Self-FK → `categories.id`; hierarki kategori bersifat opsional (cukup satu level bila tidak dipakai) [ASUMSI]. |
| `is_active` | `BOOLEAN` | Default `true`; kategori non-aktif tidak bisa dipilih tiket baru. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(slug)`; `INDEX(parent_id)`.

**Catatan:** Saat `parent_id` diisi, kategori bersifat turunan (mis. `Hardware` → `Printer`); validasi supaya induk tidak menjadi turunan dirinya sendiri dilakukan di aplikasi.

### 2.4 `assets`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `asset_code` | `VARCHAR(50)` | Unique; kode aset (mis. `AST-PRN-001`). |
| `name` | `VARCHAR(150)` | Nama aset. |
| `category_id` | `BIGINT UNSIGNED` FK → `categories.id` | Wajib; kategori aset. |
| `room_id` | `BIGINT UNSIGNED` FK → `rooms.id` | Wajib; lokasi aset saat ini. |
| `condition_code` | `VARCHAR(30)` FK → `asset_conditions.code` | Kondisi fisik (`BAIK`, `RUSAK_RINGAN`, `RUSAK_BERAT`, `PENSIUN`) [ASUMSI — nilai lookup diturunkan dari kebutuhan pelaporan kerusakan]. |
| `status_code` | `VARCHAR(30)` FK → `asset_statuses.code` | Status operasional (`TERSEDIA`, `DIPAKAI`, `DALAM_PERBAIKAN`) [ASUMSI — dipisah dari kondisi agar kondisi fisik dan ketersediaan tidak saling membatasi]. |
| `acquired_at` | `DATE` NULL | Tanggal perolehan. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(asset_code)`; `INDEX(category_id)`; `INDEX(room_id)`; `INDEX(condition_code)`; `INDEX(status_code)`.

**Catatan:** Aset dapat menjadi subjek tiket (`tickets.asset_id`) dan perubahan kondisinya dicatat di `asset_logs`.

### 2.5 `asset_logs`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `asset_id` | `BIGINT UNSIGNED` FK → `assets.id` | Wajib; aset yang dicatat. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` NULL | Tiket pemicu catatan; NULL bila catatan berasal dari inventarisasi mandiri. |
| `actor_id` | `BIGINT UNSIGNED` FK → `users.id` | Wajib; pelaku tindakan. |
| `action_code` | `VARCHAR(30)` FK → `asset_log_actions.code` | Kode aksi lookup (mis. `DILAPORKAN_RUSAK`, `DIPERBAIKI`, `DIALIH_RUANGKAN`). |
| `notes` | `TEXT` NULL | Keterangan tambahan. |
| `condition_before_code` | `VARCHAR(30)` NULL FK → `asset_conditions.code` | Kondisi sebelum [ASUMSI — nullable karena tidak selalu ada pengamatan kondisi awal]. |
| `condition_after_code` | `VARCHAR(30)` NULL FK → `asset_conditions.code` | Kondisi sesudah [ASUMSI — sama]. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(asset_id)`; `INDEX(ticket_id)`; `INDEX(actor_id)`; `INDEX(condition_before_code)`; `INDEX(condition_after_code)`.

**Catatan:** Tabel ini bersifat append-only secara logis; baris lama tidak boleh diubah setelah ditulis.

### 2.6 `sla_policies`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `priority_code` | `VARCHAR(30)` FK → `priorities.code` | Unique; satu kebijakan aktif per prioritas (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`). Angka SLA tidak disimpan di `priorities` (§2.16.5). |
| `response_minutes` | `INT UNSIGNED` | Target respons pertama (menit). |
| `resolution_minutes` | `INT UNSIGNED` | Target penyelesaian (menit). |
| `working_hours_only` | `BOOLEAN` | Default `false`; `true` = SLA hanya dihitung pada jam kerja. MVP memakai kalender 24/7 sehingga default `false`, kolom disiapkan untuk kebijakan jam kerja kelak (D18). |
| `is_active` | `BOOLEAN` | Default `true`. |
| `effective_from` | `DATETIME` NULL | Mulai berlaku; NULL berarti berlaku sejak awal. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(priority_code)`.

**Catatan — nilai SLA (D18):** satuan disimpan sebagai menit. **MVP menghitung kalender 24/7** (`working_hours_only = false`), sehingga hitung mundur berjalan terus tanpa jeda jam kerja; label “jam/hari kerja” pada tabel adalah target kebijakan yang baru berlaku penuh bila `working_hours_only = true` diaktifkan kelak. Konversi acuan: `1 hari kerja = 8 jam = 480 menit`.

| Prioritas (`priority_code`) | Response (target) | `response_minutes` | Resolution (target) | `resolution_minutes` |
| :--- | :--- | ---: | :--- | ---: |
| `LOW` | 8 jam kerja | 480 | 3 hari kerja | 1440 |
| `MEDIUM` | 4 jam kerja | 240 | 2 hari kerja | 960 |
| `HIGH` | 2 jam kerja | 120 | 1 hari kerja | 480 |
| `CRITICAL` | 30 menit | 30 | 4 jam | 240 |

SLA **dijeda** saat tiket berada pada status `PENDING` dan `PENDING_VERIFICATION` (penanda jeda tersimpan di `tickets.sla_paused_at`, aturan pause dibaca dari kolom `pause_sla` pada `ticket_statuses` §2.16.3) [ASUMSI — diambil dari kontrak SLA].

### 2.7 `tickets`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `ticket_number` | `VARCHAR(20)` | Unique; format `TK-YYYYMM-NNN` — sekuensial per bulan, restart bulanan, dibuat saat submit tamu (keputusan D22). |
| `source_code` | `VARCHAR(30)` FK → `ticket_sources.code` | Asal pembuatan: `INTERNAL` atau `GUEST`. |
| `user_id` | `BIGINT UNSIGNED` FK → `users.id` NULL | Pelapor internal; NULL bila `source = 'guest'`. |
| `guest_name` | `VARCHAR(100)` NULL | Nama tamu (hanya tiket tamu). |
| `guest_contact` | `VARCHAR(100)` NULL | Email/telepon tamu untuk penelusuran. |
| `guest_class` | `VARCHAR(50)` NULL | Kelas/identitas siswa; dipakai rate limit per identitas. |
| `tracking_code_hash` | `VARCHAR(64)` NULL | Hash SHA-256 dari kode penelusuran tamu; kode asli tidak pernah disimpan. |
| `tracking_expires_at` | `DATETIME` NULL | Masa berlaku kode penelusuran tamu. |
| `category_id` | `BIGINT UNSIGNED` FK → `categories.id` | Wajib. |
| `room_id` | `BIGINT UNSIGNED` FK → `rooms.id` NULL | Lokasi kejadian. |
| `asset_id` | `BIGINT UNSIGNED` FK → `assets.id` NULL | Aset terkait. |
| `assigned_to` | `BIGINT UNSIGNED` FK → `users.id` NULL | Teknisi penanggung jawab. |
| `triaged_by` | `BIGINT UNSIGNED` FK → `users.id` NULL | Super Admin yang melakukan triase/verifikasi. |
| `title` | `VARCHAR(200)` | Judul singkat. |
| `description` | `TEXT` | Uraian masalah. |
| `priority_code` | `VARCHAR(30)` FK → `priorities.code` | Default `MEDIUM` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`). |
| `status_code` | `VARCHAR(30)` FK → `ticket_statuses.code` | 11 status (`PENDING_VERIFICATION`, `OPEN`, `ASSIGNED`, `SCHEDULED`, `IN_PROGRESS`, `PENDING`, `ESCALATED`, `RESOLVED`, `REOPENED`, `CLOSED`, `REJECTED_SPAM`); default `PENDING_VERIFICATION` (tiket baru, internal maupun tamu, mengikuti matriks di `docs/PRD.md`). Validasi transisi **membaca tabel `status_transitions`** (§2.16.4) di domain service — bukan enum, bukan hardcode. |
| `escalation_level_code` | `VARCHAR(30)` FK → `escalation_levels.code` | Default `NONE`; nilai eskalasi versi ini hanya `L1` (satu level). |
| `sla_response_due_at` | `DATETIME` NULL | Tenggat respons terhitung dari pembuatan/verifikasi. |
| `sla_resolution_due_at` | `DATETIME` NULL | Tenggat penyelesaian. |
| `sla_paused_at` | `DATETIME` NULL | Waktu mulai jeda SLA; NULL berarti SLA berjalan [ASUMSI — penanda pause dipilih agar sisa SLA dapat dihitung ulang tanpa kolom durasi terpisah]. |
| `sla_paused_reason` | `VARCHAR(255)` NULL | Alasan jeda (diisi saat `pauseTicket`), dipakai untuk audit/penjelasan SLA. |
| `opened_at` | `DATETIME` NULL | Waktu tiket resmi dibuka. |
| `first_response_at` | `DATETIME` NULL | Waktu respons pertama (dipakai hitung SLA response). |
| `resolved_at` | `DATETIME` NULL | Waktu status `RESOLVED`. |
| `closed_at` | `DATETIME` NULL | Waktu status `CLOSED` (manual atau auto-close). |
| `resolution_notes` | `TEXT` NULL | Catatan penyelesaian yang wajib diisi teknisi saat `IN_PROGRESS`/`ESCALATED` → `RESOLVED`. |
| `csat_rating` | `TINYINT UNSIGNED` NULL | 1–5; diisi requester saat status `RESOLVED` [ASUMSI — CSAT disimpan kolom, bukan tabel terpisah]. |
| `csat_comment` | `VARCHAR(500)` NULL | Komentar CSAT. |
| `csat_rated_at` | `DATETIME` NULL | Waktu pengisian CSAT. |
| `rejected_reason_code` | `VARCHAR(30)` NULL FK → `rejection_reasons.code` | Alasan penolakan untuk moderasi `REJECTED_SPAM`. |
| `rejected_reason_note` | `VARCHAR(255)` NULL | Catatan manual alasan penolakan/verifikasi gagal; terutama diisi bila `rejected_reason_code = LAINNYA`. |
| `cancel_reason` | `VARCHAR(255)` NULL | Alasan pembatalan oleh requester (`docs/PRD.md` §4.3.2 butir #22; baris seeder #25–#27 di `docs/LOOKUP_REFERENCE.md` §3.3); teks bebas, bukan lookup [ASUMSI — pembatalan oleh pelapor berbeda konteks dengan penolakan moderasi sehingga tidak memakai `rejection_reasons`]. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(ticket_number)`; `INDEX(status_code, priority_code, created_at)`; `INDEX(category_id)`; `INDEX(room_id)`; `INDEX(asset_id)`; `INDEX(assigned_to)`; `INDEX(triaged_by)`; `INDEX(user_id)`.

**Catatan:**

* Kolom `guest_*` dan `tracking_*` hanya terisi untuk `source = 'guest'`; kolom `user_id` hanya terisi untuk `source = 'internal'` (satu pelapor, tidak pernah keduanya).
* `ticket_number` dihitung per bulan (`TK-YYYYMM-NNN`) dan **restart tiap bulan**; keunikan nomor dipertahankan oleh unique index, penomoran konkurensi ditangani aplikasi (insert dengan retry) [D22].
* Matriks transisi status kini **terwakili oleh tabel lookup `status_transitions`** (§2.16.4) — backend membaca tabel itu untuk memvalidasi transisi, bukan enum hardcoded. Rujukan aturan bisnisnya tetap matriks di `docs/PRD.md` §4.3.2 — lihat §3.

### 2.8 `ticket_schedules`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` | Wajib. |
| `technician_id` | `BIGINT UNSIGNED` FK → `users.id` | Wajib; teknisi yang dijadwalkan. |
| `start_at` | `DATETIME` | Mulai eksekusi. |
| `end_at` | `DATETIME` | Selesai eksekusi. |
| `note` | `TEXT` NULL | Catatan penjadwalan. |
| `status_code` | `VARCHAR(30)` FK → `ticket_schedule_statuses.code` | Status jadwal: `SCHEDULED`, `CANCELLED`, atau `COMPLETED`. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(ticket_id)`; `INDEX(technician_id, start_at)`.

**Catatan:** Validasi **bentrok jadwal teknisi** (dua rentang saling tumpang tindih) dilakukan di aplikasi, bukan constraint DB — interval overlap tidak bisa dinyatakan sebagai unique constraint sederhana [ASUMSI].

### 2.9 `kbm_slots`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `room_id` | `BIGINT UNSIGNED` FK → `rooms.id` | Wajib; ruang yang terpakai. |
| `day_of_week` | `TINYINT UNSIGNED` | 1 = Senin … 7 = Minggu. |
| `start_time` | `TIME` | Jam mulai KBM/kegiatan. |
| `end_time` | `TIME` | Jam selesai. |
| `label` | `VARCHAR(100)` NULL | Label kegiatan (mis. `Upacara`, `Matematika XII-A`). |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(room_id, day_of_week, start_time)`.

**Catatan:** Unique constraint hanya mencegah dua jadwal dengan **jam mulai sama** di ruang/hari yang sama; validasi **tumpang tindih rentang** (`start_time < existing.end_time AND end_time > existing.start_time`) tetap dilakukan aplikasi [ASUMSI — kebutuhan validasi bentrok jam KBM saat menetapkan `ticket_schedules`].

### 2.10 `messages`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` | Wajib; satu ruang percakapan per tiket. |
| `sender_id` | `BIGINT UNSIGNED` FK → `users.id` NULL | Pengguna internal; NULL untuk pesan yang dikirim tamu. |
| `guest_name` | `VARCHAR(100)` NULL | Nama tamu pada pesan tamu [ASUMSI — lihat catatan]. |
| `guest_contact` | `VARCHAR(100)` NULL | Kontak tamu pada pesan tamu [ASUMSI — lihat catatan]. |
| `body` | `TEXT` | Isi pesan. |
| `is_internal` | `BOOLEAN` | Default `false`; `true` = Internal Note (hanya terlihat role internal). |
| `read_at` | `DATETIME` NULL | Waktu pesan dibaca pihak lawan. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(ticket_id, created_at)`; `INDEX(sender_id)`.

**Catatan — pesan tamu (D20):** kontrak menawarkan dua alternatif (menambah kolom identitas tamu **atau** menjelaskan alternatif). Keputusan yang didokumentasikan: pesan tamu disimpan dengan `sender_id = NULL` plus `guest_name`/`guest_contact` yang disalin dari tiket induk, sehingga (a) tidak perlu membuat akun `users` untuk tamu, (b) identitas pesan tetap dapat ditampilkan, dan (c) aturan baca tetap satu pintu: baris dengan `is_internal = true` tidak pernah ikut diquery untuk tamu. Alternatif lain (akun `users` sementara bertipe tamu) ditolak karena bertentangan dengan prinsip "tamu tanpa akun". Lihat §7 Q1 (terjawab).

### 2.11 `attachments`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `uploader_id` | `BIGINT UNSIGNED` FK → `users.id` NULL | Pengunggah internal; NULL bila unggahan berasal dari form tamu. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` NULL | Tiket induk (diisi bila unggahan belum terikat pesan). |
| `message_id` | `BIGINT UNSIGNED` FK → `messages.id` NULL | Pesan terkait (diisi untuk lampiran chat). |
| `original_name` | `VARCHAR(255)` | Nama file asli (untuk ditampilkan). |
| `path` | `VARCHAR(255)` | Path relatif pada disk. |
| `disk` | `VARCHAR(30)` | Disk storage; default `local` (private) diakses lewat signed URL [ASUMSI — lampiran berisi data sekolah sehingga defaultnya private]. |
| `mime_type` | `VARCHAR(100)` | MIME type terverifikasi dari hasil inspeksi isi file, bukan hanya nama berkas. |
| `file_type_code` | `VARCHAR(30)` FK → `file_types.code` | Jenis file hasil validasi; lookup menyimpan ekstensi, MIME type, dan batas ukuran. |
| `size_bytes` | `BIGINT UNSIGNED` | Ukuran file dalam byte. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(ticket_id)`; `INDEX(message_id)`; `INDEX(uploader_id)`.

**Catatan — pembatasan ukuran/tipe file [ASUMSI, dari kontrak lampiran]:** gambar `jpg/jpeg/png/webp` ≤ 5 MB; `pdf/docx/xlsx` ≤ 10 MB; ≤ 5 file per pesan chat; ≤ 3 file per submit tamu; total ≤ 50 MB per tiket. Pembatasan divalidasi aplikasi — skema ini hanya menyimpan `size_bytes`/`mime_type` untuk mendukung validasi dan audit.

### 2.12 `notifications`

Tabel bawaan Laravel (`database` + `broadcast`), channel broadcast `App.Models.User.{id}`.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `CHAR(36)` PK | UUID (bukan auto-increment), mengikuti migrasi bawaan Laravel. |
| `type` | `VARCHAR(255)` | Kelas notifikasi (mis. `App\Notifications\TicketAssigned`) — bawaan framework, tetap dipertahankan. |
| `type_code` | `VARCHAR(30)` NULL FK → `notification_types.code` | Kode notifikasi lookup untuk filter/label. Pemetaan kelas ↔ kode ada di konfigurasi kode. |
| `notifiable_type` | `VARCHAR(255)` | Tipe notifiable (`App\Models\User`). |
| `notifiable_id` | `BIGINT UNSIGNED` | ID notifiable. |
| `data` | `TEXT` (JSON) | Payload notifikasi. |
| `read_at` | `DATETIME` NULL | Waktu dibaca. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(notifiable_type, notifiable_id)` (bawaan Laravel); `INDEX(type_code)`.

**Catatan:** Relasi `notifiable` bersifat polimorfik sehingga tidak ada FK fisik — integritasnya dijaga aplikasi. Channel `broadcast` tidak menyimpan data tambahan di tabel ini; data realtime sepenuhnya mengandalkan Reverb. Tabel `push_subscriptions` dibuat terpisah (§2.15) untuk subscription Web Push [ASUMSI — Increment 5].

### 2.13 `otp_tokens`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `email` | `VARCHAR(255)` | Tujuan pengiriman kode OTP. |
| `code_hash` | `VARCHAR(255)` | Hash dari kode 6 digit; kode asli tidak pernah disimpan. |
| `expires_at` | `DATETIME` | Masa berlaku 5 menit sejak pembuatan. |
| `attempts` | `TINYINT UNSIGNED` | Default `0`; maksimum 5 percobaan. |
| `consumed_at` | `DATETIME` NULL | Waktu kode berhasil dipakai. |
| `ip_address` | `VARCHAR(45)` NULL | IP pemohon (IPv6 45 karakter); untuk audit & rate limit. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(email)`.

**Catatan — parameter OTP [ASUMSI, dari kontrak]:** kode 6 digit, berlaku 5 menit, maksimum 5 percobaan, resend cooldown 60 detik, kode disimpan hashed. Tidak ada FK ke `users` karena OTP dipakai sebelum sesi terbentuk (login 2 langkah); tamu **tidak** memakai OTP — verifikasi tamu memakai kode tiket + kontak. Baris kedaluwarsa dibersihkan oleh scheduled task.

### 2.14 `audit_logs`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `actor_id` | `BIGINT UNSIGNED` FK → `users.id` NULL | Pelaku; NULL bila aksi dijalankan sistem (cron, auto-close). |
| `action_code` | `VARCHAR(30)` FK → `audit_actions.code` | Kode aksi lookup (mis. `TICKET_ASSIGNED`, `TICKET_STATUS_CHANGED`). |
| `action_name` | `VARCHAR(100)` NULL | Snapshot nama aksi saat peristiwa agar label riwayat tetap terbaca jika nama lookup berubah. |
| `auditable_type` | `VARCHAR(255)` | Tipe objek (mis. `App\Models\Ticket`). |
| `auditable_id` | `BIGINT UNSIGNED` | ID objek. |
| `changes` | `JSON` NULL | Diff before/after per kolom (bukan seluruh baris). |
| `ip_address` | `VARCHAR(45)` NULL | IP pelaku. |
| `user_agent` | `VARCHAR(255)` NULL | User agent pelaku. |
| `created_at` | `DATETIME` | Waktu kejadian. **Tidak ada `updated_at`** [ASUMSI — tabel append-only]. |

**Indexes:** `INDEX(auditable_type, auditable_id)`; `INDEX(created_at)`; `INDEX(actor_id)`; `INDEX(action_code)`.

**Catatan:** Penulisan audit log dibahas detail di §5. Relasi `auditable` bersifat polimorfik — tidak ada FK fisik.

### 2.15 `push_subscriptions`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `user_id` | `BIGINT UNSIGNED` FK → `users.id` | Wajib; pemilik perangkat. |
| `endpoint` | `VARCHAR(500)` | Endpoint push unik per perangkat. |
| `keys` | `JSON` | Kunci `auth` dan `p256dh` untuk enkripsi payload Web Push. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(endpoint)`; `INDEX(user_id)`.

**Catatan:** Tabel ini dipakai mulai **Increment 5** (notifikasi push) [ASUMSI — belum ada pada increment sebelumnya, sehingga boleh dibuat belakangan]. Subscription yang sudah kadaluarsa dihapus saat push gagal dengan kode `404`/`410`.

### 2.16 Tabel Lookup (15)

Seluruh nilai dinamis yang semula menjadi MySQL `ENUM` dimodelkan sebagai tabel lookup (lihat konvensi pada header dokumen). **Kanoni isi seeder per tabel ada di `docs/LOOKUP_REFERENCE.md` §3 — dokumen itu satu-satunya sumber daftar nilai**, bagian ini hanya mendefinisikan skemanya. Total skema target: **30 tabel (15 inti + 15 lookup)**. Pada versi awal seluruh lookup bersifat **read-only di UI** (diisi seeder, halaman kelola = pengembangan lanjutan) [ASUMSI — LOOKUP_REFERENCE §7].

#### 2.16.1 Skema standar lookup

Lima belas tabel memakai kolom standar berikut kecuali disebut lain di sub-bagian berikutnya:

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `code` | `VARCHAR(30)` | **Unique**, UPPER_SNAKE_CASE, stabil setelah dipakai — kunci natural seeder dan rujukan aplikasi (bukan `id`). |
| `name` | `VARCHAR(60)` | Label tampilan. |
| `description` | `VARCHAR(255)` NULL | Keterangan tambahan. |
| `sort_order` | `SMALLINT` | Urutan tampilan. |
| `is_active` | `BOOLEAN` | Default `true`; nilai yang tidak lagi dipakai disembunyikan dengan `false`, **tidak dihapus**. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Index standar:** `UNIQUE(code)` (sekaligus menopang seluruh FK ke `.code`). Setiap tabel di bawah bersifat kecil (≤ puluhan baris) sehingga aman di-cache — lihat §4.5.

#### 2.16.2 `roles`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Catatan:** otorisasi tetap di Policy kode (Laravel Policy + directive `@can`/`@guard`) — tabel ini hanya lookup data/tampilan/filter; matriks hak akses tetap di `docs/PRD.md` §6.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.1.

#### 2.16.3 `ticket_statuses`

* **Kolom khusus:**

  | Kolom | Tipe | Keterangan |
  | :--- | :--- | :--- |
  | `badge_tone` | `VARCHAR(10)` | Penunjuk gaya badge (mis. `blue`, `red`, `green`) — warna hex tetap milik `docs/UI_SPECIFICATION.md` §4.1. |
  | `badge_style` | `VARCHAR(10)` | Gaya badge (`tint`, `outline`, `solid`). |
  | `is_terminal` | `BOOLEAN` | `true` = status tanpa transisi keluar pada alur normal. |
  | `pause_sla` | `BOOLEAN` | `true` = SLA dijeda pada status ini — kolom inilah yang membaca aturan pause. |

* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.2 (11 status).

#### 2.16.4 `status_transitions`

* **Kolom khusus:**

  | Kolom | Tipe | Keterangan |
  | :--- | :--- | :--- |
  | `from_status_code` | `VARCHAR(30)` NULL FK → `ticket_statuses.code` | Status asal; `NULL` = baris pembuatan tiket. |
  | `to_status_code` | `VARCHAR(30)` FK → `ticket_statuses.code` | Status tujuan. |
  | `role_code` | `VARCHAR(30)` | Kode `roles` **ditambah dua kode khusus tanpa FK**: `GUEST` (tamu tanpa akun) dan `SYSTEM` (auto-close/escalasi otomatis). |
  | `requires_reason` | `BOOLEAN` | Default `false`; `true` = transisi wajib menyertakan alasan. |
  | `requires_assignee` | `BOOLEAN` | Default `false`; `true` = transisi wajib menetapkan teknisi. |
  | `sort_order` | `SMALLINT` | Urutan baca/deret. |

* **Index:** `UNIQUE(from_status_code, to_status_code, role_code)`; index pada `from_status_code` dan `to_status_code` (FK).
* **Catatan idempotensi:** unique index MySQL menganggap banyak `NULL` saling berbeda, sehingga baris pembuatan (`from_status_code IS NULL`) **tidak tercakup** keunikan — seeder menjaga idempotensinya lewat pencarian null-safe (`WHERE from_status_code <=> ?`), bukan lewat constraint.
* **Catatan validasi:** backend **wajib** memvalidasi transisi dari tabel ini di domain service (bukan hardcode, bukan tombol UI) — transisi tanpa baris yang cocok → error GraphQL (`docs/API_SPEC.md`); aturan tambahan yang tidak muat di kolom tetap di Policy/domain service (`docs/PRD.md`).
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.3 (27 baris, salinan matriks `docs/PRD.md` §4.3.2).

#### 2.16.5 `priorities`

* **Kolom khusus:** `badge_tone` `VARCHAR(10)` (penunjuk gaya badge).
* **Catatan:** angka SLA **tidak** ada di tabel ini — tetap di `sla_policies` (§2.6) agar kebijakan SLA bisa berubah tanpa menyentuh dictionary.
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.4 (4 prioritas).

#### 2.16.6 `asset_conditions`

* **Kolom khusus:** `severity` `TINYINT UNSIGNED` (urutan keparahan, mis. `0` = baik … `3` = pensiun).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.5 (4 nilai).

#### 2.16.7 `asset_statuses`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.6 (3 nilai).

#### 2.16.8 `divisions`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.7 (2 divisi).

#### 2.16.9 `notification_types`

* **Kolom khusus:** tidak ada — kolom `description` bawaan dipakai untuk **pemicu → penerima** (mis. "Tiket baru → Super Admin").
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.8 (9 tipe).

#### 2.16.10 `audit_actions`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.9 (14 aksi, seed awal yang dapat bertambah).

#### 2.16.11 `asset_log_actions`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.10 (3 aksi).

#### 2.16.12 `rejection_reasons`

* **Kolom khusus:** tidak ada (skema standar §2.16.1).
* **Index:** `UNIQUE(code)`.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.11 (3 alasan).

#### 2.16.13 `file_types`

* **Kolom khusus:**

  | Kolom | Tipe | Keterangan |
  | :--- | :--- | :--- |
  | `extensions` | `VARCHAR(100)` | Daftar ekstensi yang diizinkan, dipisah koma (mis. `.jpg,.jpeg`). |
  | `mime_type` | `VARCHAR(100)` | MIME type utama untuk verifikasi isi file. |
  | `max_bytes` | `INT UNSIGNED` | Batas ukuran maksimum per file (byte) untuk tipe ini. |

* **Index:** `UNIQUE(code)`.
* **Catatan:** batas per pesan (5), per submit tamu (3), dan per tiket (50 MB) tetap parameter `docs/PRD.md` §5.3 — bukan atribut per tipe.
* **Isi seeder:** `docs/LOOKUP_REFERENCE.md` §3.12 (6 tipe).

---

#### 2.16.14 `ticket_sources`

* Skema standar §2.16.1; `tickets.source_code` memiliki FK ke `ticket_sources.code`.
* Isi seeder: `docs/LOOKUP_REFERENCE.md` §3.13 (2 kode).

#### 2.16.15 `ticket_schedule_statuses`

* Skema standar §2.16.1; `ticket_schedules.status_code` memiliki FK ke `ticket_schedule_statuses.code`.
* Isi seeder: `docs/LOOKUP_REFERENCE.md` §3.14 (3 kode).

#### 2.16.16 `escalation_levels`

* Skema standar §2.16.1; `tickets.escalation_level_code` memiliki FK ke `escalation_levels.code`.
* Isi seeder: `docs/LOOKUP_REFERENCE.md` §3.15 (2 kode: `NONE`, `L1`).
## 3. Relasi & Integritas

**Prinsip utama**

* Transisi status tiket kini **terwakili oleh tabel lookup `status_transitions`** (§2.16.4). Basis data hanya menyimpan status terkini pada `tickets.status_code` (FK → `ticket_statuses.code`); validasi transisi legal dilakukan **domain service** dengan membaca `status_transitions` (bukan enum, bukan hardcode) dan dirujuk ke **matriks transisi di `docs/PRD.md` §4.3.2**. Sifat diverifikasi (dilarang diam-diam di `SUPER_ADMIN`) juga urusan aplikasi, bukan constraint DB.
* Demikian pula, aturan SLA (penjadwalan tenggat, jeda `PENDING`/`PENDING_VERIFICATION` — dibaca dari kolom `pause_sla` `ticket_statuses`, eskalasi Level 1 → Super Admin, auto-close `RESOLVED` → `CLOSED` setelah 72 jam) dihitung aplikasi; basis data hanya menyimpan tenggat dan penanda (`sla_*_due_at`, `sla_paused_at`, `escalation_level_code`) (D18).
* Relasi polimorfik (`notifications.notifiable`, `audit_logs.auditable`) tidak memiliki FK fisik; keutuhannya dijaga aplikasi.
* **Semua pilihan domain memiliki FK ke tabel lookup.** Riwayat audit juga menyimpan `action_name` sebagai label saat peristiwa; lookup yang pernah dipakai dinonaktifkan, bukan dihapus.

**Aturan `onDelete` yang dipilih**

| Relasi (FK) | `onDelete` | Alasan |
| :--- | :--- | :--- |
| `tickets.user_id` → `users` | `restrict` | Tiket tidak boleh kehilangan pelapor; user hanya soft delete. |
| `tickets.category_id` → `categories` | `restrict` | Kategori wajib selama tiket ada. |
| `users.role_code` → `roles.code` | `restrict` | Role dipakai audit/tiket; nilai lookup tidak pernah dihapus. |
| `users.division_code` → `divisions.code` | `set null` | Divisi nullable. |
| `tickets.status_code` → `ticket_statuses.code` | `restrict` | Status wajib selama tiket ada. |
| `tickets.priority_code` → `priorities.code` | `restrict` | Prioritas wajib selama tiket ada. |
| `tickets.escalation_level_code` → `escalation_levels.code` | `restrict` | Level eskalasi wajib dan kodenya tidak dihapus. |
| `ticket_schedules.status_code` → `ticket_schedule_statuses.code` | `restrict` | Status jadwal wajib dan kodenya tidak dihapus. |
| `asset_logs.action_code` → `asset_log_actions.code` | `restrict` | Kode aksi riwayat aset wajib dan kodenya tidak dihapus. |
| `tickets.rejected_reason_code` → `rejection_reasons.code` | `restrict` | Alasan penolakan tetap terhubung ke lookup. |
| `notifications.type_code` → `notification_types.code` | `set null` | Referensi opsional; notifikasi tetap tersimpan. |
| `audit_logs.action_code` → `audit_actions.code` | `restrict` | Aksi audit wajib dan lookup tidak dihapus. |
| `attachments.file_type_code` → `file_types.code` | `restrict` | Tipe file yang divalidasi tetap tercatat. |
| `sla_policies.priority_code` → `priorities.code` | `restrict` | Kebijakan SLA menempel pada satu prioritas. |
| `assets.condition_code` → `asset_conditions.code` | `restrict` | Kondisi wajib selama aset ada. |
| `assets.status_code` → `asset_statuses.code` | `restrict` | Status operasional wajib selama aset ada. |
| `asset_logs.condition_before_code`, `asset_logs.condition_after_code` → `asset_conditions.code` | `set null` | Kolom nullable; referensi hilang tidak menghapus riwayat. |
| `asset_logs.actor_id`, `asset_logs.asset_id` → `users`/`assets` | `restrict` | Riwayat kerusakan wajib utuh. |
| `asset_logs.ticket_id` → `tickets` | `set null` | Riwayat aset tetap tersimpan meski tiket dihapus. |
| `tickets.room_id`, `tickets.asset_id`, `tickets.assigned_to`, `tickets.triaged_by` | `set null` | Kolom nullable; referensi hilang tidak menghapus tiket. |
| `messages.ticket_id` → `tickets` | `cascade` | Pesan ikut terhapus bersama tiket. |
| `attachments.ticket_id`, `attachments.message_id` → `tickets`/`messages` | `cascade` | Berkas terikat baris induknya. |
| `attachments.uploader_id`, `messages.sender_id` → `users` | `set null` | Identitas sekunder; pesan tidak boleh hilang. |

**Unique constraint penting:** `users.email`, `rooms.code`, `categories.slug`, `assets.asset_code`, `sla_policies.priority_code`, `tickets.ticket_number`, `kbm_slots(room_id, day_of_week, start_time)`, `push_subscriptions.endpoint`, plus `UNIQUE(code)` pada masing-masing 15 tabel lookup dan `status_transitions(from_status_code, to_status_code, role_code)`.

**Integritas khusus:**

* `check (csat_rating BETWEEN 1 AND 5)` dapat diterapkan sebagai check constraint MySQL [ASUMSI — opsional, aplikasi tetap memvalidasi].
* Satu pelapor tiket: `user_id` **atau** `guest_*` yang terisi, tidak keduanya — aturan bisnis aplikasi (foreign key `source_code` menjadi penentu).
* Keunikan nomor bulanan `TK-YYYYMM-NNN` ditangani unique index; retry dilakukan aplikasi bila terjadi balapan penomoran [D22].
* Overlap `ticket_schedules` dan rentang `kbm_slots` divalidasi aplikasi (lihat catatan §2.8 dan §2.9).
* Seluruh FK lookup menunjuk ke kolom `.code` (UNIQUE); InnoDB otomatis membuat index pada kolom FK tersebut, sehingga daftar `INDEX(..._code)` di §2.1, §2.4, §2.5, dst. sekadar mendokumentasikan index yang memang sudah ada — bukan index duplikat terpisah.
* Baris `status_transitions` dengan `from_status_code IS NULL` tidak dijaga unique index (NULL ≠ NULL); keunikan dan idempotensinya dijaga seeder dengan pencarian null-safe `<=>` (§2.16.4).

---

## 4. Strategi Index & Optimasi Query

### 4.1 Composite index untuk query dashboard & daftar tiket

Pola query utama pada dashboard dan halaman tiket adalah **filter → filter → urut**:

* Saring `status_code` dan `priority_code`, lalu urutkan `created_at` DESC.
* Filter lain: `category_id`, `room_id`, `assigned_to` (tugas saya), `user_id` (tiket saya).

Karena MySQL membaca composite index dari kiri ke kanan (*leftmost prefix*), index `tickets(status_code, priority_code, created_at)` disusun: kolom yang dibandingkan dulu (`status_code`, `priority_code`) baru kolom pengurut (`created_at`). Konseptual:

```sql
-- Didukung penuh oleh INDEX(status_code, priority_code, created_at)
SELECT * FROM tickets
WHERE status_code = 'OPEN' AND priority_code IN ('HIGH', 'CRITICAL')
ORDER BY created_at DESC
LIMIT 15;

-- Prefix index saja: cukup INDEX(status_code, ...) bagian kiri
SELECT * FROM tickets WHERE status_code = 'IN_PROGRESS';
```

Catatan penting:

* `IN (...)` pada `priority_code` tetap dapat memakai index, hanya bagian `status_code` saja yang memastikan urutan; pengurutan penuh baru terjamin saat `status_code` tetap dan `priority_code` juga bagian index.
* `tickets(asset_id)`, `tickets(triaged_by)`, `messages.sender_id`, `ticket_schedules.ticket_id` dsb. tetap dibuat karena InnoDB mewajibkan index pada setiap kolom FK.
* `audit_logs(created_at)` dan `audit_logs(auditable_type, auditable_id)` menopang laporan audit (filter per objek dan per rentang waktu) — lihat §5.
* `UNIQUE(kbm_slots(room_id, day_of_week, start_time))` dipakai sekaligus sebagai index baca saat validasi bentrok jadwal per ruang (prefix `room_id`).

### 4.2 Eager loading — mencegah N+1

Daftar tiket selalu menampilkan relasi `category`, `room`, `assignee`, `reporter`, serta lookup `status` dan `priority`. Pola yang benar (konseptual, Eloquent):

```php
// ❌ N+1: 1 query tiket + N query category + N query user + N query status
Ticket::where('status_code', 'OPEN')->get();

// ✅ eager load: tetap 1 + k (k = jumlah relasi)
Ticket::with(['status', 'priority', 'category', 'room', 'assignee', 'reporter'])
    ->where('status_code', 'OPEN')
    ->paginate(15);
```

* Eager loading wajib untuk setiap daftar yang me-render relasi (tiket + `status`/`priority`/`category`, pesan + pengirim, aset + ruang).
* Indirect N+1 pada relasi turunan (mis. `tickets.assignee.avatar_url`) cukup satu level `with` tambahan — `with(['assignee'])` sudah menyelesaikan karena relasi tersebut di-resolve satu batch.

### 4.3 Pagination

* Semua daftar menggunakan pagination (default 15, maksimum 100) — tidak pernah `SELECT` seluruh tabel.
* Pada GraphQL gunakan **connection pagination** (`@paginate(type: "connection")`) agar frontend mendapat `pageInfo` untuk infinite scroll dan cursor stabil.
* Query dashboard (hitungan per status/prioritas) menggunakan agregasi `COUNT ... GROUP BY` — menghitung di MySQL, bukan memuat baris ke memori lalu menghitung di PHP.

### 4.4 Lighthouse: `@with` dan batch loader

* **`@with(field: ["status", "priority", "category", "assignee", "room"])`** pada field `tickets` / `ticket` → Eloquent menyiapkan relasi sebelum resolve, sehingga resolusi field tidak memicu query per-baris.
* Untuk resolusi custom di luar relasi Eloquent (mis. `auditLogs(auditable: ...)`), gunakan **batch loader** (DataLoader) Lighthouse supaya N permintaan dalam satu request digabung menjadi satu query `WHERE id IN (...)`.
* Hindari `@resolver` yang menjalankan query di dalam loop; gabungkan dengan `whereIn` atau serahkan ke relasi Eloquent.
* `N+1` juga dapat dipantau di local dengan logging query per request pada tahap pengujian.

### 4.5 Index & optimasi tabel lookup

* **Index standar:** setiap tabel lookup memiliki `UNIQUE(code)`; setiap kolom FK `_code` pada tabel inti juga ter-index (otomatis dibuat InnoDB saat FK ditambahkan). `status_transitions` memakai `UNIQUE(from_status_code, to_status_code, role_code)` plus index pada masing-masing kolom FK-nya (§2.16.4).
* **Cache lookup di backend [ASUMSI — TTL 1 jam]:** ke-15 tabel lookup bersifat kecil dan nyaris-statis (hanya berubah saat seeder/redeploy), sehingga dimuat sekali lewat `Cache::remember('lookup.ticket_statuses', now()->addHour(), …)` — pola yang sama untuk tabel lain — lalu dipakai ulang di seluruh permintaan. TTL 1 jam dipilih agar perubahan hasil seeder terlihat tanpa restart worker [detail teknis — dapat dikalibrasi].
* **Eager load, bukan query per baris:** saat query daftar tiket, `status`, `priority`, dan `category` di-eager-load **satu batch** dengan `with()` Eloquent atau directive Lighthouse `@with(field: ["status", "priority", "category"])` — bukan resolve per baris (pola lengkap di §4.2 dan §4.4). Relasi lookup sama rapuhnya terhadap N+1 seperti relasi master data.
* **Ukuran kecil → aman di-cache per-permintaan:** tiap tabel lookup berisi ≤ puluhan baris (11 status, 30 transisi, 4 prioritas, …), sehingga seluruh tabel muat dalam satu baris query dan satu entri cache — tidak memerlukan strategi cache turunan (tag invalidasi per baris).

---

## 5. Pengelolaan Audit Log

* **Tabel terpisah dari tabel transaksi.** `audit_logs` tidak pernah "ditanam" sebagai kolom JSON pada `tickets`/`assets`, agar log tidak membesar bersama baris utama dan agar query transaksi tidak mem-parse JSON.
* **Penulisan setelah commit (afterCommit) melalui event/queue** [ASUMSI — alasan: menulis log sinkron menambah latensi pada setiap request mutation, dan log ikut hilang bila transaksi gagal]:
  1. Aksi bisnis dieksekusi dalam transaksi DB.
  2. Setelah commit, event `ModelPerformedAction` dipancarkan; listener mendaftarkan job ke queue `database`.
  3. Job menulis baris `audit_logs` — bila job gagal, transaksi inti tetap utuh (log adalah efek samping, bukan syarat keberhasilan).
  4. Bila transaksi dibatalkan, event tidak pernah dipancarkan sehingga tidak ada log untuk aksi yang tidak terjadi.
* **Kolom `changes` hanya menyimpan diff**, bukan seluruh baris: `{"priority_code": {"before": "MEDIUM", "after": "HIGH"}}`. Alasan: hemat ruang, aman (tidak menyalin data sensitif seperti hash), dan cukup untuk rekonstruksi riwayat.
* **Aksi sistem** (auto-close 72 jam, penghapusan otomatis) mencatat `actor_id = NULL` dan tetap memakai `action_code` yang sama (`AUTO_CLOSED` dari `audit_actions`, disertai `action_name` snapshot), sehingga laporan "siapa melakukan apa" tetap utuh.
* **Retensi (dikonfirmasi 2026-12-06, D19):** baris berumur **lebih dari 1 tahun** diarsipkan secara berkala ke tabel `audit_logs_archive` (atau berkas backup) lalu dihapus dari tabel aktif — alasan: menjaga ukuran tabel aktif dan kecepatan laporan tahunan.
* **Index waktu untuk laporan:** `INDEX(created_at)` menopang filter rentang tanggal (laporan bulanan/tahunan); `INDEX(auditable_type, auditable_id)` menopang riwayat per objek; `INDEX(actor_id)` menopang riwayat per pelaku.
* Perencanaan arsip berjalan sebagai scheduled task Laravel (harian), bukan pada rute HTTP.

```mermaid
sequenceDiagram
    participant C as Controller / Mutation GraphQL
    participant DB as MySQL (transaksi)
    participant E as Event listener (afterCommit)
    participant Q as Queue driver database
    participant A as audit_logs

    C->>DB: mulai transaksi
    C->>DB: tulis perubahan bisnis
    DB-->>C: commit
    C->>E: dispatch event (afterCommit)
    E->>Q: antar job RecordAuditLog
    C-->>C: respon ke klien (tanpa menunggu log)
    Q->>A: tulis baris (action_code, action_name, changes diff, ip, ua)
```

---

## 6. Migrasi dari Skema Sistem Lama

Skema lama (dokumentasi: `docs/archive/DATABASE-v1.md`) berisi 6 tabel inti: `users`, `tickets`, `ticket_milestones`, `conversations`, `messages`, plus tabel bawaan. Skema target berisi **30 tabel (15 inti + 15 lookup)**. Rincian perubahan:

| Aspek | Skema lama | Skema target | Tindakan |
| :--- | :--- | :--- | :--- |
| Role `users.role` | 3: `user`, `admin`, `agent` | 3: `SUPER_ADMIN`, `TECHNICIAN`, `REQUESTER` (tabel `roles`, §2.16.2) | **Ganti total + seeder:** baris `roles` disisipi seeder idempotent; `users` dibuat ulang dengan `role_code`. Pemetaan `user`→`REQUESTER`, `agent`→`TECHNICIAN`, `admin`→`SUPER_ADMIN` hanya referensi konseptual (D25, tanpa backfill). Role `SUPERVISOR` tidak dipakai pada versi ini. |
| Status tiket | 5: `open`, `in_progress`, `pending_review`, `resolved`, `closed` | 11 status di `ticket_statuses` (§2.16.3), kode UPPER_SNAKE | **Ganti total + seeder:** `ticket_statuses` + `status_transitions` diisi seeder; `tickets` dibuat baru dengan `status_code`. Tidak ada backfill data lama (D25). |
| Prioritas | 3: `low`, `medium`, `high` | 4: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` (tabel `priorities`, §2.16.5) | **Seeding `priorities`** (4 nilai); tiket lama tidak dipertahankan (D25). |
| Ruang chat | `conversations` (2 tipe `user_admin` / `agent_admin`) | **Tabel `conversations` dihapus** — satu ruang per tiket + `messages.is_internal` | Tabel dihapus; `messages` dibuat baru (D25), tanpa penyalinan percakapan lama. |
| Milestone | `ticket_milestones` | **Tidak dimigrasikan pada versi ini** | Tabel tidak dibuat; data lama tidak dipertahankan (D25). |
| Kolom tiket | `admin_id`, `agent_id` | `assigned_to`, `triaged_by`, + kolom SLA/tamu/CSAT | Skema baru langsung (bukan rename/backfill data lama — D25). |

### 6.1 Pemetaan status 5 → 11 (referensi konseptual)

> **D25 — ganti total:** pemetaan ini **tidak dijalankan** sebagai migrasi data. Tabel `tickets` dibuat ulang dari nol; bagian ini disimpan hanya sebagai rujukan bila data lama kelak perlu dipindahkan.

Nilai lama (lowercase, enum) dipetakan ke `code` baru di `ticket_statuses` (UPPER_SNAKE_CASE):

| Status lama | Status baru (`ticket_statuses.code`) | Catatan |
| :--- | :--- | :--- |
| `open` | `OPEN` | Langsung. |
| `in_progress` | `IN_PROGRESS` | Langsung. |
| `pending_review` | `PENDING` | Data lama saja; default disetujui 2026-12-06 (tidak memblokir MVP). |
| `resolved` | `RESOLVED` | Langsung. |
| `closed` | `CLOSED` | Langsung. |
| — | `ASSIGNED`, `SCHEDULED`, `ESCALATED`, `REOPENED`, `PENDING_VERIFICATION`, `REJECTED_SPAM` | Status baru; tidak ada data historis. |

### 6.2 Penghapusan `conversations`

Dulu: dua ruang per tiket (`user_admin` untuk pengguna↔admin, `agent_admin` antar-petugas). Sekarang: **satu ruang per tiket**, dengan penanda `messages.is_internal`.

> **Catatan D25 (ganti total):** penyalinan data lama **tidak dijalankan** pada proyek ini. Pemetaan di bawah hanya referensi konseptual bila kelak data lama perlu dipindahkan.

* Pesan dari `conversation` bertipe `user_admin` → `is_internal = false` (terlihat sampai ke tamu).
* Pesan dari `conversation` bertipe `agent_admin` → `is_internal = true` (Internal Note).
* `conversation_id` lama dipakai sebagai kunci batching saat menyalin ke `messages` baru, lalu kolom `conversation_id` dan tabel `conversations` dihapus.

### 6.3 Tabel baru (11 inti + 15 lookup)

Tabel inti: `rooms`, `categories`, `assets`, `asset_logs`, `sla_policies`, `ticket_schedules`, `kbm_slots`, `attachments`, `otp_tokens`, `audit_logs`, `push_subscriptions`.

Tabel lookup (§2.16): `roles`, `ticket_statuses`, `status_transitions`, `priorities`, `asset_conditions`, `asset_statuses`, `divisions`, `notification_types`, `audit_actions`, `asset_log_actions`, `rejection_reasons`, `file_types`, `ticket_sources`, `ticket_schedule_statuses`, `escalation_levels` — seluruhnya **diisi seeder idempotent** sesuai `docs/LOOKUP_REFERENCE.md` §3 (bukan migrasi data lama).

### 6.4 Strategi migrasi data — ganti total (D25)

| Kelompok data | Strategi | Alasan |
| :--- | :--- | :--- |
| Master data baru (`rooms`, `categories`, `sla_policies`, `kbm_slots`) + **15 tabel lookup** | **Seeding ulang** (seeder deterministik, idempotent) | Data rujukan buatan sendiri, volume kecil, tidak ada riwayat yang harus dipertahankan. Isi lookup mengikuti `docs/LOOKUP_REFERENCE.md` §3. |
| Data transaksi (`users`, `tickets`, `messages`, + `attachments`) | **Tidak dipertahankan (D25)** — dump/arsip bila perlu, lalu dibuat ulang dari seeder | Keputusan pengguna 2026-12-06: skema diganti total, bukan backfill. |
| `ticket_milestones` | **Tidak dimigrasikan**; data lama tidak dipertahankan (D25, Q2) | Modul milestone tidak ada di spesifikasi baru. |
| `notifications` | Tidak ada data lama (tabel lama belum pernah dibuat) | Tabel dibuat baru. |

**Alur ganti total:**

```mermaid
flowchart LR
    A[Arsipkan/dump DB lama<br/>bila masih dibutuhkan] --> B[Migrasi v1 dipensiunkan<br/>dari jalur migrate:fresh]
    B --> C[Buat set migrasi v2<br/>15 lookup → 15 inti]
    C --> D[Seed deterministik<br/>lookup + master data]
    D --> E[migrate:fresh --seed<br/>menghasilkan skema target murni]
    E --> F[Verifikasi jumlah baris<br/>dan validasi schema GraphQL]
```

* Urutan pembuatan tabel mengikuti dependensi FK: **15 tabel lookup** → `users` → `rooms`/`categories` → `assets` → `tickets` → (`asset_logs`, `ticket_schedules`, `messages`, `attachments`) → (`notifications`, `otp_tokens`, `audit_logs`, `push_subscriptions`).
* Migration lama (`tickets`, `ticket_milestones`, `conversations`, `messages`) **dipensiunkan** dan tidak menghasilkan tabel pada `migrate:fresh`.
* Seluruh data baru dibuat ulang dari seeder (`migrate:fresh --seed`); tidak ada langkah backfill.

---

## 7. Catatan & Pertanyaan (Semua Terjawab)

| # | Pertanyaan | Dampak | Status |
| :--- | :--- | :--- | :--- |
| Q1 | **Struktur pesan tamu pada `messages`.** Apakah `sender_id = NULL` + `guest_name`/`guest_contact` (keputusan yang terdokumentasi di §2.10), atau tamu diberi baris `users` tersendiri? | Menentukan kebijakan auth tamu dan aturan baca pesan. | ✅ Terjawab (2026-12-06, D20): `sender_id = NULL` + `guest_name`/`guest_contact`; tamu tanpa baris `users`. |
| Q2 | **Modul milestone dihapus?** `ticket_milestones` tidak muncul di spesifikasi baru. Konfirmasi: modulnya dihapus, atau digantikan fungsi lain (mis. `ticket_schedules`)? | Menentukan apakah data milestone dimigrasikan atau diarsipkan. | ✅ Terjawab (2026-12-05): tidak dimigrasikan; data lama diarsipkan. |
| Q3 | **Retensi `audit_logs`.** Asumsi di §5: arsip baris > 1 tahun. Berapa lama retensi minimum yang disyaratkan? | Menentukan jadwal job arsip dan ukuran penyimpanan. | ✅ Terjawab (2026-12-06, D19): arsip baris > 1 tahun. |
| Q4 | **Driver queue.** Kontrak menyebut `database` [ASUMSI]. Apakah tetap `database` ketika beban real-time (broadcast, audit, notifikasi) meningkat? | Menentukan kebutuhan Redis di lingkungan produksi. | ✅ Terjawab (2026-12-06, D19): tetap `database`; Redis = future work. |
| Q5 | **Kolom divisi `users`.** Kontrak menulis "division/tech division". Kebutuhan daftar/label divisi dijawab oleh tabel `divisions` (§2.16.8) + `users.division_code` (FK → `divisions.code`). | Filter assignment per bidang (`IT_SUPPORT`/`SARPAS`). | ✅ Terjawab (2026-12-06, D21): **satu kolom** `division_code`; tidak ada `tech_division` terpisah. |
| Q6 | **Penomoran `ticket_number`** `TK-YYYYMM-NNN` — apakah restart tiap bulan dan siapa yang berhak memperoleh nomor untuk tiket tamu yang diverifikasi? | Dampak pada balapan penomoran dan urutan verifikasi. | ✅ Terjawab (2026-12-06, D22): restart bulanan; nomor dibuat saat submit tamu (sebelum verifikasi). |
| Q7 | **Disk lampiran** (`local` private + signed URL, §2.11) vs `public` dengan URL langsung. | Keamanan dokumen sekolah vs kemudahan unduh PDF. | ✅ Terjawab (2026-12-06, D19): disk **lokal privat + signed URL**. |
| Q8 | **Pembersihan otomatis** `otp_tokens` dan `tracking_*` kadaluarsa — apakah sudah masuk scope scheduler? | Menentukan pekerjaan pada increment scheduler. | ✅ Terjawab (2026-12-06, D19): ya, masuk scope scheduler. |
| Q9 | **Referensi lintas dokumen:** `docs/PRD.md` (aturan bisnis) dan `docs/ARCHITECTURE.md` (arsitektur) keduanya sudah ada di `docs/` versi v2.1; versi lama tersimpan di `docs/archive/`. | Rujukan dalam dokumen ini valid. | ✅ Terjawab (2026-12-04). |
**Catatan akibat keputusan lookup (2026-12-04):**

* Nilai status/prioritas/role di seluruh lapisan kini **UPPER_SNAKE_CASE** (`code`), sedangkan kolom boolean/numerik (`is_internal`, `day_of_week`, `csat_rating`) tetap memakai tipe primitif, bukan enum.
* Validasi transisi status berpindah dari enum ke **tabel `status_transitions`** (§2.16.4), sehingga perubahan matriks transisi cukup lewat seeder tanpa migrasi skema.

**Hal yang sudah diputuskan dan tidak boleh dibuka kembali** (dari kontrak kanonikal): engine MySQL, 3 role internal, 11 status tiket, 4 prioritas, parameter SLA & pause-nya, parameter OTP, rate limit form tamu, batas lampiran, satu ruang chat per tiket dengan `is_internal`, channel broadcast `ticket.{id}` dan `App.Models.User.{id}`, eskalasi satu level, auto-close 72 jam, serta CSAT sebagai kolom `tickets`.
