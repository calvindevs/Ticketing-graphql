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

> **Catatan:** pada saat dokumen ini ditulis, `docs/PRD.md`, `docs/ARCHITECTURE.md`, dan `docs/DATABASE.md` belum tersedia di repo (hanya arsip di `docs/archive/`). Rujukan tetap dipertahankan sebagai kontrak tujuan dan wajib disesuaikan begitu file final ada.

---

## 1. Prinsip Kontrak

1. **GraphQL adalah satu-satunya jalur baca/tulis data internal.** Seluruh query dan mutation aplikasi (dashboard, tiket, chat, jadwal, CSAT, notifikasi) berjalan lewat Lighthouse di endpoint GraphQL. Pengecualian hanya untuk hal yang membutuhkan perilaku HTTP non-JSON: autentikasi sesi, upload binary, dan ekspor PDF (lihat §7).
2. **Dua endpoint terpisah, dua skema terpisah.**

   | Endpoint | Middleware | Pengguna | Skema |
   | :--- | :--- | :--- | :--- |
   | `POST /graphql` | `web` (cookie session + CSRF) | 4 role internal | Skema internal penuh |
   | `POST /graphql/public` | tanpa sesi | Tamu publik | Skema publik terbatas (§8) |

   Skema publik **bukan** subset yang difilter per-resolver, melainkan berkas skema terpisah sehingga tidak ada field internal yang bocor lewat introspeksi.
3. **Autentikasi berbasis cookie session (Sanctum), bukan `Authorization: Bearer`.** Frontend memakai Apollo Client dengan `credentials: 'include'`. Alur login: `POST /login` (Fortify) → password benar → **verifikasi OTP email 2 langkah** (`requestOtp` → `verifyOtp`, lihat §4) → sesi aktif → semua request GraphQL berikutnya otomatis terotentikasi. Tidak ada token yang disimpan di localStorage.
4. **Real-time bukan bagian dari kontrak GraphQL.** Chat, indikator *typing*, notifikasi, dan perubahan status disampaikan melalui **broadcasting (Laravel Reverb + Laravel Echo)**. **GraphQL subscription tidak dipakai** [ASUMSI — Reverb dipakai langsung via Echo; alasan: satu jalur real-time saja, menghindari duplikasi channel auth antara Lighthouse dan Reverb].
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
| `User` | `id`, `name`, `email`, `role`, `avatarUrl`, `division`, `isActive`, `createdAt` | `role` memakai enum `UserRole`. Data password/OTP tidak pernah diekspos. |
| `Room` | `id`, `code`, `name`, `building`, `floor`, `isActive` | Ruang kelas/lab yang jadi lokasi tiket. |
| `Category` | `id`, `code`, `name`, `description`, `slaPolicy`, `isActive` | Kategori tiket; terhubung ke `SlaPolicy`. |
| `Asset` | `id`, `code`, `name`, `category`, `room`, `condition`, `serialNumber`, `purchaseDate`, `warrantyUntil`, `status` | Aset/inventaris sekolah. |
| `AssetLog` | `id`, `asset`, `action`, `user`, `ticket`, `description`, `createdAt` | Riwayat perawatan/audit aset. |
| `SlaPolicy` | `id`, `priority`, `responseMinutes`, `resolutionMinutes`, `workingHoursOnly`, `isActive` | Batas response/resolution per prioritas (lihat §6). |
| `Ticket` | lihat §2.2 | Tipe sentral. |
| `TicketSchedule` | `id`, `ticket`, `technician`, `startAt`, `endAt`, `notes`, `createdBy` | Jadwal kunjungan/pengerjaan teknisi. |
| `KbmSlot` | `id`, `room`, `dayOfWeek`, `startTime`, `endTime`, `subject`, `teacher` | Jam KBM — dipakai untuk validasi bentrok jadwal. |
| `Message` | `id`, `ticket`, `sender`, `body`, `isInternal`, `attachments`, `readAt`, `createdAt` | Satu ruang percakapan per tiket; `isInternal` = Internal Note. |
| `Attachment` | `id`, `filename`, `mimeType`, `size`, `url`, `uploader`, `ticket`, `createdAt` | Dihasilkan oleh upload REST (§7), dirujuk via `attachmentIds`. |
| `Notification` | `id`, `user`, `type`, `title`, `body`, `data`, `readAt`, `createdAt` | Notifikasi in-app; juga dibroadcast. |
| `AuditLog` | `id`, `action`, `actor`, `subjectType`, `subjectId`, `before`, `after`, `ipAddress`, `createdAt` | Ditulis otomatis oleh backend; hanya dibaca via query. |
| `DashboardStats` | `totalTickets`, `byStatus`, `byPriority`, `avgFirstResponse`, `avgResolution`, `slaCompliance`, `csatAverage`, `openByTechnician`, `trend` | Agregat untuk dashboard per role. |
| `PaginatedTicket` | `edges { cursor, node: Ticket }`, `pageInfo`, `totalCount` | Wrapper cursor untuk daftar tiket. |

