# Lookup Reference — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan dokumen:** satu-satunya rujukan seluruh **tabel lookup** (nilai pilihan domain) beserta nilai awal **seeder**. Pilihan domain tidak menggunakan SQL atau GraphQL enum. Dokumen ini juga mendefinisikan konvensi `code` lintas DB, GraphQL, dan frontend.
>
> **Rujukan kanonikal:** aturan bisnis (lifecycle, matriks transisi, SLA, matriks hak akses) tetap di `docs/PRD.md` — bila isi `status_transitions` di sini berbeda dengan matriks PRD §4.3.2, **PRD menang**. Skema kolom detail di `docs/DATABASE.md`, kontrak GraphQL di `docs/API_SPEC.md`.
>
> Setiap keputusan yang belum dikonfirmasi pengguna ditandai **[ASUMSI]**. **Seluruh asumsi produk A1–A30 sudah dikonfirmasi pengguna 2026-12-06**; tag `[ASUMSI]` yang tersisa menandai detail teknis yang boleh dikalibrasi.

---

## 1. Konvensi (berlaku untuk semua lookup)

1. **Nama tabel:** jamak, `snake_case` (`ticket_statuses`, `priorities`).
2. **Kolom standar:** `id`, `code` (UNIQUE, **UPPER_SNAKE_CASE**, stabil — tidak boleh diubah setelah dipakai), `name`, `description` (nullable), `sort_order`, `is_active`, `timestamps`. Kolom khusus ditambahkan bila ada atribut per nilai (`badge_tone`, `pause_sla`, `is_terminal`, `max_bytes`, …).
3. **Logika aplikasi memakai `code`, bukan `id`.** Query GraphQL menyaring dengan argumen `String` berisi `code`; guard/pengecekan status di frontend membandingkan `status.code`.
4. **FK ke lookup menunjuk ke kolom `.code`** (MySQL mengizinkan FK ke kolom UNIQUE) — relasi pilihan domain (`tickets.status_code` → `ticket_statuses.code`, dst.). Logika aplikasi menggunakan `code`, bukan `id`.
5. **Semua pilihan domain memakai FK**, termasuk pada catatan historis: `audit_logs.action_code`, `asset_logs.action_code`, `tickets.rejected_reason_code`, `notifications.type_code`, dan `attachments.file_type_code` menunjuk ke tabel lookup. `audit_logs.action_name` tetap menyimpan label saat kejadian agar riwayat audit terbaca jika label berubah.
6. **Nonaktif, jangan hapus:** nilai yang sudah dipakai tiket tidak dihapus; `is_active = false` cukup untuk menyembunyikan dari pilihan baru.
7. **Seeder idempotent:** `php artisan migrate --seed` boleh dijalankan ulang tanpa duplikat (natural key = `code`).
8. **Cakupan versi awal:** lookup **hanya diisi seeder, read-only di UI**. Halaman kelola lookup = pengembangan lanjutan, **kecuali** master data yang memang cakupan Super Admin (kategori, ruangan, aset, kebijakan SLA — sudah di Inkremen 1). Lihat §7.

---

## 2. Daftar Tabel Lookup (15 tabel baru)

| # | Tabel | Kolom khusus | Nilai awal | Seeder di |
| :--: | :--- | :--- | :--- | :--- |
| 1 | `roles` | — | 3 | Inkremen 1 |
| 2 | `ticket_statuses` | `badge_tone`, `badge_style`, `is_terminal`, `pause_sla` | 11 | Inkremen 1 |
| 3 | `status_transitions` | `requires_reason`, `requires_assignee` | 27 baris | Inkremen 1 |
| 4 | `priorities` | `badge_tone` | 4 | Inkremen 1 |
| 5 | `asset_conditions` | `severity` | 4 **[ASUMSI]** | Inkremen 1 |
| 6 | `asset_statuses` | — | 3 **[ASUMSI]** | Inkremen 1 |
| 7 | `divisions` | — | 2 **[ASUMSI]** | Inkremen 1 |
| 8 | `notification_types` | `description` (pemicu → penerima) | 9 | Inkremen 1 |
| 9 | `audit_actions` | — | 14 **[ASUMSI]** | Inkremen 1 |
| 10 | `asset_log_actions` | — | 3 **[ASUMSI]** | Inkremen 1 |
| 11 | `rejection_reasons` | — | 3 **[ASUMSI]** | Inkremen 1 |
| 12 | `file_types` | `extensions`, `mime_type`, `max_bytes` | 6 **[ASUMSI]** | Inkremen 1 |
| 13 | `ticket_sources` | — | 2 | Inkremen 1 |
| 14 | `ticket_schedule_statuses` | — | 3 | Inkremen 1 |
| 15 | `escalation_levels` | — | 2 | Inkremen 1 |

