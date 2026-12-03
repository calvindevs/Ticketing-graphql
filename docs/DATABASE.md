# Database Schema — Enterprise School Helpdesk & Asset Ticketing System

> **Status:** Dokumen desain skema target (target schema) untuk laporan akhir PKL, metode *Incremental Development*.
> **Rujukan kanonikal:** aturan bisnis (role, status tiket, SLA, batas lampiran, dsb.) berada di `docs/PRD.md`; penempatan kode, alur real-time, dan tiga permukaan otorisasi berada di `docs/ARCHITECTURE.md`. Dokumen ini tidak menggantikan keduanya — bila terjadi konflik, `docs/PRD.md` menang untuk aturan bisnis. Konsolidasi seluruh `[ASUMSI]` dan pertanyaan terbuka proyek berada di `docs/STATUS.md` (§4.2 dan §5).
>
> **Konvensi basis data**
>
> * Engine: **MySQL** (InnoDB), collation `utf8mb4_unicode_ci`.
> * Semua primary key (kecuali `notifications.id` yang UUID) adalah `BIGINT UNSIGNED AUTO_INCREMENT`.
> * Semua tabel memiliki `created_at` dan `updated_at` (`DATETIME`, nullable) kecuali `audit_logs` yang hanya memiliki `created_at` [ASUMSI — tabel audit bersifat append-only, `updated_at` tidak bermakna].
> * Skema ini adalah **desain target** yang menggantikan sistem ticketing lama (3 role, 5 status). Rincian perubahan dan strategi datanya ada di **Bagian 6 — Migrasi dari Skema Sistem Lama**.
> * Setiap keputusan yang belum ditetapkan pengguna ditandai **[ASUMSI]** beserta alasannya.

---

## 1. ERD

Diagram berikut mencakup seluruh 15 tabel beserta cardinality-nya. Relasi polimorfik (`notifiable` pada `notifications`, `auditable` pada `audit_logs`) hanya ditandai sebagai keterangan — tidak ada foreign key fisik di level database.