### 2.2 Tipe `Ticket`

| Kelompok | Field |
| :--- | :--- |
| Identitas | `id`, `ticketNumber`, `source`, `subject`, `description` |
| Klasifikasi | `status`, `priority`, `category`, `room`, `asset` |
| Penugasan | `assignedTo`, `verifiedBy`, `reporter` (User internal), `guestName`, `guestContact`, `guestIdentity` (hanya untuk tiket `source = GUEST`; tidak diekspos ke skema publik selain field yang diperlukan halaman Track) |
| SLA | `slaResponseDueAt`, `slaResolutionDueAt`, `slaPaused`, `slaPausedReason`, `slaResponseMet`, `slaResolutionMet` |
| Isi | `messages` (termasuk flag `isInternal`), `attachments`, `schedules`, `statusHistory` |
| Penutupan & kualitas | `resolutionNotes`, `resolvedAt`, `closedAt`, `closedReason`, `csatRating`, `csatComment`, `csatSubmittedAt` |
| Waktu | `createdAt`, `updatedAt` |

### 2.3 Enum

| Enum | Nilai |
| :--- | :--- |
| `UserRole` | `super_admin`, `supervisor`, `technician`, `requester` |
| `TicketStatus` (11) | `pending_verification`, `open`, `assigned`, `scheduled`, `in_progress`, `pending`, `escalated`, `resolved`, `closed`, `reopened`, `rejected_spam` |
| `TicketPriority` (4) | `low`, `medium`, `high`, `critical` |
| `TicketSource` [ASUMSI] | `INTERNAL`, `GUEST` — membedakan tiket user login vs tamu publik; asal: field wajib untuk memisahkan jalur moderasi tamu. |
| `EscalationLevel` [ASUMSI] | `L1` (teknisi → supervisor), `L2` (supervisor → super admin) — mengikuti matriks eskalasi. |
| `CsatRating` [ASUMSI] | `1`–`5` — skala numerik; asal: standar CSAT umum, keputusan akhir di PRD. |

---

## 3. Query per Role

**Keterangan kolom:** ✅ = berhak, ❌ = tidak berhak, ⚠️ = berhak terbatas (lihat catatan).

| Query | super_admin | supervisor | technician | requester | Tamu |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `me` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `tickets(search,status,priority,category,room,dateFrom,dateTo,first,after)` | ✅ | ✅ | ⚠️ | ⚠️ | ❌ |
| `ticket(id)` | ✅ | ✅ | ⚠️ | ⚠️ | ❌ |
| `rooms` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `categories` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `assets` | ✅ | ✅ | ✅ | ⚠️ | ❌ |
| `assetLogs(assetId)` | ✅ | ✅ | ⚠️ | ❌ | ❌ |
| `slaPolicies` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `dashboardStats(range)` | ✅ | ✅ | ⚠️ | ⚠️ | ❌ |
| `auditLogs(action,actor,dateFrom,dateTo,first,after)` | ✅ | ❌ | ❌ | ❌ | ❌ |
| `technicianSchedules(date)` / `calendarSlots` | ✅ | ✅ | ⚠️ | ❌ | ❌ |
| `notifications(first,after)` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `users(role,search)` | ✅ | ⚠️ | ❌ | ❌ | ❌ |
| `guestTicket(code,contact)` — publik | — | — | — | — | ✅ |
| `publicTicket(id/code)` — publik | — | — | — | — | ✅ |

### 3.1 Penjelasan query penting