Total tabel target sistem: **15 (non-lookup) + 15 (lookup) = 30 tabel**. Keputusan memasukkan seluruh lookup ke versi awal tercatat di `docs/STATUS.md` §4.1.

---

## 3. Isi Seeder per Tabel

### 3.1 `roles`

| code | name | description |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Super Admin | Master data, kebijakan, moderasi, triase/penugasan, audit |
| `TECHNICIAN` | Technician | Eksekusi penanganan |
| `REQUESTER` | Internal Requester | Pelapor & pemantau |

Catatan: **otorisasi teknis tetap di Policy kode** (Laravel Policy + directive `@can`/`@guard`) — tabel `roles` hanya lookup data/tampilan/filter. Matriks hak akses ada di PRD §6. Ketiga nilai bersifat kanonikal untuk versi ini, tetapi tetap dimodelkan sebagai tabel karena membawa label/urutan navigasi dan menjadi acuan otoritas transisi **[ASUMSI — dikonfirmasi pengguna 2026-12-04: role dipisah jadi tabel; role `SUPERVISOR` dihapus dari cakupan versi ini 2026-12-05]**. Registrasi publik hanya menghasilkan `REQUESTER`; akun `TECHNICIAN` dan `SUPER_ADMIN` dibuat oleh Super Admin. Menambah role baru kelak cukup lewat seeder (tanpa migrasi skema).

### 3.2 `ticket_statuses`

| code | name | badge_tone | badge_style | is_terminal | pause_sla | sort_order |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `PENDING_VERIFICATION` | Pending Verification | blue | tint | false | **true** | 10 |
| `OPEN` | Open | blue | outline | false | false | 20 |
| `ASSIGNED` | Assigned | blue | tint | false | false | 30 |
| `SCHEDULED` | Scheduled | blue | tint | false | false | 40 |
| `IN_PROGRESS` | In Progress | blue | solid | false | false | 50 |
| `PENDING` | Pending | neutral | tint | false | **true** | 60 |
| `ESCALATED` | Escalated | red **[ASUMSI]** | tint **[ASUMSI]** | false | false | 70 |
| `RESOLVED` | Resolved | green **[ASUMSI]** | tint **[ASUMSI]** | false | false | 80 |
| `REOPENED` | Reopened | blue | outline | false | false | 90 |
| `CLOSED` | Closed | green **[ASUMSI]** | outline **[ASUMSI]** | **true** | false | 100 |
| `REJECTED_SPAM` | Rejected-Spam | red **[ASUMSI]** | tint **[ASUMSI]** | **true** | false | 110 |

* `pause_sla` = **true** persis untuk dua status pause SLA (PRD §4.3.5 butir 3) — kolom inilah yang membaca aturan pause, bukan pengecekan `if` berserakan.
* `is_terminal` = status tanpa transisi keluar pada alur normal (`CLOSED`/`REJECTED_SPAM` punya satu transisi keluar khusus `SUPER_ADMIN` — lihat §3.3).
* **Warna final badge tetap milik `docs/UI_SPECIFICATION.md` §4.1** (aturan 7 token + merah/hijau sekunder); kolom `badge_tone`/`badge_style` hanya menunjuk gaya/tone, bukan hex baru.
* SLA **mulai berjalan** saat masuk `OPEN` (aturan kode, PRD §4.3.5 butir 1) — tidak dimodelkan sebagai kolom.

### 3.3 `status_transitions` (isi = salinan terstruktur matriks PRD §4.3.2)

Kolom: `from_status_code` (NULL = pembuatan tiket), `to_status_code`, `role_code`, `requires_reason`, `requires_assignee`, `sort_order`. Unique key `(from_status_code, to_status_code, role_code)`.

`role_code` memakai kode di §3.1 **ditambah dua kode khusus non-FK**: `GUEST` (tamu tanpa akun) dan `SYSTEM` (auto-close/escalasi otomatis).

