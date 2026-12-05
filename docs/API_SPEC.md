# API Specification (GraphQL) — Enterprise School Helpdesk & Asset Ticketing System

**Tujuan dokumen.** Dokumen ini mendefinisikan **kontrak API tingkat operasional** (bukan SDL final) antara frontend Vue 3 dan backend Laravel 12 untuk sistem *Enterprise School Helpdesk & Asset Ticketing System*. Kontrak ini menjadi acuan pada bab perancangan laporan PKL dan seluruh inkrementasi dalam metode *Incremental Development*.

**Scope.** Mencakup: prinsip kontrak, tipe data utama, query & mutation per role, aturan broadcasting real-time, batasan & rate limit, alur upload lampiran, pemisahan skema publik vs internal, serta pipeline code generation. **Tidak** mencakup: definisi skema SDL final, implementasi resolver, aturan bisnis detail, dan skema database — semuanya dirujuk ke dokumen lain.

**Rujukan kanonikal:**

| Dokumen | Peran terhadap dokumen ini |
| :--- | :--- |
| `docs/PRD.md` | Aturan bisnis (state machine, SLA, hak akses) dan matriks transisi status — kontrak ini hanya *menerjemahkan* ke operasi API. |
| `docs/ARCHITECTURE.md` | Alur request, penempatan kode, dan tiga permukaan otorisasi (GraphQL, WebSocket, endpoint PDF). |
| `docs/DATABASE.md` | Skema tabel yang dipetakan menjadi tipe GraphQL di §2. |
| `docs/STATUS.md` | Status implementasi aktual — operasi yang tercantum di sini belum tentu sudah ada di kode. |



---

## 1. Prinsip Kontrak

1. **GraphQL adalah satu-satunya jalur baca/tulis data internal.** Seluruh query dan mutation aplikasi (dashboard, tiket, chat, jadwal, CSAT, notifikasi) berjalan lewat Lighthouse di endpoint GraphQL. Pengecualian hanya untuk hal yang membutuhkan perilaku HTTP non-JSON: autentikasi sesi, upload binary, dan ekspor PDF (lihat §7).
2. **Dua endpoint terpisah, dua skema terpisah.**

   | Endpoint | Middleware | Pengguna | Skema |
   | :--- | :--- | :--- | :--- |
   | `POST /graphql` | `web` (cookie session + CSRF) | 3 role internal | Skema internal penuh |
   | `POST /graphql/public` | tanpa sesi | Tamu publik | Skema publik terbatas (§8) |

   Skema publik **bukan** subset yang difilter per-resolver, melainkan berkas skema terpisah sehingga tidak ada field internal yang bocor lewat introspeksi.