- **`me`** — mengembalikan identitas & `role` pengguna yang sedang login. Menjadi dasar penentuan menu/redirect di frontend. Tanpa sesi → `UNAUTHENTICATED`.
- **`tickets(...)`** — daftar tiket dengan filter gabungan (AND). `search` mencari di `ticketNumber`, `subject`, `description`. Mengembalikan `PaginatedTicket` (cursor).
- **`ticket(id)`** — detail satu tiket: SLA, jadwal, lampiran, dan `messages`. Field `messages` hanya menyertakan Internal Note bila pemeriksaan `isInternal` lolos (§3.2).
- **`rooms`, `categories`** — master data untuk form filter & form pembuatan tiket; tersedia untuk semua role internal.
- **`assets`** — daftar aset; requester hanya melihat aset yang relevan (terkait tiket miliknya) [ASUMSI — alasan: mencegah pembocoran inventaris lengkap ke seluruh staf].
- **`assetLogs(assetId)`** — riwayat aset; teknisi terbatas pada aset yang pernah/sedang ditangani.
- **`slaPolicies`** — konfigurasi SLA (dipakai supervisor saat menetapkan prioritas dan teknisi untuk melihat tenggat).
- **`dashboardStats(range)`** — agregat per role: super_admin & supervisor melihat seluruh sekolah; technician hanya tiket yang ditugaskan; requester hanya tiket miliknya.
- **`auditLogs(...)`** — khusus **super_admin**; filter `action`, `actor`, rentang tanggal, cursor pagination.
- **`technicianSchedules(date)`** — jadwal teknisi per tanggal; supervisor melihat seluruh teknisi, technician hanya jadwalnya sendiri. `calendarSlots` mengembalikan slot terpakai + `KbmSlot` untuk mendeteksi bentrok.
- **`notifications`** — notifikasi milik pengguna login (scoped by session, bukan argumen user id).
- **`users(role,search)`** — daftar pengguna untuk manajemen role; supervisor hanya dapat melihat (terbatas pada daftar teknisi) [ASUMSI], super_admin penuh.
- **`guestTicket(code,contact)`** — publik; memverifikasi `code` + `contact` (email/telepon) dan mengembalikan **status ringkas** tiket tamu (§8).
- **`publicTicket(id/code)`** — publik; setelah verifikasi, mengembalikan riwayat status ringkas & balasan publik untuk halaman Track [ASUMSI — dipisah dari `guestTicket` agar detail lanjutan tidak perlu kontak berulang dalam satu sesi track].

### 3.2 Scoping per role (aturan wajib)

| Role | Scoping `tickets` / `ticket` |
| :--- | :--- |
| `requester` | Hanya tiket yang ia laporkan (`reporter = me`) atau milik identitas tamu yang ia kuasai. |
| `technician` | Hanya tiket yang ditugaskan kepadanya (`assignedTo = me`) **atau** berstatus terbuka yang masuk antrean divisinya [ASUMSI — alasan: teknisi perlu melihat antrean sebelum assign; dapat dibatasi hanya `assignedTo` bila PRD menetapkan begitu]. |
| `supervisor` | Seluruh tiket, termasuk antrean triase dan tiket yang di-escalate kepadanya. |
| `super_admin` | Seluruh tiket + seluruh audit log + seluruh pengguna. |
| Tamu | Bukan lewat skema internal sama sekali; hanya `guestTicket` / `publicTicket` (§8). |

Pelanggaran scoping dikembalikan sebagai `NOT_FOUND` (bukan `FORBIDDEN`) untuk menghindari konfirmasi keberadaan data [ASUMSI — alasan: praktik keamanan standar untuk IDOR].

---

## 4. Mutation per Role

Kolom **Status** menunjukkan transisi lifecycle yang dipicu (rujuk matriks di `docs/PRD.md`). Tanda `[ASUMSI]` menandai keputusan yang belum ditetapkan pengguna.

### 4.1 Auth / OTP

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `requestOtp(email: String!): OtpChallenge` | Publik (belum sesi) | Mengirim kode OTP 6 digit (5 menit, maks 5 percobaan, cooldown resend 60 detik, kode di-hash) ke email. Rate limit per IP. |
| `verifyOtp(email: String!, code: String!): Me` | Publik (belum sesi) | Berhasil → sesi aktif (cookie), kembalikan `me`. Gagal → counter percobaan. |

**[ASUMSI]** OTP dipakai sebagai langkah kedua **setelah** password benar (bukan pengganti password), sesuai kanonikal: *password → kode OTP → sesi*. **[ASUMSI]** Kedua langkah tersedia sebagai mutation GraphQL; bila ternyata dipilih jalur REST (sebagaimana `POST /login`), keduanya pindah ke `POST /api/otp/*` dan bagian ini direvisi — konsistensi dipilih di §1. Login/logout password tetap REST (Fortify, §7).