| # | from | to | role_code | requires_reason | requires_assignee |
| :--: | :--- | :--- | :--- | :--: | :--: |
| 1 | *(NULL — baru)* | `PENDING_VERIFICATION` | `REQUESTER` | — | — |
| 2 | *(NULL — baru)* | `PENDING_VERIFICATION` | `GUEST` | — | — |
| 3 | `PENDING_VERIFICATION` | `OPEN` | `SUPER_ADMIN` | — | — |
| 4 | `PENDING_VERIFICATION` | `REJECTED_SPAM` | `SUPER_ADMIN` | ✅ | — |
| 5 | `REJECTED_SPAM` | `OPEN` | `SUPER_ADMIN` | — | — |
| 6 | `OPEN` | `ASSIGNED` | `SUPER_ADMIN` | — | ✅ |
| 7 | `ASSIGNED` | `SCHEDULED` | `SUPER_ADMIN` | — | — |
| 8 | `ASSIGNED` | `SCHEDULED` | `TECHNICIAN` | — | — |
| 9 | `ASSIGNED` | `IN_PROGRESS` | `TECHNICIAN` | — | — |
| 10 | `SCHEDULED` | `IN_PROGRESS` | `TECHNICIAN` | — | — |
| 11 | `IN_PROGRESS` | `PENDING` | `TECHNICIAN` | — | — |
| 12 | `PENDING` | `IN_PROGRESS` | `TECHNICIAN` | — | — |
| 13 | `IN_PROGRESS` | `RESOLVED` | `TECHNICIAN` | ✅ (catatan penyelesaian) | — |
| 14 | `IN_PROGRESS` | `ESCALATED` | `TECHNICIAN` | — | — |
| 15 | `PENDING` | `ESCALATED` | `SYSTEM` (otomatis, 200% SLA) | — | — |
| 16 | `ESCALATED` | `IN_PROGRESS` | `SUPER_ADMIN` | — | — |
| 17 | `ESCALATED` | `RESOLVED` | `TECHNICIAN` | — | — |
| 18 | `ESCALATED` | `RESOLVED` | `SUPER_ADMIN` | — | — |
| 19 | `RESOLVED` | `REOPENED` | `REQUESTER` | ✅ | — |
| 20 | `RESOLVED` | `REOPENED` | `SUPER_ADMIN` | ✅ | — |
| 21 | `RESOLVED` | `CLOSED` | `SUPER_ADMIN` | — | — |
| 22 | `RESOLVED` | `CLOSED` | `SYSTEM` (auto-close 72 jam **[ASUMSI]**) | — | — |
| 23 | `CLOSED` | `REOPENED` | `SUPER_ADMIN` | ✅ | — |
| 24 | `REOPENED` | `OPEN` | `SUPER_ADMIN` | — | — |
| 25 | `PENDING_VERIFICATION` | `CLOSED` | `REQUESTER` (batalkan) | ✅ | — |
| 26 | `OPEN` | `CLOSED` | `REQUESTER` (batalkan) | ✅ | — |
| 27 | `ASSIGNED` | `CLOSED` | `REQUESTER` (batalkan) | ✅ | — |