3. **Autentikasi berbasis cookie session (Sanctum), bukan `Authorization: Bearer`.** Frontend memakai Apollo Client dengan `credentials: 'include'`. Alur login: `POST /login` (Fortify) → password benar → **verifikasi OTP email 2 langkah** (`POST /api/otp/request` → `POST /api/otp/verify`, lihat §4.1/§7) → sesi aktif → semua request GraphQL berikutnya otomatis terotentikasi. Tidak ada token yang disimpan di localStorage. Registrasi mandiri (`POST /register`) hanya menghasilkan role `REQUESTER`; akun `TECHNICIAN`/`SUPER_ADMIN` dibuat lewat master data.
4. **Real-time bukan bagian dari kontrak GraphQL.** Chat, indikator *typing*, notifikasi, dan perubahan status disampaikan melalui **broadcasting (Laravel Reverb + Laravel Echo)**. **GraphQL subscription tidak dipakai** (keputusan D10: Reverb + Echo menangani event real-time).
5. **Aturan error.** Setiap error GraphQL dikembalikan dengan **kode error stabil** (mis. `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `TRANSITION_NOT_ALLOWED`, `NOT_FOUND`, `RATE_LIMITED`, `SLA_POLICY_VIOLATION`) pada extension `code`. Pesan error bersifat human-readable untuk pengguna akhir; **stack trace, nama kelas, dan isi query internal tidak pernah ikut dikirim**. Error internal dicatat ke log server.
6. **Konvensi penamaan.**
   - Semua field, argumen, dan tipe output memakai **camelCase** (mis. `slaResponseDueAt`, `isInternal`).
   - Tipe input memakai akhiran **`Input`** (mis. `CreateTicketInput`, `UpdateRoomInput`).
   - Pagination memakai **cursor**: argumen `first` (jumlah, maksimum di §6) dan `after` (cursor opaque), menghasilkan `edges { cursor, node }` + `pageInfo { hasNextPage, endCursor }`.
   - Filter daftar memakai argumen bernama konsisten: `search`, `status`, `priority`, `category`, `room`, `dateFrom`, `dateTo`.
   - Boolean memakai awalan `is`/`has` (mis. `isInternal`, `isPaused`).

```mermaid
flowchart LR
    subgraph Client["Frontend Vue 3 + TypeScript"]
        A[Apollo Client<br/>credentials: include]
        E[Laravel Echo<br/>Reverb]
    end
    subgraph Server["Laravel 12"]
        G["POST /graphql<br/>guard: web"]
        P["POST /graphql/public<br/>tanpa sesi"]
        R[Fortify REST<br/>login / logout]
        U["POST /api/attachments"]
        D["GET /api/tickets/{id}/export-pdf"]
    end
    A -->|query / mutation| G
    A -->|query / mutation terbatas| P
    A -->|session cookie| R
    A -->|multipart| U
    A -->|unduh| D
    E <-->|broadcast event| R
```

---

## 2. Tipe Utama

Semua tipe di bawah dipetakan dari tabel di `docs/DATABASE.md`. Daftar ini bersifat **ringkas** — field teknis (foreign key mentah, `created_at` turunan) diserahkan ke SDL final.

### 2.1 Tipe entitas

| Tipe | Field penting | Keterangan |
| :--- | :--- | :--- |
| `User` | `id`, `name`, `email`, `role`, `avatarUrl`, `division`, `isActive`, `createdAt` | `role: Role!` bertipe **objek lookup** (§2.3.2), bukan enum; `division: Division` bertipe objek lookup pula dan **nullable**. `isActive` diturunkan dari `deleted_at` (soft delete). Data password/OTP tidak pernah diekspos. |
| `Room` | `id`, `code`, `name`, `building` | Ruang kelas/lab yang jadi lokasi tiket. |
| `Category` | `id`, `slug`, `name`, `description`, `isActive` | Kategori tiket. SLA **tidak** menempel pada kategori — SLA per prioritas (§2.1 `SlaPolicy`). |
| `Asset` | `id`, `code`, `name`, `category`, `room`, `condition`, `status`, `acquiredAt` | Aset/inventaris sekolah. |
| `AssetLog` | `id`, `asset`, `action`, `actor`, `ticket`, `notes`, `conditionBefore`, `conditionAfter`, `createdAt` | Riwayat perawatan/audit aset. |
| `SlaPolicy` | `id`, `priority`, `responseMinutes`, `resolutionMinutes`, `workingHoursOnly`, `isActive` | Batas response/resolution per prioritas. `workingHoursOnly` default `false` (MVP memakai kalender 24/7); disiapkan untuk kebijakan jam kerja kelak. |
| `Ticket` | lihat §2.2 | Tipe sentral. |
| `TicketSchedule` | `id`, `ticket`, `technician`, `startAt`, `endAt`, `note`, `status` | Jadwal kunjungan/pengerjaan teknisi. |
| `KbmSlot` | `id`, `room`, `dayOfWeek`, `startTime`, `endTime`, `label` | Jam KBM — dipakai untuk validasi bentrok jadwal. |
| `Message` | `id`, `ticket`, `sender`, `guestName`, `guestContact`, `body`, `isInternal`, `attachments`, `readAt`, `createdAt` | Satu ruang percakapan per tiket; `isInternal` = Internal Note. |
| `Attachment` | `id`, `originalName`, `mimeType`, `sizeBytes`, `url`, `uploader`, `ticket`, `createdAt` | Dihasilkan oleh upload REST (§7), dirujuk via `attachmentIds`. |
| `Notification` | `id`, `user`, `type`, `typeCode`, `data`, `readAt`, `createdAt` | Notifikasi in-app; `title`/`body` diturunkan dari `data`. |
| `AuditLog` | `id`, `actionCode`, `actionName`, `actor`, `auditableType`, `auditableId`, `changes`, `ipAddress`, `createdAt` | `actionCode` berelasi ke `AuditAction` melalui FK lookup; `changes` menyimpan diff before/after. Ditulis otomatis oleh backend; hanya dibaca via query. |
| `DashboardStats` | `totalTickets`, `byStatus`, `byPriority`, `avgFirstResponse`, `avgResolution`, `slaCompliance`, `csatAverage`, `openByTechnician`, `trend` | Agregat untuk dashboard per role. |
| `PaginatedTicket` | `edges { cursor, node: Ticket }`, `pageInfo`, `totalCount` | Wrapper cursor untuk daftar tiket. |

### 2.2 Tipe `Ticket`

| Kelompok | Field |
| :--- | :--- |
| Identitas | `id`, `ticketNumber`, `source`, `title`, `description` |
| Klasifikasi | `status: TicketStatus!`, `priority: Priority!`, `category`, `room`, `asset` |
| Penugasan | `assignedTo`, `triagedBy`, `reporter` (User internal), `guestName`, `guestContact`, `guestIdentity` (hanya untuk tiket `source = GUEST`; tidak diekspos ke skema publik selain field yang diperlukan halaman Track) |
| SLA | `slaResponseDueAt`, `slaResolutionDueAt`, `slaPaused` (diturunkan dari `slaPausedAt`), `slaPausedReason`, `slaResponseMet`, `slaResolutionMet` |
| Isi | `messages` (termasuk flag `isInternal`), `attachments`, `schedules`, `statusHistory` (diturunkan dari `audit_logs` aksi `TICKET_STATUS_CHANGED`; tidak ada tabel baru) |
| Penutupan & kualitas | `resolutionNotes`, `resolvedAt`, `closedAt`, `csatRating`, `csatComment`, `csatRatedAt` |
| Waktu | `createdAt`, `updatedAt` |

> **Otorisasi field SLA:** field slaResponseDueAt, slaResolutionDueAt, slaPaused, slaPausedReason, slaResponseMet, dan slaResolutionMet hanya boleh dikembalikan kepada SUPER_ADMIN dan TECHNICIAN. Resolver wajib memeriksa role di server; jangan mengandalkan penyembunyian field di UI. Untuk REQUESTER, field SLA tidak boleh mengandung nilai atau ikut dalam payload broadcast. Skema publik tidak menyediakan field SLA sama sekali. Ini mengikuti larangan kebocoran SLA pada PRD §7.
> **Lookup, bukan enum:** `status` dan `priority` bertipe objek lookup (§2.3.2) — nilai tiket selalu dibaca/diubah lewat field `code` (UPPER_SNAKE_CASE), bukan `id` dan bukan enum GraphQL. Kelompok field lain (SLA, messages, penutupan) tidak berubah.

### 2.3 Tipe lookup

Nilai dinamis (status, prioritas, role, dsb.) **bukan enum GraphQL** melainkan **tipe biasa + query daftar** (§3), dan selalu dirujuk lewat **`code`** (`String`, UPPER_SNAKE_CASE) — bukan `id`. Rujukan kanonikal keputusan ini: `docs/LOOKUP_REFERENCE.md` §4–§6.

#### 2.3.1 Tidak ada enum GraphQL

Semua pilihan domain memakai tabel lookup dan `code` bertipe `String`; tidak ada enum GraphQL maupun enum TypeScript.

#### 2.3.2 Tipe lookup

Seluruh tabel lookup diekspos sebagai **tipe GraphQL biasa** dengan field umum `code: String!`, `name: String!`, `description: String`, `sortOrder: Int!`, `isActive: Boolean!`, ditambah field khusus per tipe sesuai kolom di bawah. Field `id: ID!` ikut diekspos semata-mata untuk normalisasi cache Apollo — logika aplikasi tetap memakai `code` (LOOKUP_REFERENCE §5).

| Tipe lookup | Field khusus | Isi (jumlah nilai) | Rujukan isi |
| :--- | :--- | :---: | :--- |
| `Role` | — | 3 | LOOKUP_REFERENCE §3.1 |
| `TicketStatus` | `badgeTone`, `badgeStyle`, `isTerminal`, `pauseSla` | 11 | LOOKUP_REFERENCE §3.2 |
| `Priority` | `badgeTone` | 4 | LOOKUP_REFERENCE §3.4 |
| `AssetCondition` | `severity` | 4 **[ASUMSI]** | LOOKUP_REFERENCE §3.5 |
| `AssetStatus` | — | 3 **[ASUMSI]** | LOOKUP_REFERENCE §3.6 |
| `Division` | — | 2 **[ASUMSI]** | LOOKUP_REFERENCE §3.7 |
| `NotificationType` | memakai `description` untuk pemicu → penerima | 9 | LOOKUP_REFERENCE §3.8 |
| `AuditAction` | — | 14 **[ASUMSI]** | LOOKUP_REFERENCE §3.9 |
| `AssetLogAction` | — | 3 **[ASUMSI]** | LOOKUP_REFERENCE §3.10 |
| `RejectionReason` | — | 3 **[ASUMSI]** | LOOKUP_REFERENCE §3.11 |
| `FileType` | `extensions`, `mimeType`, `maxBytes` | 6 **[ASUMSI]** | LOOKUP_REFERENCE §3.12 |
| `TicketSource` | — | 2 | LOOKUP_REFERENCE §3.13 |
| `TicketScheduleStatus` | — | 3 | LOOKUP_REFERENCE §3.14 |
| `EscalationLevel` | — | 2 | LOOKUP_REFERENCE §3.15 |

> `status_transitions` **tidak** diekspos sebagai tipe GraphQL: ia adalah tabel aturan transisi (bukan daftar pilihan dropdown). Karena itu 15 tabel lookup menghasilkan 14 tipe lookup GraphQL — angka 14 pada tabel di atas konsisten dengan `docs/LOOKUP_REFERENCE.md` §2.

Contoh SDL gaya Lighthouse untuk `TicketStatus` (field lain mengikuti tabel di atas):

```graphql
type TicketStatus {
  code: String!
  name: String!
  badgeTone: String!
}
```

Dua konsekuensi kontrak: (a) seluruh argumen filter memakai `String` berisi `code` (§3.1), dan (b) tipe lookup **tidak pernah** diekspor sebagai `enum` — penambahan/perubahan nilai cukup lewat seeder, tanpa perubahan skema GraphQL.

---

## 3. Query per Role

**Keterangan kolom:** ✅ = berhak, ❌ = tidak berhak, ⚠️ = berhak terbatas (lihat catatan).

| Query | SUPER_ADMIN | TECHNICIAN | REQUESTER | Tamu |
| :--- | :---: | :---: | :---: | :---: |
| `me` | ✅ | ✅ | ✅ | ❌ |
| `tickets(search,status,priority,category,room,dateFrom,dateTo,first,after)` | ✅ | ⚠️ | ⚠️ | ❌ |
| `ticket(id)` | ✅ | ⚠️ | ⚠️ | ❌ |
| `rooms` | ✅ | ✅ | ✅ | ❌ |
| `categories` | ✅ | ✅ | ✅ | ❌ |
| `assets` | ✅ | ✅ | ⚠️ | ❌ |
| `assetLogs(assetId)` | ✅ | ⚠️ | ❌ | ❌ |
| `slaPolicies` | ✅ | ❌ | ❌ | ❌ |
| `dashboardStats(range)` | ✅ | ⚠️ | ⚠️ | ❌ |
| `auditLogs(action,actor,dateFrom,dateTo,first,after)` | ✅ | ❌ | ❌ | ❌ |
| `technicianSchedules(date)` / `calendarSlots` | ✅ | ⚠️ | ❌ | ❌ |
| `notifications(first,after)` | ✅ | ✅ | ✅ | ❌ |
| `users(role,search)` | ✅ | ❌ | ❌ | ❌ |
| `roles` | ✅ | ✅ | ✅ | ❌ |
| `ticketStatuses` | ✅ | ✅ | ✅ | ❌ |
| `priorities` | ✅ | ✅ | ✅ | ❌ |
| `assetConditions` | ✅ | ✅ | ✅ | ❌ |
| `assetStatuses` | ✅ | ✅ | ✅ | ❌ |
| `divisions` | ✅ | ✅ | ✅ | ❌ |
| `notificationTypes` | ✅ | ✅ | ✅ | ❌ |
| `auditActions` | ✅ | ❌ | ❌ | ❌ |
| `assetLogActions` | ✅ | ✅ | ❌ | ❌ |
| `rejectionReasons` | ✅ | ❌ | ❌ | ❌ |
| `fileTypes` **[ASUMSI]** | ✅ | ✅ | ✅ | ✅ |
| `ticketSources`, `ticketScheduleStatuses`, `escalationLevels` | ✅ | ✅ | ✅ | ❌ |
| `guestTicket(code,contact)` — publik | — | — | — | ✅ |
| `publicTicket(code,contact)` — publik | — | — | — | ✅ |

### 3.1 Penjelasan query penting

- **Aturan umum argumen filter** — seluruh argumen filter yang merujuk nilai dinamis (`status`, `priority`, `role`, `action`, dsb.) bertipe **`String`** dan berisi **`code` lookup** UPPER_SNAKE_CASE; **bukan** enum GraphQL dan **bukan** `id`. Nilai yang tidak dikenal, tidak aktif (`is_active = false`), atau bukan `code` lookup yang sah → error `VALIDATION_ERROR` **[ASUMSI — alasan: konsisten dengan konvensi `code` (LOOKUP_REFERENCE §1) dan daftar kode error stabil di §1 butir 5; dikonfirmasi lewat `docs/STATUS.md` §5]**.
- **`me`** — mengembalikan identitas & `role` pengguna yang sedang login. Menjadi dasar penentuan menu/redirect di frontend. Tanpa sesi → `UNAUTHENTICATED`.
- **`tickets(...)`** — daftar tiket dengan filter gabungan (AND). `search` mencari di `ticketNumber`, `title`, `description`. Mengembalikan `PaginatedTicket` (cursor).
- **`ticket(id)`** — detail satu tiket: SLA, jadwal, lampiran, dan `messages`. Field `messages` hanya menyertakan Internal Note bila pemeriksaan `isInternal` lolos (§3.2).
- **`rooms`, `categories`** — master data untuk form filter & form pembuatan tiket; tersedia untuk semua role internal.
- **`assets`** — daftar aset; REQUESTER hanya melihat aset yang relevan (terkait tiket miliknya) [ASUMSI — alasan: mencegah pembocoran inventaris lengkap ke seluruh staf].
- **`assetLogs(assetId)`** — riwayat aset; teknisi terbatas pada aset yang pernah/sedang ditangani.
- **`slaPolicies`** — konfigurasi SLA (khusus Super Admin; teknisi melihat tenggat dari field tiket, bukan dari kebijakan).
- **`dashboardStats(range)`** — agregat per role: SUPER_ADMIN melihat seluruh sekolah; TECHNICIAN hanya tiket yang ditugaskan; REQUESTER hanya tiket miliknya.
- **`auditLogs(...)`** — khusus **SUPER_ADMIN**; filter `action` (berisi `code` lookup `AuditAction`), `actor`, rentang tanggal, cursor pagination.
- **`technicianSchedules(date)`** — jadwal teknisi per tanggal; SUPER_ADMIN melihat seluruh teknisi, TECHNICIAN hanya jadwalnya sendiri. `calendarSlots` mengembalikan slot terpakai + `KbmSlot` untuk mendeteksi bentrok.
- **`notifications`** — notifikasi milik pengguna login (scoped by session, bukan argumen user id).
- **`users(role,search)`** — daftar pengguna untuk manajemen role; `role` berisi `code` lookup `Role` (aturan umum di atas); hanya SUPER_ADMIN.
- **Query lookup** (`roles`, `ticketStatuses`, `priorities`, `assetConditions`, `assetStatuses`, `divisions`, `notificationTypes`, `auditActions`, `assetLogActions`, `rejectionReasons`, `fileTypes`, `ticketSources`, `ticketScheduleStatuses`, `escalationLevels`) — daftar nilai tabel lookup (§2.3.2) untuk dropdown, badge, dan guard frontend. Diambil **sekali per sesi** (saat bootstrap setelah login), **di-cache frontend** (Apollo), dan **reaktif hanya saat admin mengubah master data** — bukan dibuka ulang setiap form tampil **[ASUMSI — alasan: daftar statis per sesi, menghemat request; daftar kecil sehingga tanpa paginasi]**. Hak akses per query lihat tabel §3; konvensi `code` dan isi nilai di `docs/LOOKUP_REFERENCE.md` §5–§6.
- **`guestTicket(code,contact)`** — publik; memverifikasi `code` + `contact` (email/telepon) dan mengembalikan **status ringkas** tiket tamu (§8).
- **`publicTicket(code,contact)`** — publik; setelah verifikasi, mengembalikan riwayat status ringkas & balasan publik untuk halaman Track [ASUMSI — dipisah dari `guestTicket` agar detail lanjutan tidak perlu kontak berulang dalam satu sesi track].

### 3.2 Scoping per role (aturan wajib)

| Role | Scoping `tickets` / `ticket` |
| :--- | :--- |
| `REQUESTER` | Hanya tiket yang ia laporkan (`reporter = me`) atau milik identitas tamu yang ia kuasai. |
| `TECHNICIAN` | Hanya tiket yang ditugaskan kepadanya (`assignedTo = me`) **atau** berstatus terbuka yang masuk antrean divisinya [ASUMSI — alasan: teknisi perlu melihat antrean sebelum assign; dapat dibatasi hanya `assignedTo` bila PRD menetapkan begitu]. |
| `SUPER_ADMIN` | Seluruh tiket + seluruh audit log + seluruh pengguna, termasuk antrean triase dan tiket `ESCALATED`. |
| Tamu | Bukan lewat skema internal sama sekali; hanya `guestTicket` / `publicTicket` (§8). |

Pelanggaran scoping dikembalikan sebagai `NOT_FOUND` (bukan `FORBIDDEN`) untuk menghindari konfirmasi keberadaan data [ASUMSI — alasan: praktik keamanan standar untuk IDOR].

---

## 4. Mutation per Role

Kolom **Status** menunjukkan transisi lifecycle yang dipicu (rujuk matriks di `docs/PRD.md`). Tanda `[ASUMSI]` menandai keputusan yang belum ditetapkan pengguna.

**Input bertipe `String` berisi `code` lookup.** Nilai dinamis (status, prioritas, role) bukan lagi enum GraphQL melainkan tabel lookup (§2.3.2), sehingga seluruh input yang merujuk nilai tersebut memakai `String` berisi `code` UPPER_SNAKE_CASE. Backend memvalidasi keberadaan baris **dan** `is_active = true` sebelum transisi dijalankan; nilai tak dikenal/tidak aktif → `VALIDATION_ERROR` (aturan umum §3.1) **[ASUMSI — alasan: satu aturan validasi untuk semua input lookup]**. Rincian per operasi ada di kolom Keterangan.

### 4.1 Auth / OTP (REST, bukan GraphQL)

Autentikasi **tidak** menjadi mutation GraphQL. Semua langkah memakai endpoint REST (Fortify + controller OTP kustom) karena membutuhkan perilaku HTTP non-JSON (cookie sesi, redirect verifikasi email, rate limit per IP):

| Endpoint | Method | Role | Catatan |
| :--- | :--- | :--- | :--- |
| `/register` | POST | Publik | Registrasi mandiri; selalu menghasilkan role `REQUESTER`. |
| `/login` | POST | Publik | Langkah 1: verifikasi password (Fortify). |
| `/api/otp/request` | POST | Publik (setelah password) | Kirim kode OTP 6 digit (5 menit, maks 5 percobaan, cooldown resend 60 detik, hashed) ke email. |
| `/api/otp/verify` | POST | Publik (setelah password) | Langkah 2: cocokkan kode → sesi cookie Sanctum aktif; kembalikan `me`. |
| `/logout` | POST | Sesi internal | Mengakhiri sesi. |
| `/forgot-password` | POST | Publik | Kirim tautan reset password. |
| `/reset-password` | POST | Publik | Token reset sekali pakai + kedaluwarsa. |
| `/email/verify/{id}/{hash}` | GET | Sesi internal | Verifikasi email (link bertanda tangan). |
| `/email/verification-notification` | POST | Sesi internal | Kirim ulang tautan verifikasi. |

**[ASUMSI]** OTP dipakai sebagai langkah kedua **setelah** password benar (bukan pengganti password), sesuai kanonikal: *password → kode OTP → sesi*. Login/logout/register/reset/verifikasi email tetap REST (Fortify + controller), sehingga tidak ada mutation auth di skema GraphQL.

**Gerbang verifikasi email:** pengguna boleh login, tetapi **belum boleh membuat tiket** sampai email terverifikasi (ditegakkan di policy `createTicket`, bukan hanya UI).

### 4.2 Master data — `SUPER_ADMIN`

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `createRoom(input: CreateRoomInput!)` / `updateRoom(id, input)` / `deleteRoom(id)` | SUPER_ADMIN | `deleteRoom` bersifat soft-delete bila masih dirujuk tiket. |
| `createCategory(input)` / `updateCategory(id, input)` | SUPER_ADMIN | Master data kategori (tanpa SLA; SLA menempel pada prioritas). |
| `createAsset(input)` / `updateAsset(id, input)` | SUPER_ADMIN | Menulis `AssetLog` otomatis. |
| `updateSlaPolicy(id, input)` | SUPER_ADMIN | Mengubah response/resolution target; tiket aktif memakai snapshot [ASUMSI]. |
| `createUser(input)` / `updateUserRole(userId: ID!, roleCode: String!)` | SUPER_ADMIN | Manajemen role 3 tingkat; `roleCode` berisi `code` lookup `Role` (mis. `TECHNICIAN`), divalidasi ada & `is_active` → selain itu `VALIDATION_ERROR`. Registrasi publik hanya menghasilkan `REQUESTER`; `TECHNICIAN`/`SUPER_ADMIN` hanya lewat mutation ini. `updateUserRole` mencatat `AuditLog`. |

### 4.3 Tiket — `REQUESTER`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `createTicket(input: CreateTicketInput!): Ticket` | REQUESTER (role internal) | — → `PENDING_VERIFICATION` |
| `cancelTicket(ticketId: ID!, reason: String!)` | REQUESTER (pemilik tiket) | `PENDING_VERIFICATION` / `OPEN` / `ASSIGNED` → **`CLOSED`** (dibatalkan pemohon, dengan alasan) — matriks transisi #22 di `docs/PRD.md` §4.3.2, sebelum pengerjaan dimulai. |

Submit tamu **tidak** memakai mutation ini — lihat §7 (`POST /api/public/tickets`) [ASUMSI].

### 4.4 Triase & penugasan — `SUPER_ADMIN`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `verifyTicket(ticketId: ID!): Ticket` | SUPER_ADMIN | `PENDING_VERIFICATION` → `OPEN` |
| `rejectTicketAsSpam(ticketId: ID!, reason: String!): Ticket` | SUPER_ADMIN | `PENDING_VERIFICATION` → `REJECTED_SPAM` (alasan wajib). |
| `assignTicket(ticketId: ID!, technicianId: ID!): Ticket` | SUPER_ADMIN | `OPEN` → `ASSIGNED` |
| `reassignTicket(ticketId: ID!, technicianId: ID!, reason: String!): Ticket` | SUPER_ADMIN | `ASSIGNED`/`IN_PROGRESS` → `ASSIGNED` (audit wajib; bila asal `IN_PROGRESS`, status dipertahankan `IN_PROGRESS` dan hanya teknisi yang diganti) |
| `setPriority(ticketId: ID!, priority: String!): Ticket` | SUPER_ADMIN | `priority` berisi `code` lookup `Priority` (mis. `CRITICAL`), divalidasi ada & `is_active`; menghitung ulang `slaResponseDueAt`/`slaResolutionDueAt` |
| `scheduleTicket(ticketId: ID!, startAt: DateTime!, endAt: DateTime!): Ticket` | SUPER_ADMIN, TECHNICIAN | `ASSIGNED` → `SCHEDULED`. **Beda dengan** `createTicketSchedule` (§4.7): ini memicu transisi status; yang itu hanya menambah baris jadwal. |

### 4.5 Eksekusi — `TECHNICIAN`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `startWork(ticketId: ID!): Ticket` | TECHNICIAN (tertugasi) | `ASSIGNED`/`SCHEDULED` → `IN_PROGRESS` |
| `pauseTicket(ticketId: ID!, reason: String!): Ticket` | TECHNICIAN (tertugasi) | `IN_PROGRESS` → `PENDING` (**SLA pause**) |
| `resumeTicket(ticketId: ID!): Ticket` | TECHNICIAN (tertugasi) | `PENDING` → `IN_PROGRESS` (**SLA resume**) |
| `escalateTicket(ticketId: ID!, reason: String!): Ticket` | TECHNICIAN (tertugasi) | `IN_PROGRESS` → `ESCALATED` (satu level, `L1` → Super Admin). |
| `resolveTicket(ticketId: ID!, resolutionNotes: String!): Ticket` | TECHNICIAN (tertugasi), SUPER_ADMIN | `IN_PROGRESS`/`ESCALATED` → `RESOLVED` (catatan penyelesaian wajib). |
| `reopenTicket(ticketId: ID!, reason: String!): Ticket` | REQUESTER (pemilik), SUPER_ADMIN | `RESOLVED`/`CLOSED` → `REOPENED` (alasan wajib). |
| `closeTicket(ticketId: ID!): Ticket` | SUPER_ADMIN | `RESOLVED` → `CLOSED`. Auto-close 72 jam setelah `RESOLVED` dijalankan **job sistem**, bukan mutation manual. |

### 4.6 Chat & internal note — partisipan tiket

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `sendMessage(ticketId: ID!, body: String!, attachmentIds: [ID!], isInternal: Boolean = false): Message` | REQUESTER, TECHNICIAN, SUPER_ADMIN (wajib partisipan tiket) | `isInternal: true` **hanya** TECHNICIAN & SUPER_ADMIN [ASUMSI]; ke REQUESTER/tamu `isInternal` selalu dipaksa `false`/ditolak. Maks 5 file/pesan, total ≤50 MB/tiket. |
| `markTicketMessagesRead(ticketId: ID!): Ticket` | partisipan tiket | Menandai pesan masuk terbaca; memicu event `MessagesRead`. |

### 4.7 Moderasi tamu & jadwal

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `replyToGuest(ticketId: ID!, body: String!): Message` | SUPER_ADMIN | Balasan resmi ke tamu; pesan selalu publik (`isInternal = false`). Verifikasi/penolakan tamu ditangani `verifyTicket`/`rejectTicketAsSpam` (§4.4). |
| `createTicketSchedule(ticketId, technicianId, startAt, endAt, note)` | SUPER_ADMIN, TECHNICIAN (jadwal sendiri) | Validasi: tidak boleh bentrok dengan `TicketSchedule` teknisi lain **dan** dengan `KbmSlot` ruangan pada rentang tersebut. |
| `updateTicketSchedule(id, input)` / `deleteTicketSchedule(id)` | SUPER_ADMIN, TECHNICIAN (pembuat) | Validasi bentrok yang sama saat `update`. |

### 4.8 CSAT, notifikasi, audit

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `submitCsat(ticketId: ID!, rating: Int!, comment: String)` | REQUESTER (pemilik) | Hanya status `RESOLVED` **dan** sekali per tiket. `rating` bertipe `Int` **1–5** (bukan enum `CsatRating`, §2.3.1), divalidasi rentangnya [ASUMSI]. |
| `markNotificationAsRead(id: ID!)` | pemilik notifikasi | |
| `markAllNotificationsAsRead()` | semua role internal | |
| *(tidak ada mutation audit)* | — | **Audit trail ditulis otomatis oleh backend** pada mutation sensitif (assign, priority, role change, resolve, close); dibaca hanya lewat `auditLogs` (SUPER_ADMIN). |

**Jumlah mutation kontrak: 34** (0 auth/OTP karena auth memakai REST §4.1, 10 master data, 2 tiket requester, 6 triase, 7 eksekusi, 2 chat, 1 moderasi tamu, 3 jadwal, 1 CSAT, 2 notifikasi, 0 audit manual).

---

## 5. Event Broadcasting (Bukan GraphQL Subscription)

Transport: **Laravel Reverb** + **Laravel Echo** di frontend. Channel ditentukan di `routes/channels.php`; otorisasi channel adalah lapisan kedua setelah filter payload.

| Event | Channel | Penerima | Payload ringkas |
| :--- | :--- | :--- | :--- |
| `MessageCreated` | `ticket.{id}` | Partisipan tiket (requester/teknisi/super admin) | `messageId`, `ticketId`, `sender{id,name,role}`, `body`, `attachments`, `isInternal`, `createdAt` |
| `MessageTyping` | `ticket.{id}` | Partisipan tiket | `ticketId`, `user{id,name}`, `isTyping`. **[ASUMSI]** *whisper* client-side (Echo `.whisper()`), tidak disimpan di server |
| `TicketStatusChanged` | `ticket.{id}` | Partisipan tiket | `ticketId`, `from`, `to`, `actor{id,name,role}`, `reason`, `changedAt` |
| `TicketAssigned` | `ticket.{id}` + `App.Models.User.{id}` | Partisipan tiket & teknisi yang ditugasi | `ticketId`, `technician{id,name}`, `assignedBy` |
| `TicketSlaWarning` | `App.Models.User.{id}` | Super Admin | `ticketId`, `type` (`RESPONSE_BREACH_SOON`/`RESOLUTION_BREACH_SOON`/`BREACHED`), `dueAt`, `minutesLeft` |
| `NotificationCreated` | `App.Models.User.{id}` | Hanya pemilik user | `notificationId`, `type`, `title`, `body`, `data`, `createdAt` |
| `MessagesRead` | `ticket.{id}` | Partisipan tiket | `ticketId`, `readerId`, `lastReadAt` |

**Aturan Internal Note saat broadcast (wajib):** payload yang mengandung pesan `isInternal = true` **tidak pernah** dikirim ke channel untuk penerima `REQUESTER`/tamu. Penerapannya dua lapis: (a) filter payload/event di sisi broadcast, dan (b) authorization channel `ticket.{id}` yang menolak sesi tanpa role berhak. Channel `App.Models.User.{id}` selalu terbatas pada `auth()->id()` yang cocok.

**Tamu tidak memiliki WebSocket** (tanpa sesi). Halaman Track memakai query publik + **polling 60 detik** [ASUMSI].

```mermaid
sequenceDiagram
    participant V as Vue (Echo)
    participant R as Reverb
    participant L as Laravel (broadcast)
    V->>R: subscribe ticket.{id} (cookie session)
    R->>L: channel auth
    L-->>R: authorized + role
    L->>R: broadcast MessageCreated (payload difilter isInternal)
    R-->>V: event diterima
    Note over V: requester tidak pernah menerima Internal Note
```

---

## 6. Batasan & Rate Limit

**[ASUMSI]** Seluruh angka pada tabel ini ditetapkan sebagai default awal dan belum diverifikasi pengguna; alasan: standar praktik untuk aplikasi sekolah, disesuaikan bila hasil pengujian menunjukkan terlalu ketat/longgar.

| Aspek | Internal (`/graphql`) | Publik (`/graphql/public`) |
| :--- | :--- | :--- |
| Max depth | **7** | **5** |
| Max complexity | **250** | **100** |
| Rate limit | **60 req/menit** (per sesi/IP) | **10 req/menit/IP** |
| Introspeksi | Diizinkan (dev) | **Dimatikan di produksi** [ASUMSI] |

**Rate limit endpoint lain:**

| Endpoint | Batas |
| :--- | :--- |
| `POST /api/public/tickets` (submit tamu) | **3 submit/jam/IP** dan **15/hari/IP**; **1 tiket per identitas siswa per kategori per 24 jam**; honeypot field anti-bot [ASUMSI] |
| `POST /login` & `requestOtp` | Membatasi brute-force password & OTP (maks 5 percobaan OTP, cooldown resend 60 detik) [ASUMSI] |

**Paginasi:**

- **Cursor (`first`/`after`)** untuk semua daftar: `tickets`, `auditLogs`, `notifications`, `messages` (chat), `users`, `assetLogs`. `first` default 15, maksimum **100** [ASUMSI].
- **Offset / tanpa paginasi** untuk ekspor dan analytics: `dashboardStats`, `exportPdf` (satu dokumen), agregat grafik.

**Ukuran body & validasi input:**

- Body GraphQL maksimum **1 MB** per request [ASUMSI] — binary tidak pernah masuk GraphQL (§7).
- `sendMessage.body` maks 4000 karakter; `createTicket.title` maks 200; `description` maks 5000 [ASUMSI].
- Semua input tervalidasi sebelum resolver (Lighthouse `@validator`/rules); kegagalan → `VALIDATION_ERROR` dengan daftar field–pesan.
- `attachmentIds` divalidasi: harus milik pengirim, bertipe file diizinkan, dan belum terpakai melebihi kuota tiket (≤5 file/pesan, ≤3 file/submit tamu, ≤50 MB/tiket).

---

## 7. Upload Lampiran & Endpoint REST

**Alur upload dua tahap:** GraphQL tidak menerima binary, sehingga lampiran diunggah lebih dulu lewat REST, lalu **ID hasilnya dirujuk** oleh mutation GraphQL.

```mermaid
flowchart TD
    A[Pilih file di form] --> B["POST /api/attachments<br/>multipart/form-data<br/>+ cookie session"]
    B --> C{Validasi tipe & ukuran}
    C -->|lolos| D[201: attachmentId + url]
    C -->|gagal| E[422 VALIDATION_ERROR]
    D --> F["Mutation GraphQL<br/>sendMessage / createTicket<br/>attachmentIds diisi ID hasil upload"]
    F --> G[Tiket/Pesan menempel pada lampiran]
```

**Tipe file & ukuran [ASUMSI]:**

| Jenis | Izin |
| :--- | :--- |
| Gambar `jpg`, `jpeg`, `png`, `webp` | ≤ **5 MB** |
| Dokumen `pdf`, `docx`, `xlsx` | ≤ **10 MB** |
| Per pesan | ≤ **5 file** |
| Per submit tamu | ≤ **3 file** |
| Total per tiket | ≤ **50 MB** |

Nilai **per tipe** pada tabel di atas (ekstensi, `max_bytes`) kini bersumber dari tabel lookup `file_types` dan dibaca lewat query `fileTypes` (§2.3.2, §8); tiga baris terakhir (per pesan, per submit tamu, per tiket) tetap parameter PRD §5.3 — bukan atribut per tipe (LOOKUP_REFERENCE §3.12).

**Endpoint REST beserta otorisasi:**

| Endpoint | Method | Otorisasi | Fungsi |
| :--- | :--- | :--- | :--- |
| `/register` | POST | Publik + rate limit | Registrasi mandiri → role `REQUESTER`. |
| `/login` | POST | Publik | Login Fortify (password) — langkah pertama OTP. |
| `/api/otp/request` | POST | Publik (setelah password) | Kirim kode OTP ke email. |
| `/api/otp/verify` | POST | Publik (setelah password) | Verifikasi OTP → sesi aktif. |
| `/logout` | POST | Sesi internal | Mengakhiri sesi. |
| `/forgot-password` / `/reset-password` | POST | Publik | Reset password (token sekali pakai). |
| `/email/verify/{id}/{hash}` | GET | Sesi internal | Verifikasi email. |
| `/email/verification-notification` | POST | Sesi internal | Kirim ulang tautan verifikasi. |
| `/sanctum/csrf-cookie` | GET | Publik | Mendapatkan cookie CSRF sebelum request pertama. |
| `/api/attachments` | POST | Sesi internal | Upload multipart, mengembalikan `attachmentId`/URL. Unggahan tamu dikirim sebagai multipart di `POST /api/public/tickets`. |
| `/api/tickets/{id}/export-pdf` | GET | Sesi internal, sesuai scoping role | Ekspor PDF via `barryvdh/laravel-dompdf`. **PDF tidak pernah lewat GraphQL** — responsnya `application/pdf`, bukan JSON. |
| `/api/public/tickets` | POST | Publik + rate limit + honeypot | Submit tiket tamu (multipart). **Dipilih jalur REST** (bukan mutation GraphQL); alasan: alami untuk multipart (lampiran) dan rate-limit per IP, serta konsisten dengan pemisahan jalur publik. Pelacakan tamu tetap lewat GraphQL publik `guestTicket`/`publicTicket` (§8). |

---

## 8. Pemisahan Skema Publik vs Internal

Endpoint `POST /graphql/public` memakai **berkas skema terpisah** sehingga tidak ada field internal yang dapat diintropresi.

**Operasi yang tersedia di `/graphql/public`:**

| Operasi | Jenis | Fungsi |
| :--- | :--- | :--- |
| `guestTicket(code: String!, contact: String!)` | Query | Verifikasi kode tiket + kontak; status ringkas (status, prioritas, ticketNumber, estimatedResponseAt, riwayat status terakhir). |
| `publicTicket(code: String!, contact: String!)` | Query | Detail lanjutan halaman Track: balasan publik teknisi, riwayat status, lampiran yang boleh diunduh publik [ASUMSI]. |
| `replyToGuestTicket(code, contact, body)` | Mutation | Balasan singkat tamu ke tiketnya (memicu moderasi) [ASUMSI]. |
| `publicCategories` | Query | Daftar kategori untuk form submit tamu (nama saja). [ASUMSI] |
| `fileTypes` | Query | Daftar tipe file yang diizinkan beserta `extensions`, `mimeType`, dan `maxBytes` per tipe — dipakai form tamu untuk menampilkan batas ukuran sebelum upload **[ASUMSI — A30, rujuk LOOKUP_REFERENCE §6]**. |

> Submit tiket tamu **tidak** ada di skema publik: ia memakai REST `POST /api/public/tickets` (§7) karena membawa multipart. Skema publik hanya untuk pelacakan dan balasan.

**Larangan di `/graphql/public` (tidak ada sama sekali):**

- Field **SLA** (`slaResponseDueAt`, `slaResolutionDueAt`, `slaPaused`, kebijakan SLA).
- **Internal Note** / pesan dengan `isInternal = true`.
- Data internal pengguna: `users`, `auditLogs`, `dashboardStats`, daftar teknisi/Super Admin.
- **Daftar tiket umum** (`tickets` tanpa kode+kontak) — tidak ada cara menyapu seluruh tiket.
- Query apa pun pada `rooms` lengkap, `assets`, `assetLogs`, `slaPolicies`, `notifications`.
- **`fileTypes` dikecualikan dari larangan di atas** — ia hanya membaca **metadata statis** tipe file (ekstensi, MIME, batas ukuran) tanpa data tenant dan tanpa identitas apa pun **[ASUMSI — A30]**; karenanya tetap konsisten dengan daftar larangan ini.

**Proteksi:** rate limit ketat (§6), depth kecil, complexity rendah, tanpa introspeksi di produksi [ASUMSI], semua query publik wajib pasangan `code + contact` yang cocok, dan submit tamu memakai honeypot + kuota per identitas.

---

## 9. Pipeline GraphQL Code Generator

Sumber kebenaran tipe TypeScript adalah schema Lighthouse, diekstrak ke `schema.graphql`, lalu digenerate menjadi tipe TS yang dipakai Apollo Client.

```mermaid
flowchart LR
    A["graphql/schema.graphql<br/>(sumber kebenaran)"] --> B["graphql-codegen"]
    C["src/**/*.graphql<br/>(operasi/fragmen)"] --> B
    B --> D["src/graphql/types.ts<br/>(tipe TS typed)"]
    D --> E[Apollo Client<br/>@vue/apollo-composable]
    E --> F[Komponen Vue]
```

**Langkah konseptual:**

1. Ekstrak/validasi skema dari Lighthouse (`php artisan lighthouse:print-schema` atau setara) → `schema.graphql`.
2. Tulis operasi (query/mutation) sebagai berkas `.graphql` di `src/**/*.graphql`.
3. Jalankan `graphql-codegen` — membaca `schema.graphql` + dokumen operasi → menghasilkan TypeScript.
4. Hasil generate (`src/graphql/types.ts`) diimpor oleh composable Apollo dan komponen Vue; **jangan menyunting hasil generate secara manual**.
5. Jalankan **watch** saat development, dan sebagai tahap build produksi agar tipe selalu sinkron dengan skema.

**Tipe lookup vs enum (§2.3):** tipe lookup (`TicketStatus`, `Priority`, `Role`, `FileType`, dll.) **diekspor sebagai type biasa** — bukan union literal dan bukan enum TypeScript. Karena itu logika frontend membandingkan `code` terhadap konstanta, mis. `ticket.status.code === 'RESOLVED'` atau `user.role.code === 'SUPER_ADMIN'` (konstanta didefinisikan di `src/constants/codes.ts`; rujuk `docs/LOOKUP_REFERENCE.md` §5). Validasi keberadaan nilai dan `is_active` tetap sepenuhnya tugas backend (§3.1). Tidak ada enum TypeScript untuk pilihan domain; `TicketSource`, `TicketScheduleStatus`, dan `EscalationLevel` adalah tipe lookup.

**Komponen config (`codegen.ts` / `codegen.yml`) [ASUMSI]:**

| Bagian | Nilai |
| :--- | :--- |
| `schema` | `graphql/schema.graphql` |
| `documents` | `src/**/*.graphql` |
| `generates` | `src/graphql/types.ts` |
| `preset` | **`typescript-apollo`** (Vue/Apollo) — bukan `typescript-apollo-angular` |
| `plugins` | `typescript`, `typescript-operations` |
| `config` | `withCompositionFunctions: true` (untuk `@vue/apollo-composable`), naming camelCase sesuai §1 |

**[ASUMSI]** Pemakaian preset Vue/Apollo + `typescript-apollo` karena frontend memakai `@vue/apollo-composable`; alasan: menghasilkan hook `useQuery`/`useMutation` yang typed langsung. Detail nama preset final dikonfirmasi saat setup (lihat §10).

---

## 10. Pertanyaan Terbuka

Hal-hal yang **belum ditetapkan** dan perlu keputusan sebelum SDL final:

1. **Format penamaan mutation final** — apakah `startWork`/`pauseTicket` (verba, seperti di §4) atau pola `updateTicketStatus(ticketId, action)` yang seragam? Kontrak §4 memakai verba eksplisit agar transisi terbaca di PRD.
2. **REST vs GraphQL untuk OTP & submit tamu** — ✅ **Terjawab 2026-12-05:** OTP memakai REST (`/api/otp/*`) dan submit tamu memakai REST (`POST /api/public/tickets`); GraphQL publik hanya untuk pelacakan/balasan.
3. **Real-time:** ditetapkan memakai Reverb + Echo; GraphQL subscription tidak digunakan (keputusan D10 di `docs/STATUS.md`).
4. **Batasan angka** — depth/complexity/rate limit/ukuran file (§6, §7) masih default `[ASUMSI]` dan perlu kalibrasi lewat pengujian beban.
5. **Scoping antrean teknisi** — apakah `TECHNICIAN` boleh melihat seluruh tiket terbuka divisinya atau hanya `assignedTo = me` (§3.2).
6. **Status pembatalan pemohon** — `cancelTicket` memakai `CLOSED` (matriks PRD #22). Jika kelak ingin dibedakan dari auto-close, perlu kolom/alasan khusus — bukan status baru.
7. **Preset code generator** — nama preset Vue/Apollo pasti dan konfigurasi naming (§9).
8. **`publicTicket` vs `guestTicket`** — ✅ **Terjawab 2026-12-05:** dua operasi terpisah; keduanya menerima `code + contact` (verifikasi ringan) agar tidak menerima `id` sembarang.
9. **Snapshot SLA** — apakah perubahan `updateSlaPolicy` menghitung ulang tiket aktif atau hanya tiket baru (§4.2).

> **Catatan lookup:** keputusan konvensi `code`/tabel lookup (D10 dan A28–A30) dirujuk di `docs/LOOKUP_REFERENCE.md` §8; daftar `[ASUMSI]` terkonsolidasi di `docs/STATUS.md` §4.2 dan pertanyaan yang masih terbuka di §5.