### 4.2 Master data — `super_admin`

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `createRoom(input: CreateRoomInput!)` / `updateRoom(id, input)` / `deleteRoom(id)` | super_admin | `deleteRoom` bersifat soft-delete bila masih dirujuk tiket. |
| `createCategory(input)` / `updateCategory(id, input)` | super_admin | Ikut mengatur `slaPolicy` kategori. |
| `createAsset(input)` / `updateAsset(id, input)` | super_admin | Menulis `AssetLog` otomatis. |
| `updateSlaPolicy(id, input)` | super_admin | Mengubah response/resolution target; tiket aktif memakai snapshot [ASUMSI]. |
| `createUser(input)` / `updateUserRole(id, role)` | super_admin | Manajemen role 4 tingkat; `updateUserRole` mencatat `AuditLog`. |

### 4.3 Tiket — `requester`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `createTicket(input: CreateTicketInput!): Ticket` | requester (role internal) | — → `pending_verification` |
| `cancelTicket(ticketId: ID!, reason: String!)` | requester (pemilik tiket) | `pending_verification` / `open` / `assigned` → **`closed`** (dibatalkan pemohon, dengan alasan) — matriks transisi #22 di `docs/PRD.md` §4.3.2, sebelum pengerjaan dimulai. |

Submit tamu **tidak** memakai mutation ini — lihat §7 (`POST /api/public/tickets`) [ASUMSI].

### 4.4 Triase & penugasan — `supervisor`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `verifyTicket(ticketId: ID!): Ticket` | supervisor, super_admin | `pending_verification` → `open` |
| `rejectTicketAsSpam(ticketId: ID!, reason: String!): Ticket` | supervisor, super_admin | `pending_verification` → `rejected_spam` |
| `assignTicket(ticketId: ID!, technicianId: ID!): Ticket` | supervisor, super_admin | `open` → `assigned` |
| `reassignTicket(ticketId: ID!, technicianId: ID!, reason: String!): Ticket` | supervisor, super_admin | `assigned`/`in_progress` → `assigned` (audit wajib) |
| `setPriority(ticketId: ID!, priority: TicketPriority!): Ticket` | supervisor, super_admin | Menghitung ulang `slaResponseDueAt`/`slaResolutionDueAt` |
| `scheduleTicket(ticketId: ID!, startAt: DateTime!, endAt: DateTime!): Ticket` | supervisor, super_admin, technician | `assigned` → `scheduled`. **Beda dengan** `createTicketSchedule` (§4.7): ini memicu transisi status; yang itu hanya menambah baris jadwal. |

### 4.5 Eksekusi — `technician`

| Signature | Role | Status asal → tujuan |
| :--- | :--- | :--- |
| `startWork(ticketId: ID!): Ticket` | technician (tertugasi), supervisor | `assigned`/`scheduled` → `in_progress` |
| `pauseTicket(ticketId: ID!, reason: String!): Ticket` | technician (tertugasi) | `in_progress` → `pending` (**SLA pause**) |
| `resumeTicket(ticketId: ID!): Ticket` | technician (tertugasi), supervisor | `pending` → `in_progress` (**SLA resume**) |
| `escalateTicket(ticketId: ID!, level: EscalationLevel!, reason: String!): Ticket` | technician (L1), supervisor (L2) | → `escalated` (L1 teknisi→supervisor, L2 supervisor→super admin) |
| `resolveTicket(ticketId: ID!, resolutionNotes: String!): Ticket` | technician (tertugasi), supervisor | `in_progress` → `resolved` |
| `reopenTicket(ticketId: ID!, reason: String!): Ticket` | requester (pemilik), supervisor, super_admin | `resolved`/`closed` → `reopened` |
| `closeTicket(ticketId: ID!): Ticket` | supervisor, super_admin | `resolved`/`reopened` → `closed`. Auto-close 72 jam setelah `resolved` dijalankan **job sistem**, bukan mutation manual. |

### 4.6 Chat & internal note — partisipan tiket

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `sendMessage(ticketId: ID!, body: String!, attachmentIds: [ID!], isInternal: Boolean = false): Message` | requester, technician, supervisor, super_admin (wajib partisipan tiket) | `isInternal: true` **hanya** technician & supervisor [ASUMSI]; ke requester/tamu `isInternal` selalu dipaksa `false`/ditolak. Maks 5 file/pesan, total ≤50 MB/tiket. |
| `markTicketMessagesRead(ticketId: ID!): Ticket` | partisipan tiket | Menandai pesan masuk terbaca; memicu event `MessagesRead`. |