> **27 baris seeder** hasil pemecahan 22 aturan matriks PRD §4.3.2 per role (PRD #7, #16 dipecah dua; #17 dipecah dua; #22 dipecah tiga; #14 otomatis memakai `SYSTEM`; #19 auto-close memakai `SYSTEM`). Kolom `sort_order` mengikuti urutan tabel di atas.
>
> **Catatan keputusan 2026-12-05:** role `SUPERVISOR` dihapus dari versi ini, sehingga seluruh tugasnya (verifikasi, triase, assign/reassign, jadwal, monitoring SLA, tutup/buka ulang) berpindah ke `SUPER_ADMIN`. Karena role tersimpan di tabel lookup, menambahkan kembali `SUPERVISOR` kelak cukup lewat baris seeder baru tanpa migrasi skema.
>
> **Idempotensi:** baris dengan `from_status_code IS NULL` tidak tercakup unique index MySQL (NULL ≠ NULL) — seeder wajib memakai pencarian null-safe (`WHERE from_status_code <=> ?`).
>
> Backend **wajib** memvalidasi transisi dari tabel ini (bukan hardcode, bukan tombol UI): transisi tanpa baris yang cocok → error GraphQL. Aturan tambahan yang tidak muat di kolom (mis. "wajib memilih teknisi **& divisi**" pada #6, dan "catatan penyelesaian wajib" pada #13 meskipun `requires_reason` hanya boolean) tetap hidup di Policy/domain service dan didokumentasikan di PRD.

### 3.4 `priorities`

| code | name | badge_tone | sort_order |
| :--- | :--- | :--- | :---: |
| `LOW` | Low | neutral | 10 |
| `MEDIUM` | Medium | tint | 20 |
| `HIGH` | High | solid | 30 |
| `CRITICAL` | Critical | red **[ASUMSI]** | 40 |

Angka SLA **tidak disimpan di sini** — tetap di `sla_policies` (satu baris per prioritas, FK `priority_code` → `priorities.code`, UNIQ), sehingga kebijakan SLA bisa berubah tanpa menyentuh dictionary. Nilai SLA: lihat PRD §4.3.5 (A1–A4).

### 3.5 `asset_conditions`

| code | name | severity (urutan) | sort_order |
| :--- | :--- | :---: | :---: |
| `BAIK` | Baik | 0 | 10 |
| `RUSAK_RINGAN` | Rusak Ringan | 1 | 20 |
| `RUSAK_BERAT` | Rusak Berat | 2 | 30 |
| `PENSIUN` | Pensiun | 3 | 40 |

Dipakai `assets.condition`, `asset_logs.condition_before_code`, `asset_logs.condition_after_code`.

### 3.6 `asset_statuses`

| code | name | sort_order |
| :--- | :--- | :---: |
| `TERSEDIA` | Tersedia | 10 |
| `DIPAKAI` | Dipakai | 20 |
| `DALAM_PERBAIKAN` | Dalam Perbaikan | 30 |

### 3.7 `divisions`

| code | name | sort_order |
| :--- | :--- | :---: |
| `IT_SUPPORT` | IT Support | 10 |
| `SARPAS` | Sarpras | 20 |

Dipakai `users.division_code` (nullable). Keputusan "satu kolom divisi" menjawab DATABASE §7 Q5 (D21); **tidak ada** kolom khusus divisi teknisi pada versi ini.

### 3.8 `notification_types`

| code | name | description (pemicu → penerima) | sort_order |
| :--- | :--- | :--- | :---: |
| `TICKET_CREATED` | Tiket Baru Masuk | Tiket baru → Super Admin | 10 |
| `TICKET_VERIFIED` | Tiket Terverifikasi | `PENDING_VERIFICATION` → `OPEN` → Requester | 20 |
| `TICKET_ASSIGNED` | Penugasan Teknisi | Assign/reassign → Technician | 30 |
| `MESSAGE_RECEIVED` | Pesan Baru | Pesan chat → partisipan lain | 40 |
| `STATUS_CHANGED` | Status Berubah | Perubahan status → pelapor | 50 |
| `SLA_WARNING` | SLA Mendekati Batas | ≤100% target → Super Admin **[ASUMSI ambang]** | 60 |
| `SLA_BREACHED` | SLA Terlampaui | >100% target → Super Admin | 70 |
| `AUTO_CLOSED` | Tiket Ditutup Otomatis | Auto-close 72 jam → Requester | 80 |
| `TICKET_ESCALATED` | Tiket Dieskalasi | Eskalasi L1 → Super Admin | 90 |

Kolom `notifications.type` (nama kelas Laravel, bawaan framework) **tetap ada**; `notifications.type_code` menjadi FK ke `notification_types.code`. Pemetaan kelas ↔ kode ada di konfigurasi kode.

### 3.9 `audit_actions` **[ASUMSI]**

Kode aksi audit (`audit_logs.action_code` menjadi FK; `audit_logs.action_name` menyimpan label saat kejadian):

| code | name |
| :--- | :--- |
| `TICKET_CREATED` | Tiket dibuat |
| `TICKET_STATUS_CHANGED` | Status tiket berubah |
| `TICKET_ASSIGNED` | Teknisi ditugaskan |
| `TICKET_REASSIGNED` | Teknisi diganti |
| `TICKET_PRIORITY_CHANGED` | Prioritas berubah |
| `TICKET_ESCALATED` | Tiket dieskalasi |
| `TICKET_REOPENED` | Tiket dibuka ulang |
| `TICKET_CANCELLED` | Tiket dibatalkan |
| `MODERATION_VERIFIED` | Tiket tamu diverifikasi |
| `MODERATION_REJECTED` | Tiket tamu ditolak |
| `MASTER_DATA_CHANGED` | Master data diubah |
| `SLA_POLICY_CHANGED` | Kebijakan SLA diubah |
| `PDF_EXPORTED` | Export PDF diakses |
| `AUTO_CLOSED` | Tiket ditutup otomatis |

Daftar ini bersifat **seed awal, dapat bertambah** seiring fitur (seeder idempotent). Dipakai untuk dropdown filter `auditLogs(action: …)` (API_SPEC §3) dan label riwayat audit.

### 3.10 `asset_log_actions` **[ASUMSI]**

| code | name |
| :--- | :--- |
| `DILAPORKAN_RUSAK` | Dilaporkan Rusak |
| `DIPERBAIKI` | Diperbaiki |
| `DIALIH_RUANGKAN` | Dialih Ruangkan |

`asset_logs.action_code` menjadi FK ke `asset_log_actions.code`; tabel lookup dipakai untuk dropdown log perbaikan teknisi (UI B5) dan filter riwayat aset.

### 3.11 `rejection_reasons` **[ASUMSI]**

| code | name |
| :--- | :--- |
| `SPAM` | Spam / iseng |
| `DUPLIKAT` | Duplikat laporan |
| `LAINNYA` | Lainnya (isi catatan) |

Dipakai moderasi `REJECTED_SPAM` (PRD §4.3.2 #4: alasan wajib). `tickets.rejected_reason_code` menjadi FK ke `rejection_reasons.code`; catatan manual tetap bisa diisi di `rejected_reason_note` (terutama bila `LAINNYA`). Alasan **pembatalan oleh requester** (#28–#30) tetap teks bebas di `tickets.cancel_reason` **[ASUMSI]**.

### 3.12 `file_types` **[ASUMSI]**

| code | extensions | mime_type (utama) | max_bytes |
| :--- | :--- | :--- | :--- |
| `JPG` | `.jpg`, `.jpeg` | `image/jpeg` | 5 242 880 (5 MB) |
| `PNG` | `.png` | `image/png` | 5 242 880 |
| `WEBP` | `.webp` | `image/webp` | 5 242 880 |
| `PDF` | `.pdf` | `application/pdf` | 10 485 760 (10 MB) |
| `DOCX` | `.docx` | `application/vnd…wordprocessingml.document` | 10 485 760 |
| `XLSX` | `.xlsx` | `application/vnd…spreadsheetml.sheet` | 10 485 760 |

Batas per pesan (5), per submit tamu (3), dan per tiket (50 MB) tetap parameter PRD §5.3 — bukan atribut per tipe. `max_bytes` per tipe inilah alasan tabel ini dipilih ketimbang enum (PRD §5.3 adalah pembacaan data ini).

### 3.13 `ticket_sources`

| code | name | description |
| :--- | :--- | :--- |
| `INTERNAL` | Internal | Tiket dibuat oleh pengguna internal. |
| `GUEST` | Guest | Tiket dibuat melalui portal publik. |

`tickets.source_code` menggunakan foreign key ke `ticket_sources.code`.

### 3.14 `ticket_schedule_statuses`

| code | name | description |
| :--- | :--- | :--- |
| `SCHEDULED` | Terjadwal | Jadwal pengerjaan aktif. |
| `CANCELLED` | Dibatalkan | Jadwal dibatalkan. |
| `COMPLETED` | Selesai | Pengerjaan terjadwal selesai. |

`ticket_schedules.status_code` menggunakan foreign key ke `ticket_schedule_statuses.code`.

### 3.15 `escalation_levels`

| code | name | description |
| :--- | :--- | :--- |
| `NONE` | Belum dieskalasi | Nilai awal tiket sebelum eskalasi. |
| `L1` | Level 1 | Eskalasi dari teknisi ke super admin (satu level untuk versi ini). |

`tickets.escalation_level_code` menggunakan foreign key ke `escalation_levels.code`. Level `L2` dihapus dari seeder versi ini; status `ESCALATED` tetap ada. Menambah level baru kelak cukup lewat seeder.

---

## 4. Nilai primitif yang bukan lookup

Pilihan domain menggunakan tabel lookup dan foreign key. Nilai berikut bukan enum: nilainya boolean atau angka, bukan pilihan berlabel yang perlu relasi.

| Nilai | Lokasi | Nilai saat ini | Alasan tetap primitif |
| :--- | :--- | :--- | :--- |
| `kbm_slots.day_of_week` | DATABASE `TINYINT` 1–7 | Senin…Minggu | Domain alami (setara "jenis kelamin"): tetap, tanpa atribut, bukan urusan admin |
| `csat_rating` | DATABASE `TINYINT` CHECK 1–5 | 1–5 | Skala numerik baku; GraphQL memakai `Int`, bukan enum **[ASUMSI]** |
| `messages.is_internal` | `BOOLEAN` | true/false | Bukan enum — flag biner |
Semua kolom pilihan domain yang dibahas pada dokumen ini menunjuk `code` tabel lookup melalui foreign key; kode menggunakan UPPER_SNAKE_CASE.

---

## 5. Frontend TypeScript — memakai lookup

1. **Ambil lewat query, jangan hardcode.** Lookup diambil dengan query daftar (§6) — mis. `TicketStatusesQuery`, `PrioritiesQuery` — hasilnya ternormalisasi di cache Apollo berkat field `id`.
2. **Logika memakai `code`, bukan `id`.** Simpan konstanta di `src/constants/codes.ts`:

   ```ts
   export const STATUS = {
     PENDING_VERIFICATION: 'PENDING_VERIFICATION',
     OPEN: 'OPEN',
     // …11 nilai, hasil manual/seed — bukan hasil import migrasi
   } as const;

   export const PRIORITY = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH', CRITICAL: 'CRITICAL' } as const;
   export const ROLE = { SUPER_ADMIN: 'SUPER_ADMIN', TECHNICIAN: 'TECHNICIAN', REQUESTER: 'REQUESTER' } as const;

   // pemakaian
   if (ticket.status.code === STATUS.RESOLVED) { … }
   if (user.role.code === ROLE.SUPER_ADMIN) { … }
   ```

3. **Guard rute/policy frontend** membandingkan `role.code`, bukan string lepas dan bukan `id`.
4. **Label & urutan tampilan** datang dari `name`/`sort_order` lookup (fallback ke konstanta bila query gagal); **warna badge** tetap mengikuti `docs/UI_SPECIFICATION.md` §4.1–4.2 (token tetap, `badge_tone` hanya penunjuk gaya).
5. **Tipe TypeScript** dihasilkan GraphQL Code Generator dari skema — `code` bertipe `String` (bukan union literal), jadi validasi nilai (`code` ada & `is_active`) dilakukan backend; frontend hanya membandingkan.

---

## 6. GraphQL — eksposur lookup

Daftar query lookup (kontrak lengkap di `docs/API_SPEC.md` §3):

| Query | Siapa |
| :--- | :--- |
| `roles` | semua role internal |
| `ticketStatuses` | semua role internal |
| `priorities` | semua role internal |
| `assetConditions`, `assetStatuses` | semua role internal |
| `divisions` | semua role internal |
| `notificationTypes` | semua role internal |
| `auditActions` | `SUPER_ADMIN` |
| `assetLogActions` | `TECHNICIAN`, `SUPER_ADMIN` |
| `rejectionReasons` | `SUPER_ADMIN` |
| `fileTypes` | semua role internal + **publik** (form tamu menampilkan batas) **[ASUMSI]** |
| `ticketSources`, `ticketScheduleStatuses`, `escalationLevels` | semua role internal |

Tidak ada enum GraphQL. Semua pilihan domain, termasuk sumber tiket, status jadwal, dan level eskalasi, diekspos sebagai tipe lookup biasa dengan `code: String!`.

---

## 7. Cakupan, admin UI, dan dampak jam

* **Versi awal:** ke-15 tabel lookup **hanya diisi seeder + dibaca**. Tidak ada halaman CRUD lookup baru.
* **Masuk cakupan Inkremen 1 (sudah dialokasikan 45 jam):** pembuatan 15 tabel + seeder idempotent + query lookup. Pengerjaan menyerap bagian "master data" yang sudah ada di cakupan Inkremen 1 — **tidak menambah jam inkremen** **[ASUMSI: bila ternyata melebihi, geser dari buffer Inkremen 1]**.
* **Pengembangan lanjutan (di luar versi awal):** halaman kelola `ticket_statuses`/`status_transitions`/`roles`/lookup lain untuk Super Admin. Halaman master data yang **sudah** cakupan Super Admin dan tidak berubah: kategori, ruangan, aset, kebijakan SLA (PRD §6).
* **Dampak Inkremen 2:** validasi state machine **membaca `status_transitions`**, bukan enum hardcoded (ROADMAP Inkremen 2).

---

## 8. `[ASUMSI]` dari keputusan ini (Semua Terjawab)

Asumsi di tabel atas dikonsolidasikan di `docs/STATUS.md` §4.2 dan **seluruhnya dikonfirmasi pengguna 2026-12-06** (lihat D17–D24). Keputusan pengguna tentang lookup dan foreign key dicatat di `docs/STATUS.md` §4.1.

1. **A29** — lookup read-only via seeder di versi awal (halaman kelola = pengembangan lanjutan). ✅
2. **A30** — `fileTypes` diekspos juga ke skema publik. ✅ (D24)