```mermaid
erDiagram
    users ||--o{ tickets : "user_id (pelapor internal)"
    users |o--o{ tickets : "assigned_to (teknisi)"
    users |o--o{ tickets : "triaged_by (supervisor)"
    categories ||--o{ tickets : "category_id (wajib)"
    rooms |o--o{ tickets : "room_id (opsional)"
    assets |o--o{ tickets : "asset_id (opsional)"
    sla_policies ||..o{ tickets : "priority (tanpa FK, dicocokkan aplikasi)"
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

**Legenda cardinality:** `||` = tepat satu, `|o` = nol atau satu (FK nullable), `o{` = nol atau banyak, `|{` = satu atau banyak.

---

## 2. Definisi Tabel

### 2.1 `users`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `name` | `VARCHAR(100)` | Nama lengkap. |
| `email` | `VARCHAR(255)` | Unique; dipakai login dan pencocokan `otp_tokens`. |
| `password` | `VARCHAR(255)` | Hash bcrypt; wajib untuk akun internal. |
| `role` | `ENUM('super_admin','supervisor','technician','requester')` | 4 role internal; default `requester`. |
| `division` | `VARCHAR(50)` NULL | Divisi/unit kerja; nilai yang diharapkan `IT Support` / `Sarpras` [ASUMSI — kontrak menyebut "division/tech division", diasumsikan satu kolom; lihat §7]. |
| `avatar_url` | `VARCHAR(255)` NULL | URL foto profil. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps bawaan Laravel. |
| `deleted_at` | `DATETIME` NULL | Soft delete agar riwayat tiket/audit tetap utuh [ASUMSI — audit trail tidak boleh putus]. |

**Indexes:** `UNIQUE(email)`.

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
| `condition` | `ENUM('baik','rusak_ringan','rusak_berat','pensiun')` | Kondisi fisik [ASUMSI — nilai enum diturunkan dari kebutuhan pelaporan kerusakan]. |
| `status` | `ENUM('tersedia','dipakai','dalam_perbaikan')` | Status operasional [ASUMSI — dipisah dari `condition` agar kondisi fisik dan ketersediaan tidak saling membatasi]. |
| `acquired_at` | `DATE` NULL | Tanggal perolehan. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(asset_code)`; `INDEX(category_id)`; `INDEX(room_id)`.

**Catatan:** Aset dapat menjadi subjek tiket (`tickets.asset_id`) dan perubahan kondisinya dicatat di `asset_logs`.

### 2.5 `asset_logs`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `asset_id` | `BIGINT UNSIGNED` FK → `assets.id` | Wajib; aset yang dicatat. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` NULL | Tiket pemicu catatan; NULL bila catatan berasal dari inventarisasi mandiri. |
| `actor_id` | `BIGINT UNSIGNED` FK → `users.id` | Wajib; pelaku tindakan. |
| `action` | `VARCHAR(50)` | Aksi (mis. `dilaporkan_rusak`, `diperbaiki`, `dialihruangankan`). |
| `notes` | `TEXT` NULL | Keterangan tambahan. |
| `condition_before` | `ENUM('baik','rusak_ringan','rusak_berat','pensiun')` NULL | Kondisi sebelum [ASUMSI — nullable karena tidak selalu ada pengamatan kondisi awal]. |
| `condition_after` | `ENUM('baik','rusak_ringan','rusak_berat','pensiun')` NULL | Kondisi sesudah [ASUMSI — sama]. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(asset_id)`; `INDEX(ticket_id)`; `INDEX(actor_id)`.

**Catatan:** Tabel ini bersifat append-only secara logis; baris lama tidak boleh diubah setelah ditulis.

### 2.6 `sla_policies`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `priority` | `ENUM('low','medium','high','critical')` | Unique; satu kebijakan aktif per prioritas. |
| `response_minutes` | `INT UNSIGNED` | Target respons pertama (menit). |
| `resolution_minutes` | `INT UNSIGNED` | Target penyelesaian (menit). |
| `is_active` | `BOOLEAN` | Default `true`. |
| `effective_from` | `DATETIME` NULL | Mulai berlaku; NULL berarti berlaku sejak awal. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(priority)`.

**Catatan — nilai SLA [ASUMSI]:** satuan disimpan sebagai menit, dengan konversi `1 hari kerja = 8 jam = 480 menit kerja` agar konsisten dengan target tertulis:

| Prioritas | Response (target) | `response_minutes` | Resolution (target) | `resolution_minutes` |
| :--- | :--- | ---: | :--- | ---: |
| `low` | 8 jam kerja | 480 | 3 hari kerja | 1440 |
| `medium` | 4 jam kerja | 240 | 2 hari kerja | 960 |
| `high` | 2 jam kerja | 120 | 1 hari kerja | 480 |
| `critical` | 30 menit | 30 | 4 jam | 240 |

SLA **dijeda** saat tiket berada pada status `pending` dan `pending_verification` (penanda jeda tersimpan di `tickets.sla_paused_at`) [ASUMSI — diambil dari kontrak SLA].

### 2.7 `tickets`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `ticket_number` | `VARCHAR(20)` | Unique; format `TK-YYYYMM-NNN` (nomor sekuensial per bulan) [ASUMSI — format diturunkan dari kontrak]. |
| `source` | `ENUM('internal','guest')` | Asal pembuatan: akun internal atau form tamu [ASUMSI — enum ditetapkan agar kebijakan verifikasi/CSAT dapat dibedakan]. |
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
| `triaged_by` | `BIGINT UNSIGNED` FK → `users.id` NULL | Supervisor yang melakukan triase/verifikasi. |
| `title` | `VARCHAR(200)` | Judul singkat. |
| `description` | `TEXT` | Uraian masalah. |
| `priority` | `ENUM('low','medium','high','critical')` | Default `medium`. |
| `status` | `ENUM('pending_verification','open','assigned','scheduled','in_progress','pending','escalated','resolved','closed','reopened','rejected_spam')` | 11 status; default `pending_verification` (tiket baru, internal maupun tamu, mengikuti matriks di `docs/PRD.md`); transisi divalidasi aplikasi (§3). |
| `escalation_level` | `TINYINT UNSIGNED` | Default `0`; `0` = tidak dieskalasi, `1` = ke supervisor, `2` = ke super_admin [ASUMSI — model eskalasi dua level]. |
| `sla_response_due_at` | `DATETIME` NULL | Tenggat respons terhitung dari pembuatan/verifikasi. |
| `sla_resolution_due_at` | `DATETIME` NULL | Tenggat penyelesaian. |
| `sla_paused_at` | `DATETIME` NULL | Waktu mulai jeda SLA; NULL berarti SLA berjalan [ASUMSI — penanda pause dipilih agar sisa SLA dapat dihitung ulang tanpa kolom durasi terpisah]. |
| `opened_at` | `DATETIME` NULL | Waktu tiket resmi dibuka. |
| `first_response_at` | `DATETIME` NULL | Waktu respons pertama (dipakai hitung SLA response). |
| `resolved_at` | `DATETIME` NULL | Waktu status `resolved`. |
| `closed_at` | `DATETIME` NULL | Waktu status `closed` (manual atau auto-close). |
| `csat_rating` | `TINYINT UNSIGNED` NULL | 1–5; diisi requester saat status `resolved` [ASUMSI — CSAT disimpan kolom, bukan tabel terpisah]. |
| `csat_comment` | `VARCHAR(500)` NULL | Komentar CSAT. |
| `csat_rated_at` | `DATETIME` NULL | Waktu pengisian CSAT. |
| `rejected_reason` | `VARCHAR(255)` NULL | Alasan penolakan (`rejected_spam`) atau verifikasi gagal. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `UNIQUE(ticket_number)`; `INDEX(status, priority, created_at)`; `INDEX(category_id)`; `INDEX(room_id)`; `INDEX(asset_id)`; `INDEX(assigned_to)`; `INDEX(triaged_by)`; `INDEX(user_id)`.

**Catatan:**

* Kolom `guest_*` dan `tracking_*` hanya terisi untuk `source = 'guest'`; kolom `user_id` hanya terisi untuk `source = 'internal'` (satu pelapor, tidak pernah keduanya).
* `ticket_number` dihitung per bulan (`TK-YYYYMM-NNN`); keunikan nomor dipertahankan oleh unique index, penomoran konkurensi ditangani aplikasi (insert dengan retry) [ASUMSI].
* Matriks transisi status **tidak** direpresentasikan sebagai tabel — lihat §3.

### 2.8 `ticket_schedules`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `ticket_id` | `BIGINT UNSIGNED` FK → `tickets.id` | Wajib. |
| `technician_id` | `BIGINT UNSIGNED` FK → `users.id` | Wajib; teknisi yang dijadwalkan. |
| `start_at` | `DATETIME` | Mulai eksekusi. |
| `end_at` | `DATETIME` | Selesai eksekusi. |
| `note` | `TEXT` NULL | Catatan penjadwalan. |
| `status` | `ENUM('terjadwal','batal','selesai')` | Status jadwal [ASUMSI — enum tiga nilai sesuai alur penjadwalan teknisi]. |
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

**Catatan — pesan tamu [ASUMSI]:** kontrak menawarkan dua alternatif (menambah kolom identitas tamu **atau** menjelaskan alternatif). Keputusan yang didokumentasikan: pesan tamu disimpan dengan `sender_id = NULL` plus `guest_name`/`guest_contact` yang disalin dari tiket induk, sehingga (a) tidak perlu membuat akun `users` untuk tamu, (b) identitas pesan tetap dapat ditampilkan, dan (c) aturan baca tetap satu pintu: baris dengan `is_internal = true` tidak pernah ikut diquery untuk tamu. Alternatif lain (akun `users` sementara bertipe tamu) ditolak karena bertentangan dengan prinsip "tamu tanpa akun". Lihat §7 untuk pertanyaan terbuka yang menyertainya.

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
| `size_bytes` | `BIGINT UNSIGNED` | Ukuran file dalam byte. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(ticket_id)`; `INDEX(message_id)`; `INDEX(uploader_id)`.

**Catatan — pembatasan ukuran/tipe file [ASUMSI, dari kontrak lampiran]:** gambar `jpg/jpeg/png/webp` ≤ 5 MB; `pdf/docx/xlsx` ≤ 10 MB; ≤ 5 file per pesan chat; ≤ 3 file per submit tamu; total ≤ 50 MB per tiket. Pembatasan divalidasi aplikasi — skema ini hanya menyimpan `size_bytes`/`mime_type` untuk mendukung validasi dan audit.

### 2.12 `notifications`

Tabel bawaan Laravel (`database` + `broadcast`), channel broadcast `App.Models.User.{id}`.

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `CHAR(36)` PK | UUID (bukan auto-increment), mengikuti migrasi bawaan Laravel. |
| `type` | `VARCHAR(255)` | Kelas notifikasi (mis. `App\Notifications\TicketAssigned`). |
| `notifiable_type` | `VARCHAR(255)` | Tipe notifiable (`App\Models\User`). |
| `notifiable_id` | `BIGINT UNSIGNED` | ID notifiable. |
| `data` | `TEXT` (JSON) | Payload notifikasi. |
| `read_at` | `DATETIME` NULL | Waktu dibaca. |
| `created_at`, `updated_at` | `DATETIME` NULL | Timestamps. |

**Indexes:** `INDEX(notifiable_type, notifiable_id)` (bawaan Laravel).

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

**Catatan — parameter OTP [ASUMSI, dari kontrak]:** kode 6 digit, berlaku 5 menit, maksimum 5 percobaan, resend cooldown 60 detik, kode disimpan hashed. Tidak ada FK ke `users` karena OTP juga dipakai untuk verifikasi identitas tamu yang belum memiliki akun. Baris kedaluwarsa dibersihkan oleh scheduled task.

### 2.14 `audit_logs`

| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` PK | Auto-increment. |
| `actor_id` | `BIGINT UNSIGNED` FK → `users.id` NULL | Pelaku; NULL bila aksi dijalankan sistem (cron, auto-close). |
| `action` | `VARCHAR(100)` | Aksi dinamis bertitik (mis. `ticket.assigned`, `ticket.status_changed`, `asset.condition_updated`). |
| `auditable_type` | `VARCHAR(255)` | Tipe objek (mis. `App\Models\Ticket`). |
| `auditable_id` | `BIGINT UNSIGNED` | ID objek. |
| `changes` | `JSON` NULL | Diff before/after per kolom (bukan seluruh baris). |
| `ip_address` | `VARCHAR(45)` NULL | IP pelaku. |
| `user_agent` | `VARCHAR(255)` NULL | User agent pelaku. |
| `created_at` | `DATETIME` | Waktu kejadian. **Tidak ada `updated_at`** [ASUMSI — tabel append-only]. |

**Indexes:** `INDEX(auditable_type, auditable_id)`; `INDEX(created_at)`; `INDEX(actor_id)`.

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

---

## 3. Relasi & Integritas

**Prinsip utama**

* Transisi status tiket **tidak disimpan sebagai tabel** di basis data. Skema hanya menyimpan status terkini pada `tickets.status`; validasi transisi legal dilakukan di aplikasi dan dirujuk ke **matriks transisi di `docs/PRD.md`**. Sifat diverifikasi (dilarang diam-diam di `super_admin`) juga urusan aplikasi, bukan constraint DB.
* Demikian pula, aturan SLA (penjadwalan tenggat, jeda `pending`/`pending_verification`, eskalasi Level 1 → supervisor dan Level 2 → super_admin, auto-close `resolved` → `closed` setelah 72 jam) dihitung aplikasi; basis data hanya menyimpan tenggat dan penanda (`sla_*_due_at`, `sla_paused_at`, `escalation_level`) [ASUMSI].
* Relasi polimorfik (`notifications.notifiable`, `audit_logs.auditable`) tidak memiliki FK fisik; keutuhannya dijaga aplikasi.

**Aturan `onDelete` yang dipilih**

| Relasi (FK) | `onDelete` | Alasan |
| :--- | :--- | :--- |
| `tickets.user_id` → `users` | `restrict` | Tiket tidak boleh kehilangan pelapor; user hanya soft delete. |
| `tickets.category_id` → `categories` | `restrict` | Kategori wajib selama tiket ada. |
| `asset_logs.actor_id`, `asset_logs.asset_id` → `users`/`assets` | `restrict` | Riwayat kerusakan wajib utuh. |
| `asset_logs.ticket_id` → `tickets` | `set null` | Riwayat aset tetap tersimpan meski tiket dihapus. |
| `tickets.room_id`, `tickets.asset_id`, `tickets.assigned_to`, `tickets.triaged_by` | `set null` | Kolom nullable; referensi hilang tidak menghapus tiket. |
| `messages.ticket_id` → `tickets` | `cascade` | Anak langsung: pesan ikut terhapus bersama tiket. |
| `attachments.ticket_id`, `attachments.message_id` → `tickets`/`messages` | `cascade` | Berkas terikat baris induknya. |
| `attachments.uploader_id`, `messages.sender_id` → `users` | `set null` | Identitas pengunggah/pengirim sekunder; pesan tidak boleh hilang. |
| `ticket_schedules.ticket_id` → `tickets` | `cascade` | Anak langsung jadwal. |
| `ticket_schedules.technician_id` → `users` | `restrict` | Jadwal tanpa teknisi tidak bermakna. |
| `rooms.code`, `categories.slug`, `assets.asset_code`, `users.email`, `tickets.ticket_number`, `sla_policies.priority` | unique constraint | Menjaga keunikan master data & nomor tiket. |
| `push_subscriptions.user_id` → `users` | `cascade` | Subscription ikut terhapus saat akun dihapus (hard delete). |
| `categories.parent_id` → `categories` | `set null` | Menghapus kategori induk menurunkannya ke root, bukan menghapus turunan. |

**Unique constraint penting:** `users.email`, `rooms.code`, `categories.slug`, `assets.asset_code`, `sla_policies.priority`, `tickets.ticket_number`, `kbm_slots(room_id, day_of_week, start_time)`, `push_subscriptions.endpoint`.

**Integritas khusus:**

* `check (csat_rating BETWEEN 1 AND 5)` dapat diterapkan sebagai check constraint MySQL [ASUMSI — opsional, aplikasi tetap memvalidasi].
* Satu pelapor tiket: `user_id` **atau** `guest_*` yang terisi, tidak keduanya — aturan bisnis aplikasi (enum `source` menjadi penentu).
* Keunikan nomor bulanan `TK-YYYYMM-NNN` ditangani unique index; retry dilakukan aplikasi bila terjadi balapan penomoran [ASUMSI].
* Overlap `ticket_schedules` dan rentang `kbm_slots` divalidasi aplikasi (lihat catatan §2.8 dan §2.9).

---

## 4. Strategi Index & Optimasi Query

### 4.1 Composite index untuk query dashboard & daftar tiket

Pola query utama pada dashboard dan halaman tiket adalah **filter → filter → urut**:

* Saring `status` dan `priority`, lalu urutkan `created_at` DESC.
* Filter lain: `category_id`, `room_id`, `assigned_to` (tugas saya), `user_id` (tiket saya).

Karena MySQL membaca composite index dari kiri ke kanan (*leftmost prefix*), index `tickets(status, priority, created_at)` disusun: kolom yang dibandingkan dulu (`status`, `priority`) baru kolom pengurut (`created_at`). Konseptual:

```sql
-- Didukung penuh oleh INDEX(status, priority, created_at)
SELECT * FROM tickets
WHERE status = 'open' AND priority IN ('high', 'critical')
ORDER BY created_at DESC
LIMIT 25;

-- Prefix index saja: cukup INDEX(status, ...) bagian kiri
SELECT * FROM tickets WHERE status = 'in_progress';
```

Catatan penting:

* `IN (...)` pada `priority` tetap dapat memakai index, hanya bagian `status` saja yang memastikan urutan; pengurutan penuh baru terjamin saat `status` tetap dan `priority` juga bagian index.
* `tickets(asset_id)`, `tickets(triaged_by)`, `messages.sender_id`, `ticket_schedules.ticket_id` dsb. tetap dibuat karena InnoDB mewajibkan index pada setiap kolom FK.
* `audit_logs(created_at)` dan `audit_logs(auditable_type, auditable_id)` menopang laporan audit (filter per objek dan per rentang waktu) — lihat §5.
* `UNIQUE(kbm_slots(room_id, day_of_week, start_time))` dipakai sekaligus sebagai index baca saat validasi bentrok jadwal per ruang (prefix `room_id`).

### 4.2 Eager loading — mencegah N+1

Daftar tiket selalu menampilkan relasi `category`, `room`, `assignee`, dan `reporter`. Pola yang benar (konseptual, Eloquent):

```php
// ❌ N+1: 1 query tiket + N query category + N query user
Ticket::where('status', 'open')->get();

// ✅ eager load: tetap 1 + k (k = jumlah relasi)
Ticket::with(['category', 'room', 'assignee', 'reporter'])
    ->where('status', 'open')
    ->paginate(25);
```

* Eager loading wajib untuk setiap daftar yang me-render relasi (tiket, pesan + pengirim, aset + ruang).
* Indirect N+1 pada relasi turunan (mis. `tickets.assignee.avatar_url`) cukup satu level `with` tambahan — `with(['assignee'])` sudah menyelesaikan karena relasi tersebut di-resolve satu batch.

### 4.3 Pagination

* Semua daftar menggunakan pagination (default 25, maksimum 100) — tidak pernah `SELECT` seluruh tabel.
* Pada GraphQL gunakan **connection pagination** (`@paginate(type: "connection")`) agar frontend mendapat `pageInfo` untuk infinite scroll dan cursor stabil.
* Query dashboard (hitungan per status/prioritas) menggunakan agregasi `COUNT ... GROUP BY` — menghitung di MySQL, bukan memuat baris ke memori lalu menghitung di PHP.

### 4.4 Lighthouse: `@with` dan batch loader

* **`@with(field: ["category", "assignee", "room"])`** pada field `tickets` / `ticket` → Eloquent menyiapkan relasi sebelum resolve, sehingga resolusi field tidak memicu query per-baris.
* Untuk resolusi custom di luar relasi Eloquent (mis. `auditLogs(auditable: ...)`), gunakan **batch loader** (DataLoader) Lighthouse supaya N permintaan dalam satu request digabung menjadi satu query `WHERE id IN (...)`.
* Hindari `@resolver` yang menjalankan query di dalam loop; gabungkan dengan `whereIn` atau serahkan ke relasi Eloquent.
* `N+1` juga dapat dipantau di local dengan logging query per request pada tahap pengujian.

---

## 5. Pengelolaan Audit Log

* **Tabel terpisah dari tabel transaksi.** `audit_logs` tidak pernah "ditanam" sebagai kolom JSON pada `tickets`/`assets`, agar log tidak membesar bersama baris utama dan agar query transaksi tidak mem-parse JSON.
* **Penulisan setelah commit (afterCommit) melalui event/queue** [ASUMSI — alasan: menulis log sinkron menambah latensi pada setiap request mutation, dan log ikut hilang bila transaksi gagal]:
  1. Aksi bisnis dieksekusi dalam transaksi DB.
  2. Setelah commit, event `ModelPerformedAction` dipancarkan; listener mendaftarkan job ke queue `database`.
  3. Job menulis baris `audit_logs` — bila job gagal, transaksi inti tetap utuh (log adalah efek samping, bukan syarat keberhasilan).
  4. Bila transaksi dibatalkan, event tidak pernah dipancarkan sehingga tidak ada log untuk aksi yang tidak terjadi.
* **Kolom `changes` hanya menyimpan diff**, bukan seluruh baris: `{"priority": {"before": "low", "after": "high"}}`. Alasan: hemat ruang, aman (tidak menyalin data sensitif seperti hash), dan cukup untuk rekonstruksi riwayat.
* **Aksi sistem** (auto-close 72 jam, penghapusan otomatis) mencatat `actor_id = NULL` dan tetap memakai `action` yang sama (`ticket.auto_closed`), sehingga laporan "siapa melakukan apa" tetap utuh.
* **Retensi [ASUMSI]:** baris berumur **lebih dari 1 tahun** diarsipkan secara berkala ke tabel `audit_logs_archive` (atau berkas backup) lalu dihapus dari tabel aktif — alasan: menjaga ukuran tabel aktif dan kecepatan laporan tahunan. Kebijakan ini belum dikonfirmasi pemilik produk (lihat §7).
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
    Q->>A: tulis baris (action, changes diff, ip, ua)
```

---

## 6. Migrasi dari Skema Sistem Lama

Skema lama (dokumentasi: `docs/archive/DATABASE-v1.md`) berisi 6 tabel inti: `users`, `tickets`, `ticket_milestones`, `conversations`, `messages`, plus tabel bawaan. Skema target berisi 15 tabel. Rincian perubahan:

| Aspek | Skema lama | Skema target | Tindakan |
| :--- | :--- | :--- | :--- |
| Role `users.role` | 3: `user`, `admin`, `agent` | 4: `super_admin`, `supervisor`, `technician`, `requester` | Remap data + alter enum. |
| Status tiket | 5: `open`, `in_progress`, `pending_review`, `resolved`, `closed` | 11 status (§2.7) | Mapping pemetaan di bawah. |
| Prioritas | 3: `low`, `medium`, `high` | 4: + `critical` | Tambah nilai enum; data lama tidak berubah. |
| Ruang chat | `conversations` (2 tipe `user_admin` / `agent_admin`) | **Tabel `conversations` dihapus** — satu ruang per tiket + `messages.is_internal` | Merge & migrasi pesan (di bawah). |
| Milestone | `ticket_milestones` | **Dihapus dari desain target** | Tabel baru tidak dibuat; status data lama → **Pertanyaan Terbuka** (§7). |
| Kolom tiket | `admin_id`, `agent_id` | `assigned_to`, `triaged_by`, + kolom SLA/tamu/CSAT | Backfill & rename. |

### 6.1 Pemetaan status 5 → 11

| Status lama | Status baru | Catatan |
| :--- | :--- | :--- |
| `open` | `open` | Langsung. |
| `in_progress` | `in_progress` | Langsung. |
| `pending_review` | `pending` | Diasumsikan "menunggu review/tindak lanjut" [ASUMSI — perlu konfirmasi: bisa juga `pending_verification`]. |
| `resolved` | `resolved` | Langsung. |
| `closed` | `closed` | Langsung. |
| — | `assigned`, `scheduled`, `escalated`, `reopened`, `pending_verification`, `rejected_spam` | Status baru; tidak ada data historis. |

### 6.2 Penghapusan `conversations`

Dulu: dua ruang per tiket (`user_admin` untuk pengguna↔admin, `agent_admin` antar-petugas). Sekarang: **satu ruang per tiket**, dengan penanda `messages.is_internal`.

* Pesan dari `conversation` bertipe `user_admin` → `is_internal = false` (terlihat sampai ke tamu).
* Pesan dari `conversation` bertipe `agent_admin` → `is_internal = true` (Internal Note).
* `conversation_id` lama dipakai sebagai kunci batching saat menyalin ke `messages` baru, lalu kolom `conversation_id` dan tabel `conversations` dihapus.

### 6.3 Tabel baru (11)

`rooms`, `categories`, `assets`, `asset_logs`, `sla_policies`, `ticket_schedules`, `kbm_slots`, `attachments`, `otp_tokens`, `audit_logs`, `push_subscriptions`.

### 6.4 Strategi migrasi data — seeding ulang vs backfill [ASUMSI]

| Kelompok data | Strategi | Alasan |
| :--- | :--- | :--- |
| Master data baru (`rooms`, `categories`, `sla_policies`, `kbm_slots`) | **Seeding ulang** (seeder deterministik) | Data rujukan buatan sendiri, volume kecil, tidak ada riwayat yang harus dipertahankan. |
| Data transaksi (`users`, `tickets`, `messages`, + `attachments` bila ada) | **Backfill** (satu kali, idempoten) | Riwayat tiket dan percakapan harus utuh untuk laporan. |
| `ticket_milestones` | **Ditahan** — tidak dimigrasikan sampai §7 terjawab | Modul milestone tidak ada di spesifikasi baru; memindahkan data ke tabel yang tidak ada berarti kehilangan riwayat. |
| `notifications` | Tidak ada data lama (tabel lama belum pernah dibuat) | Tabel dibuat baru. |

**Pola ekspansi–kontraksi (expand–contract)** dipakai agar migrasi dapat dijalankan tanpa downtime:

```mermaid
flowchart LR
    A[Expand: buat tabel baru<br/>dan kolom baru nullable] --> B[Backfill: salin data lama<br/>dengan pemetaan §6.1-§6.2]
    B --> C[Verify: cocokkan jumlah baris<br/>dan sampling data]
    C --> D[Contract: hapus kolom/tabel lama<br/>dan tambahkan constraint final]
    D --> E[Seed: master data baru<br/>rooms, categories, sla_policies, kbm_slots]
```

* Urutan pembuatan tabel mengikuti dependensi FK: `users` → `rooms`/`categories` → `assets` → `tickets` → (`asset_logs`, `ticket_schedules`, `messages`, `attachments`) → (`notifications`, `otp_tokens`, `audit_logs`, `push_subscriptions`).
* Migration lama (`conversations`, `ticket_milestones`) tetap ada di riwayat migrasi tetapi tidak dijalankan ulang pada instalasi baru (`migrate:fresh` menghasilkan skema target murni).
* Pada lingkungan uji, seed data baru dibuat ulang sepenuhnya (`migrate:fresh --seed`) karena volume riwayat tidak diperlukan.

---

## 7. Catatan & Pertanyaan Terbuka

| # | Pertanyaan | Dampak | Status |
| :--- | :--- | :--- | :--- |
| Q1 | **Struktur pesan tamu pada `messages`.** Apakah `sender_id = NULL` + `guest_name`/`guest_contact` (keputusan yang terdokumentasi di §2.10), atau tamu diberi baris `users` tersendiri? | Menentukan kebijakan auth tamu dan aturan baca pesan. | [ASUMSI] — perlu konfirmasi. |
| Q2 | **Modul milestone dihapus?** `ticket_milestones` tidak muncul di spesifikasi baru. Konfirmasi: modulnya dihapus, atau digantikan fungsi lain (mis. `ticket_schedules`)? | Menentukan apakah data milestone dimigrasikan atau diarsipkan. | Terbuka — **harus dikonfirmasi**. |
| Q3 | **Retensi `audit_logs`.** Asumsi di §5: arsip baris > 1 tahun. Berapa lama retensi minimum yang disyaratkan? | Menentukan jadwal job arsip dan ukuran penyimpanan. | [ASUMSI] — perlu konfirmasi. |
| Q4 | **Driver queue.** Kontrak menyebut `database` [ASUMSI]. Apakah tetap `database` ketika beban real-time (broadcast, audit, notifikasi) meningkat? | Menentukan kebutuhan Redis di lingkungan produksi. | [ASUMSI] — perlu konfirmasi. |
| Q5 | **Kolom divisi `users`.** Kontrak menulis "division/tech division" — satu kolom (`division`, dipilih di §2.1) atau dua kolom (`division` + `tech_division` khusus teknisi)? | Menentukan filter assignment teknisi per bidang (IT Support/Sarpras). | [ASUMSI] — perlu konfirmasi. |
| Q6 | **Alur verifikasi tiket internal.** Sesuai matriks `docs/PRD.md` §4.3.2, **semua** tiket (internal maupun tamu) masuk `pending_verification` lebih dulu. Konfirmasi: apakah tiket internal perlu tahap verifikasi yang sama, atau boleh langsung `open` (verifikasi hanya untuk tamu)? | Menentukan default value kolom `status` dan beban antrean verifikasi supervisor. | Ikut PRD (semua lewat verifikasi) sampai dikonfirmasi lain. |
| Q7 | **Penomoran `ticket_number`** `TK-YYYYMM-NNN` — apakah restart tiap bulan dan siapa yang berhak memperoleh nomor untuk tiket tamu yang diverifikasi? | Dampak pada balapan penomoran dan urutan verifikasi. | [ASUMSI] — perlu konfirmasi. |
| Q8 | **Disk lampiran** (`local` private + signed URL, §2.11) vs `public` dengan URL langsung. | Keamanan dokumen sekolah vs kemudahan unduh PDF. | [ASUMSI] — perlu konfirmasi. |
| Q9 | **Pembersihan otomatis** `otp_tokens` dan `tracking_*` kadaluarsa — apakah sudah masuk scope scheduler? | Menentukan pekerjaan pada increment scheduler. | [ASUMSI] — perlu konfirmasi. |
| Q10 | **Referensi lintas dokumen:** `docs/PRD.md` (aturan bisnis) dan `docs/ARCHITECTURE.md` (arsitektur) keduanya sudah ada di `docs/` versi v2; versi lama tersimpan di `docs/archive/`. | Rujukan dalam dokumen ini valid. | ✅ Terjawab (2026-12-04). |

**Hal yang sudah diputuskan dan tidak boleh dibuka kembali** (dari kontrak kanonikal): engine MySQL, 4 role internal, 11 status tiket, 4 prioritas, parameter SLA & pause-nya, parameter OTP, rate limit form tamu, batas lampiran, satu ruang chat per tiket dengan `is_internal`, channel broadcast `ticket.{id}` dan `App.Models.User.{id}`, eskalasi dua level, auto-close 72 jam, serta CSAT sebagai kolom `tickets`.