### 4.7 Moderasi tamu & jadwal

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `replyToGuest(ticketId: ID!, body: String!): Message` | supervisor, super_admin | Balasan resmi ke tamu; pesan selalu publik (`isInternal = false`). Verifikasi/penolakan tamu ditangani `verifyTicket`/`rejectTicketAsSpam` (§4.4). |
| `createTicketSchedule(ticketId, technicianId, startAt, endAt, notes)` | supervisor, super_admin | Validasi: tidak boleh bentrok dengan `TicketSchedule` teknisi lain **dan** dengan `KbmSlot` ruangan pada rentang tersebut. |
| `updateTicketSchedule(id, input)` / `deleteTicketSchedule(id)` | supervisor, super_admin (pembuat) | Validasi bentrok yang sama saat `update`. |

### 4.8 CSAT, notifikasi, audit

| Signature | Role | Catatan |
| :--- | :--- | :--- |
| `submitCsat(ticketId: ID!, rating: Int!, comment: String)` | requester (pemilik) | Hanya status `resolved` **dan** sekali per tiket. |
| `markNotificationAsRead(id: ID!)` | pemilik notifikasi | |
| `markAllNotificationsAsRead()` | semua role internal | |
| *(tidak ada mutation audit)* | — | **Audit trail ditulis otomatis oleh backend** pada mutation sensitif (assign, priority, role change, resolve, close); dibaca hanya lewat `auditLogs` (super_admin). |

**Jumlah mutation kontrak: 36** (2 auth/OTP, 10 master data, 2 tiket requester, 6 triase, 7 eksekusi, 2 chat, 1 moderasi tamu, 3 jadwal, 1 CSAT, 2 notifikasi, 0 audit manual).

---

## 5. Event Broadcasting (Bukan GraphQL Subscription)

Transport: **Laravel Reverb** + **Laravel Echo** di frontend. Channel ditentukan di `routes/channels.php`; otorisasi channel adalah lapisan kedua setelah filter payload.

| Event | Channel | Penerima | Payload ringkas |
| :--- | :--- | :--- | :--- |
| `MessageCreated` | `ticket.{id}` | Partisipan tiket (requester/teknisi/supervisor) | `messageId`, `ticketId`, `sender{id,name,role}`, `body`, `attachments`, `isInternal`, `createdAt` |
| `MessageTyping` | `ticket.{id}` | Partisipan tiket | `ticketId`, `user{id,name}`, `isTyping`. **[ASUMSI]** *whisper* client-side (Echo `.whisper()`), tidak disimpan di server |
| `TicketStatusChanged` | `ticket.{id}` | Partisipan tiket | `ticketId`, `from`, `to`, `actor{id,name,role}`, `reason`, `slaPaused`, `changedAt` |
| `TicketAssigned` | `ticket.{id}` + `App.Models.User.{id}` | Partisipan tiket & teknisi yang ditugasi | `ticketId`, `technician{id,name}`, `assignedBy` |
| `TicketSlaWarning` | `ticket.{id}` | supervisor, teknisi tertugasi | `ticketId`, `type` (`RESPONSE_BREACH_SOON`/`RESOLUTION_BREACH_SOON`/`BREACHED`), `dueAt`, `minutesLeft` |
| `NotificationCreated` | `App.Models.User.{id}` | Hanya pemilik user | `notificationId`, `type`, `title`, `body`, `data`, `createdAt` |
| `MessagesRead` | `ticket.{id}` | Partisipan tiket | `ticketId`, `readerId`, `lastReadAt` |

**Aturan Internal Note saat broadcast (wajib):** payload yang mengandung pesan `isInternal = true` **tidak pernah** dikirim ke channel untuk penerima `requester`/tamu. Penerapannya dua lapis: (a) filter payload/event di sisi broadcast, dan (b) authorization channel `ticket.{id}` yang menolak sesi tanpa role berhak. Channel `App.Models.User.{id}` selalu terbatas pada `auth()->id()` yang cocok.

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
- `sendMessage.body` maks 4000 karakter; `createTicket.subject` maks 200; `description` maks 5000 [ASUMSI].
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

**Endpoint REST beserta otorisasi:**

| Endpoint | Method | Otorisasi | Fungsi |
| :--- | :--- | :--- | :--- |
| `/login` | POST | Publik | Login Fortify (password) — langkah pertama OTP. |
| `/logout` | POST | Sesi internal | Mengakhiri sesi. |
| `/sanctum/csrf-cookie` | GET | Publik | Mendapatkan cookie CSRF sebelum request pertama. |
| `/api/attachments` | POST | Sesi internal **atau** sesi track tamu [ASUMSI] | Upload multipart, mengembalikan `attachmentId`/URL. |
| `/api/tickets/{id}/export-pdf` | GET | Sesi internal, sesuai scoping role | Ekspor PDF via `barryvdh/laravel-dompdf`. **PDF tidak pernah lewat GraphQL** — responsnya `application/pdf`, bukan JSON. |
| `/api/public/tickets` | POST | Publik + rate limit + honeypot | Submit tiket tamu. **[ASUMSI]** dipilih jalur REST (bukan mutation GraphQL); alasan: alami untuk multipart (lampiran) dan rate-limit per IP, serta konsisten dengan pemisahan jalur publik. Alternatif mutation `createGuestTicket` tetap terbuka sebagai pertanyaan terbuka (§10). |
| `/api/public/tickets/{code}` | GET | Publik + verifikasi kontak | Track cepat; **alternatif** dari query GraphQL `guestTicket` — salah satu dipakai dan dikunci agar tidak dobel [ASUMSI]. |

---

## 8. Pemisahan Skema Publik vs Internal

Endpoint `POST /graphql/public` memakai **berkas skema terpisah** sehingga tidak ada field internal yang dapat diintropresi.

**Operasi yang tersedia di `/graphql/public`:**

| Operasi | Jenis | Fungsi |
| :--- | :--- | :--- |
| `submitGuestTicket(input: GuestTicketInput!)` | Mutation | Submit tiket tamu (nama, kontak, kategori, ruang, deskripsi, maks 3 lampiran). **[ASUMSI]** bila jalur REST (§7) yang dikunci, operasi ini gugur dan hanya REST yang dipakai. |
| `guestTicket(code: String!, contact: String!)` | Query | Verifikasi kode tiket + kontak; status ringkas (status, prioritas, ticketNumber, estimatedResponseAt, riwayat status terakhir). |
| `publicTicket(id/code)` | Query | Detail lanjutan halaman Track: balasan publik teknisi, riwayat status, lampiran yang boleh diunduh publik [ASUMSI]. |
| `replyToGuestTicket(code, contact, body)` | Mutation | Balasan singkat tamu ke tiketnya (memicu moderasi) [ASUMSI]. |
| `publicCategories` | Query | Daftar kategori untuk form submit tamu (nama saja). [ASUMSI] |

**Larangan di `/graphql/public` (tidak ada sama sekali):**

- Field **SLA** (`slaResponseDueAt`, `slaResolutionDueAt`, `slaPaused`, kebijakan SLA).
- **Internal Note** / pesan dengan `isInternal = true`.
- Data internal pengguna: `users`, `auditLogs`, `dashboardStats`, daftar teknisi/supervisor.
- **Daftar tiket umum** (`tickets` tanpa kode+kontak) — tidak ada cara menyapu seluruh tiket.
- Query apa pun pada `rooms` lengkap, `assets`, `assetLogs`, `slaPolicies`, `notifications`.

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
2. **REST vs GraphQL untuk OTP & submit tamu** — §7 memilih REST untuk submit tamu dan §4 memilih mutation untuk OTP; keduanya ditandai `[ASUMSI]` dan wajib dipastikan satu jalur yang konsisten.
3. **Kebutuhan GraphQL subscription** — secara kanonikal **tidak dipakai** (Reverb langsung via Echo); perlu dipastikan apakah ada kasus yang justru lebih rapi dengan subscription.
4. **Batasan angka** — depth/complexity/rate limit/ukuran file (§6, §7) masih default `[ASUMSI]` dan perlu kalibrasi lewat pengujian beban.
5. **Scoping antrean teknisi** — apakah `technician` boleh melihat seluruh tiket terbuka divisinya atau hanya `assignedTo = me` (§3.2).
6. **Status pembatalan pemohon** — `cancelTicket` memakai `closed` (matriks PRD #22). Jika kelak ingin dibedakan dari auto-close, perlu kolom/alasan khusus — bukan status baru.
7. **Preset code generator** — nama preset Vue/Apollo pasti dan konfigurasi naming (§9).
8. **`publicTicket` vs `guestTicket`** — apakah keduanya operasi terpisah atau satu operasi dengan dua mode (§3.1, §8).
9. **Snapshot SLA** — apakah perubahan `updateSlaPolicy` menghitung ulang tiket aktif atau hanya tiket baru (§4.2).
