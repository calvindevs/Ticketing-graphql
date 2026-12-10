# Architecture — Enterprise School Helpdesk & Asset Ticketing System

> **Tujuan dokumen:** Menjelaskan *arsitektur target* sistem helpdesk & asset ticketing enterprise — jalur data, batas komponen, otorisasi, state machine, dan strategi optimasi — sebagai bab perancangan laporan Praktik Kerja Lapangan (PKL) dengan metode Incremental Development.
>
> **Scope:** Dokumen ini **tidak** mendefinisikan kebutuhan produk, skema tabel, kontrak GraphQL, maupun jadwal. Rujuk:
>
> | Dokumen | Peran |
> | :--- | :--- |
> | `docs/PRD.md` | Kebutuhan produk, matriks transisi status & matriks hak akses (§6), kriteria penerimaan (§7) |
> | `docs/DATABASE.md` | Skema tabel, index, foreign key |
> | `docs/API_SPEC.md` | Kontrak GraphQL detail (query/mutation/field) |
> | `docs/ROADMAP.md` | Jadwal inkremen, keputusan arsitektur binding (§0) |
> | `docs/UI_SPECIFICATION.md` | Design token & layout (sumber tunggal warna/ukuran) |
> | `docs/STATUS.md` | Kondisi kode terkini, keputusan final & asumsi |
>
> Penanda **[ASUMSI]** menandai default teknis yang dapat dikalibrasi, disertai alasan singkat dalam kurung; **seluruh asumsi produk A1–A30 sudah dikonfirmasi pengguna 2026-12-06** (`docs/STATUS.md` §4.2).

---

## 1. Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Client["Browser (SPA)"]
        Vue["Vue 3 + TypeScript<br/>Tailwind CSS"]
        Apollo["Apollo Client<br/>(@vue/apollo-composable)"]
        Echo["Laravel Echo<br/>(WebSocket client)"]
        Vue --> Apollo
        Vue --> Echo
    end

    subgraph Web["Laravel 12 (Backend)"]
        Lighthouse["Lighthouse<br/>(GraphQL server)"]
        Policy["Policy / Middleware<br/>(Otorisasi)"]
        Eloquent["Eloquent ORM"]
        RestUpload["REST: Upload Lampiran<br/>/api/attachments"]
        RestPdf["REST: Export PDF<br/>/api/tickets/{id}/export-pdf"]
        RestGuest["REST: Submit Tamu<br/>/api/public/tickets [ASUMSI]"]
        GuestGql["Endpoint Tamu<br/>/graphql/public"]
        Queue["Queue Worker<br/>driver: database [ASUMSI]"]
    end

    subgraph Realtime["Realtime Server"]
        Reverb["Laravel Reverb<br/>WebSocket server"]
    end

    subgraph Data["Data Layer"]
        MySQL[(MySQL)]
        Storage[("Storage Lampiran<br/>local private disk [ASUMSI]")]
        Jobs[("Tabel jobs / failed_jobs")]
    end

    subgraph Workers["Worker (proses terpisah)"]
        OtpMail["Email OTP"]
        Notif["Notifikasi Database + Broadcast"]
        PdfGen["Generate PDF (DomPDF)"]
    end

    Apollo -- "HTTPS: /graphql (sesi web)" --> Lighthouse
    Apollo -- "HTTPS: /graphql/public (tanpa sesi)" --> GuestGql
    Lighthouse --> Policy --> Eloquent --> MySQL

    Echo -- "WSS: channel privat ticket.{id}<br/>dan App.Models.User.{id}" --> Reverb
    Reverb --> Eloquent
    Eloquent -. "broadcast event" .-> Reverb

    Vue -- "HTTPS multipart (REST)" --> RestUpload --> Storage
    Vue -- "HTTPS (REST)" --> RestPdf --> PdfGen
    Vue -- "HTTPS multipart (REST, tamu tanpa sesi)" --> RestGuest --> Eloquent

    Lighthouse -.-> Jobs
    Queue --> Jobs
    Queue --> OtpMail
    Queue --> Notif
    Queue --> PdfGen
    OtpMail --> MySQL
```

**Prinsip:** GraphQL adalah pintu utama untuk *baca/tulis data*; REST hanya untuk hal yang tidak cocok di GraphQL (upload lampiran, export PDF, dan submit tiket tamu **[ASUMSI]** — multipart + rate limit per IP); WebSocket hanya untuk *event real-time*, bukan sumber data.

---

## 2. Tiga Jalur Transport

| Aspek | GraphQL / HTTPS | WebSocket / Reverb | REST / HTTPS |
| :--- | :--- | :--- | :--- |
| **Tujuan** | Query & mutation data terstruktur (tiket, chat, notifikasi, dashboard) | Event real-time: pesan chat, typing indicator, toast notifikasi, alert SLA | Upload lampiran, export PDF, dan submit tiket tamu — kasus yang butuh *binary stream* / multipart / rate limit per IP |
| **Library** | `nuwave/lighthouse`, Apollo Client | `laravel/reverb`, `laravel-echo` | Router Laravel (`routes/api.php`), `barryvdh/laravel-dompdf` [ASUMSI] |
| **Endpoint** | `/graphql` (internal, sesi `web`), `/graphql/public` (tamu) | Channel privat `ticket.{id}` dan `App.Models.User.{id}` | `POST /api/attachments`, `GET /api/tickets/{id}/export-pdf`, `POST /api/public/tickets` **[ASUMSI]** |

**Aturan "jangan dicampur":**

1. **PDF bukan lewat GraphQL** — response PDF adalah binary; dikirim lewat endpoint REST khusus yang dijaga policy sendiri.
2. **Daftar tiket bukan lewat REST** — filter, sorting, dan pagination tiket hanya lewat GraphQL agar kontrak tipe tetap satu sumber.
3. **WebSocket bukan sumber data** — event hanya memicu refetch lewat GraphQL; UI tidak pernah "membaca state" dari payload WebSocket.
4. **Upload lampiran bukan lewat GraphQL** — multipart/form-data ke REST; hasilkan URL yang kemudian dipakai sebagai field di mutation GraphQL.
5. **Submit tiket tamu lewat REST** (`POST /api/public/tickets`) — diputuskan 2026-12-05; alami untuk multipart (lampiran) + rate limit per IP. *Pelacakan* tamu tetap lewat GraphQL publik (`guestTicket`/`publicTicket`); tidak ada mutation `createPublicTicket`.

---

## 3. Struktur Repositori & Peta Penempatan Kode

### 3.1 Folder target

**`backend/`**

```
backend/
├── app/
│   ├── GraphQL/           # Resolvers & DTO (jika memakai class-based resolver Lighthouse)
│   ├── Models/            # Eloquent: User, Ticket, Message, Attachment, Room, Category, Asset, ...
│   ├── Policies/          # Policy otorisasi (TicketPolicy, MessagePolicy, ...)
│   ├── Events/            # Event broadcast (MessageCreated, TicketStatusChanged, ...)
│   ├── Notifications/     # Notifikasi database/broadcast (dan WebPush pada Increment 5)
│   ├── Jobs/              # Job queue: kirim OTP, generate PDF, dsb.
│   ├── Services/          # Domain service (state machine, SLA calculator)
│   └── Http/Controllers/  # Endpoint REST: upload lampiran, export PDF, gateway publik tamu
├── graphql/
│   ├── schema.graphql     # Kontrak skema (single source of truth)
│   └── queries|mutations/ # Dokumen .graphql per topik (dipakai Code Generator frontend)
├── routes/
│   ├── web.php  api.php  channels.php
├── database/migrations|seeders|factories/
└── config/                # lighthouse.php, reverb.php, broadcasting.php, queue, ...
```

**`frontend/`**

```
frontend/
├── src/
│   ├── apollo/            # Klien Apollo, link http, cache config
│   ├── echo/               # Koneksi Laravel Echo + channel subscription
│   ├── components/         # MetricCard, ChatBox, SlaCountdown, TimelineStatus, ...
│   ├── composables/        # useTicket(), useChat(), useRealtime(), ...
│   ├── pages/              # Halaman per role (dashboard, ticket list, detail, track, ...)
│   ├── router/             # vue-router + guard per role
│   ├── stores/             # Pinia (auth, UI, master data)
│   ├── graphql/            # Dokumen .graphql hasil generate / codegen output
│   └── types/              # Tipe TypeScript hasil GraphQL Code Generator
```

### 3.2 Peta penempatan

| Menambah… | Taruh di… |
| :--- | :--- |
| Query/mutation baru | `backend/graphql/schema.graphql` + dokumen `.graphql` terkait (lalu jalankan codegen) |
| Resolver kustom | `backend/app/GraphQL/` (atau field definisi langsung di skema bila memakai resolver bawaan) |
| Otorisasi data (baca/tulis) | `backend/app/Policies/` + directive `@can`/`@policy`/`@guard` di skema |
| Event broadcast real-time | `backend/app/Events/` + tipe channel di `ShouldBroadcast` |
| Otorisasi channel WebSocket | `backend/routes/channels.php` |
| Notifikasi (lonceng + toast) | `backend/app/Notifications/` (channel `database` + `broadcast`) |
| Background job (email OTP, PDF) | `backend/app/Jobs/` |
| Komponen Vue | `frontend/src/components/` (halaman → `pages/`) |
| State global | `frontend/src/stores/` (Pinia) |
| Tipe TypeScript hasil codegen | `frontend/src/types/` (hasil `graphql-codegen`, jangan diedit manual) |

---

## 4. Sequence Diagram: Login OTP Email

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant V as Form Login (Vue 3)
    participant B as Backend Laravel (Fortify)
    participant Q as Queue Worker
    participant M as Mail Server
    participant DB as MySQL

    U->>V: isi email + password
    V->>B: POST /login (JSON)
    B->>B: verifikasi kredensial (hash)
    alt kredensial tidak valid
        B-->>V: 422 validation error
    end
    B->>DB: simpan status "OTP required" untuk user
    B->>Q: dispatch job KirimOtpEmail
    Q->>M: kirim kode 6 digit (hashed di DB)
    Note over B,DB: Kode 6 digit angka, masa berlaku 5 menit,<br/>maksimal 5 percobaan, cooldown resend 60 detik [ASUMSI]
    B-->>V: tampilkan form verifikasi OTP
    U->>V: isi kode OTP
    V->>B: POST /otp/verify
    B->>DB: cocokkan hash + cek expired & percobaan
    alt kode sesuai
        B->>DB: buat sesi cookie Sanctum (guard web)
        B-->>V: sukses → redirect per role
        V->>V: redirect dashboard: super_admin / technician / requester
    else kode salah / kadaluarsa
        B-->>V: 422 + sisa percobaan / cooldown
    end
```

**Catatan limit:**

- Kode **6 digit angka**, berlaku **5 menit**, **maksimal 5 percobaan**, **cooldown resend 60 detik**, disimpan **hashed**, dikirim lewat **queue** — dikonfirmasi pengguna 2026-12-06 (A6).
- Sesi memakai **cookie/session Sanctum mode SPA** (keputusan 2026-11-24), bukan token bearer.
- **Verifikasi email adalah gerbang terpisah dari OTP login.** Pengguna boleh menyelesaikan login (password → OTP) meski email belum terverifikasi, tetapi policy `createTicket` menolak pembuatan tiket sampai tautan verifikasi email diklik. Karena OTP dikirim ke email, urutan pembangunan menempatkan verifikasi email **sebelum** OTP (`docs/ROADMAP.md` Inkremen 1C–1D).

---

## 5. Sequence Diagram: Chat Real-Time per Tiket

Satu ruang chat per tiket (`ticket.{id}`), tanpa tabel `conversations`. Flag `is_internal` membedakan pesan biasa dan **Internal Note** yang tersembunyi dari requester dan tamu.

```mermaid
sequenceDiagram
    actor A as Technician / Requester
    participant CB as ChatBox (Vue)
    participant G as GraphQL /graphql
    participant P as Policy & Eloquent
    participant DB as MySQL
    participant E as Event MessageCreated
    participant R as Reverb
    participant L as Listener Echo (recipient)

    A->>CB: ketik pesan (+ lampiran terlampir)
    CB->>G: mutation sendMessage(ticketId, body, isInternal, attachmentUrls)
    G->>P: cek partisipasi tiket (MessagePolicy)
    P->>DB: cek user termasuk participant ticket
    alt bukan partisipan
        P-->>CB: 403 FORBIDDEN
    end
    P->>DB: insert into messages (is_internal, ...)
    P->>E: broadcast MessageCreated to ticket.{id}
    E->>R: kirim event ke channel privat
    R->>L: MessageCreated(payload)
    L->>CB: tambah bubble pesan (tanpa refetch)
    R->>DB: (sinkron) penulisan notifikasi via queue
    Note over DB: Antrian queue → notifikasi database + broadcast<br/>ke App.Models.User.{id} untuk pelapor [ASUMSI]
```

**Rincian yang disisipkan:**

1. **Penanda `is_internal`** — field boolean pada `messages`; `MessagePolicy` menyaring isi payload: user non-partisipan atau requester tidak pernah menerima field `isInternal = true`. Internal Note tampil dengan label khusus di UI dan **tidak pernah** dikirim ke channel milik tamu.
2. **Lampiran** — diunggah lebih dulu lewat endpoint REST upload, hasilkan URL, lalu URL tersebut dikirim sebagai argumen mutation `sendMessage`. Objek lampiran dibuat oleh backend saat menyimpan pesan.
3. **Typing indicator** — via Echo *whisper* (`whisper('typing')`), tidak pernah menyimpan apa pun ke database.
4. **Read receipts** — penanda terbaca diperbarui lewat mutation GraphQL ringan; perubahan state-nya ikut dipancarkan ke channel `ticket.{id}`.
5. **Antrian notifikasi ke pelapor** — setelah pesan tersimpan, job queue menulis notifikasi ke tabel `notifications` (lonceng) dan me-broadcast toast ke `App.Models.User.{id}`.
6. **Tamu tidak memakai WebSocket** (tanpa sesi) — halaman Track melakukan polling ringan tiap **60 detik** **[ASUMSI]**.

---

## 6. Sequence Diagram: Alur Tiket Tamu (Submit → Receipt → Track)

```mermaid
sequenceDiagram
    actor G as Tamu (Orang Tua / pihak luar)
    participant P as Portal Publik (Vue)
    participant R as POST /api/public/tickets (REST)
    participant API as /graphql/public
    participant RL as Rate Limiter & Honeypot
    participant BE as Backend (Queue Worker)
    actor S as Super Admin
    participant DB as MySQL

    G->>P: isi form tiket publik (kategori, deskripsi, lampiran)
    P->>R: POST /api/public/tickets (multipart, tanpa sesi)
    R->>RL: cek rate limit per IP + honeypot
    Note over RL: 3 submit/jam dan 15/hari per IP<br/>1 tiket aktif per kategori per 24 jam per identitas siswa<br/>max 3 lampiran [ASUMSI]
    RL->>DB: insert tickets status PENDING_VERIFICATION<br/>+ kode tiket unik (disimpan hashed)
    DB-->>R: ticket id + kode tiket (plaintext sekali)
    R-->>P: Receipt: tampilkan kode tiket untuk disimpan
    G->>P: halaman Track: isi kode tiket + kontak
    P->>API: query guestTicket(code, contact)
    API->>DB: cocokkan hash kode
    API-->>P: status ringkas tiket
    P->>API: query publicTicket(id/code)
    API-->>P: timeline status sederhana + balasan terbatas
    Note over P,API: Tamu hanya melihat timeline dan balasan publik<br/>tanpa SLA, tanpa Internal Note

    loop Moderasi
        S->>DB: review tiket masuk
        alt ditandai spam
            S->>DB: status → REJECTED_SPAM
        else diverifikasi
            S->>DB: status → OPEN (triase)
        end
    end
```

**Alur kunci:**

- Submit internal (requester) maupun submit publik (tamu) sama-sama masuk `PENDING_VERIFICATION`.
- **Kode tiket unik** disimpan **hashed**; plaintext hanya ditampilkan sekali di halaman Receipt (dan bisa dikirim ulang via email/WhatsApp — di luar scope dokumen ini).
- Halaman Track **tanpa sesi**: akses dibuka hanya dengan kombinasi kode tiket + kontak yang cocok.
- Moderasi oleh `SUPER_ADMIN`: `PENDING_VERIFICATION` → `OPEN` (verifikasi) atau `REJECTED_SPAM` (tolak). Role `SUPERVISOR` tidak dipakai pada versi ini.

---

## 7. Pemisahan Akses Publik vs Internal

| Aspek | Internal (`/graphql`) | Publik (`/graphql/public`) |
| :--- | :--- | :--- |
| Sesi | Guard `web` (cookie Sanctum) wajib | Tanpa sesi sama sekali |
| Depth limit | 7 | 5 **[ASUMSI]** |
| Complexity limit | 250 | 100 **[ASUMSI]** |
| Rate limit | 60 req/menit | 10 req/menit per IP **[ASUMSI]** |
| Skema | Skema penuh | Skema terpisah/terpotong |

**Apa yang boleh diakses tamu** — hanya operasi miliknya sendiri dan dikunci oleh kode tiket:

- `POST /api/public/tickets` (submit tiket baru via REST, dijaga rate limit + honeypot) **[ASUMSI]**
- `guestTicket(code, contact)` (buka akses Track dengan kode tiket + kontak, lalu `publicTicket(id/code)` untuk detail lanjutan)
- Query detail/timeline tiket yang sudah diverifikasi aksesnya
- Balasan terbatas pada tiket miliknya (bila diizinkan spesifikasi)

Tidak ada query tiket-milik-orang-lain, tidak ada daftar pengguna, tidak ada laporan dashboard, tidak ada query yang menerima `id` sembarang.

**Mengapa SLA dan Internal Note tidak pernah bocor:**

1. **Endpoint terpisah** — tamu tidak pernah menyentuh endpoint internal, sehingga field yang hanya ada di skema internal (mis. `slaPolicy`, waktu respons/resolusi) tidak dapat dipanggil sama sekali.
2. **Root terbatas** — skema publik hanya mengekspos tipe/tiket milik tamu; resolver memverifikasi akses lewat kode tiket setiap request.
3. **`is_internal` difilter di policy** — pesan Internal Note tidak pernah di-resolve, tidak pernah masuk payload event, dan tidak pernah dikirim ke channel yang bisa diakses tamu (tamu sendiri tidak punya sesi WebSocket).
4. **Rate limit & complexity rendah** — membatasi upaya enumerasi massal lewat `id`.

---

## 8. Otorisasi — Tiga Permukaan, Semuanya Wajib

Setiap permukaan adalah **pertahanan terpisah**; keberhasilan cek di satu permukaan tidak dianggap berlaku di permukaan lain.

### 8.1 Permukaan 1 — GraphQL (Lighthouse + Policy)

- `@guard(with: ["web"])` untuk query/mutation yang butuh sesi.
- `@can` / `@policy` untuk cek aksi per-objek (mis. `@can(action: "update", model: "Ticket")`).
- Rule bisnis (role `SUPER_ADMIN`, `TECHNICIAN`, `REQUESTER`) diekspresikan di **Laravel Policy**, bukan di resolver.

### 8.2 Permukaan 2 — WebSocket (`routes/channels.php`)

```php
// Channel privat per tiket — hanya partisipan tiket
Broadcast::channel('ticket.{id}', ...);
// Channel notifikasi per pengguna — hanya pemilik akun
Broadcast::channel('App.Models.User.{id}', ...);
```

Channel publik/broadcast tanpa filter **tidak dipakai**; Reverb menolak subscribe yang gagal cek.

### 8.3 Permukaan 3 — Endpoint REST

| Endpoint | Otorisasi wajib |
| :--- | :--- |
| Upload lampiran | Sesi `web`/`auth:sanctum` + policy akses ke tiket/pesan terkait |
| Export PDF per tiket | Policy `view`/`export` atas tiket tersebut |
| Endpoint publik tamu | Rate limit + verifikasi kode tiket (tanpa sesi) |

Middleware default `api.php` **tidak cukup** — setiap endpoint REST wajib memanggil policy/authorize sendiri.

### 8.4 Checklist penambahan akses data baru

- [ ] Field/mutation baru didefinisikan di `graphql/schema.graphql` dengan directive `@guard`/`@can`/`@policy`
- [ ] Policy method ditambahkan di `app/Policies/`
- [ ] Bila data di-push real-time: channel di `routes/channels.php` diverifikasi ketat (hanya partisipan/pemilik)
- [ ] Bila ada endpoint REST baru: authorize eksplisit di controller/middleware
- [ ] Bila data untuk tamu: konfirmasi **tidak** masuk skema `/graphql`, dan tidak bocor via payload event
- [ ] Ditambahkan tes otorisasi (positif & negatif per role)

---

## 9. Penguatan State Machine di Server

Status tiket memakai 11 nilai pada tabel lookup `ticket_statuses` dengan kode UPPER_SNAKE_CASE dan foreign key `tickets.status_code` → `ticket_statuses.code`. Semua pilihan domain memakai tabel lookup; transisi divalidasi dari `status_transitions`.

- Validasi berada di **domain service backend** (mis. `TicketTransitionService`) yang dipanggil mutation GraphQL — **bukan** di tombol UI, dan bukan sekadar sembunyikan tombol di frontend.
- Setiap transisi memeriksa **kombinasi status asal → tujuan dan role pelaku**; transisi ilegal menghasilkan error GraphQL, bukan data yang tersimpan setengah jadi.
- Tombol UI hanyalah *refleksi* dari matriks: bila server menolak, UI menampilkan penolakan.
- **Matriks transisi lengkap dan definisi masing-masing status ada di `docs/PRD.md`** — dokumen ini sengaja tidak menyalinnya agar tidak tumpang tindih.

---

## 10. Strategi Optimasi Aplikasi

### 10.1 MySQL

- **Composite index** pada pola query dominan:
  - `tickets (status_code, priority_code, created_at)` — filter dashboard & daftar tiket.
  - `messages (ticket_id, created_at)` — ambil chat per tiket terbaru.
- **Eager loading `with()`** pada relasi yang pasti dirender (ticket → category, room, assignee) untuk menghindari N+1.
- **Batch loader Lighthouse** + directive `@with` pada field relasi yang sering diakses dalam daftar (mis. `User.tickets`) — N+1 di GraphQL tidak terlihat dari query count biasanya, jadi wajib diperiksa dengan debugbar/logs.
- **Audit log di tabel terpisah** (`audit_logs`), penulisan **via queue / `afterCommit`** agar tidak menambah beban transaksi utama. **Kebijakan retensi [ASUMSI]**: arsipkan/pangkas berkala (mis. > 12 bulan) lewat scheduled command.

### 10.2 GraphQL

- **Depth limit 7 & complexity 250** untuk internal; **depth 5 & complexity 100** untuk publik **[ASUMSI]** — mencegah query pemerasan (deep nesting / fragment berulang).
- **Pagination**: cursor (Relay) untuk daftar panjang (daftar tiket, riwayat pesan) agar stabil saat data terus bertambah; **offset** untuk dashboard (halaman kecil, stabil).
- **Skema publik/internal terpisah** (`/graphql` vs `/graphql/public`) — batas permukaan serangan dan kejelasan kontrak.
- **Upload lampiran via multipart REST terpisah** **[ASUMSI]** — GraphQL tidak menangani binary.
- **Caching response** bila perlu (master data/lookup kategori & room) pada level Apollo cache dan/atau HTTP cache; data operasional (tiket, chat) tidak di-cache agar selalu segar.

### 10.3 Real-Time & Background Jobs

- **Channel privat per tiket** `ticket.{id}` — bukan channel broadcast publik: hanya partisipan yang menerima event, sekaligus menjadi lapisan otorisasi.
- Notifikasi toast memakai channel privat `App.Models.User.{id}`.
- **Queue/Worker driver `database`** **[ASUMSI]** untuk: email OTP, penulisan notifikasi, dan generate PDF — pekerjaan berat tidak menahan request.
- **Scaling Reverb**: desain awal **satu server (single server)** **[ASUMSI]**; bila tumbuh, jalur eskalasi adalah Redis pub/sub sebagai broadcaster lalu klaster Reverb — di luar kebutuhan saat ini.

### 10.4 Frontend Vue 3

- **Route-level code splitting** (`defineAsyncComponent` / dynamic `import()` per halaman) — bundle awal tetap kecil.
- **Infinite scroll** untuk chat dan daftar tiket (dipadukan dengan cursor pagination).
- **Debouncing filter 300 ms** — mencegah request meledak saat mengetik.
- **Caching master data**: Apollo cache untuk hasil GraphQL + Pinia untuk state sesi/UI — hindari refetch yang tidak perlu.
- **Optimasi bundle**: tree-shaking Tailwind (purge konten), komponen kalender/chart dimuat lazy (FullCalendar & Chart.js cukup besar).

---

## 11. Design Tokens

Sumber tunggal: **`docs/UI_SPECIFICATION.md`** — tabel ini hanya ringkasan konsistensi.

| Token | Nilai | Peran |
| :--- | :--- | :--- |
| `slate-900` | `#0f172a` | Teks utama / sidebar gelap |
| `slate-100` | `#f1f5f9` | Background aplikasi |
| `white` | `#ffffff` | Permukaan kartu |
| `blue-600` | `#2563eb` | Aksen utama / aksi |
| `blue-500` | `#3b82f6` | Aksen sekunder |
| `sky-300` | `#93c5fd` | Border/hover ringan |
| `sky-100` | `#e0f2fe` | Background lembut / badge |

**Layout:** sidebar **240px** — radius `rounded-2xl` untuk kartu, `rounded-xl` untuk tombol — rasio halaman detail tiket ± **65% chat : 35% panel** informasi.

**Kebijakan pemakaian (D30, 2026-12-10):** tujuh token di atas adalah lapisan brand wajib untuk sidebar, kanvas, kartu, dan CTA; hex-nya tidak boleh diganti. Palette default Tailwind **aktif** dan dipakai untuk status, feedback (termasuk pesan error form), dan aksen sekunder - aturan rincinya di `docs/UI_SPECIFICATION.md` §1.3.

---

## 12. Konvensi & Keputusan Terbuka

### 12.1 Konvensi penting

1. **Skema GraphQL adalah kontrak** — perubahan kontrak harus lewat `graphql/schema.graphql` dan didokumentasikan; frontend memakai tipe hasil GraphQL Code Generator, bukan tipe tulis-tangan.
2. **Transisi state di domain service backend** — bukan di komponen UI; server selalu menjadi penentu akhir.
3. **Jangan percaya client** — semua input divalidasi ulang di server (role, rate limit, milik/tidaknya objek).
4. **PDF hanya lewat REST** — tidak pernah lewat GraphQL.
5. **Dokumen `docs/` sinkron dengan kode** — setiap perubahan perilaku memperbarui dokumen terkait di *commit* yang sama.

### 12.2 Keputusan yang Sudah Final (rujuk `docs/STATUS.md`)

- Tabel `conversations` **dihapus** (chat 1 ruang per tiket); `ticket_milestones` **tidak dimigrasikan** pada versi ini dan datanya diarsipkan (`docs/DATABASE.md` §7 Q2).
- Endpoint submit tamu **diputuskan** memakai REST `POST /api/public/tickets` (2026-12-05); tidak ada mutation GraphQL `createPublicTicket`.
- Driver queue: **`database`** (D19); Redis = future work.
- Retensi `audit_logs`: arsip baris **> 1 tahun** (D19).
- Storage lampiran: **disk lokal privat + signed URL** (D19); S3-compatible = future work.
- SLA: angka default D18, kalender **24/7** (`working_hours_only = false`), auto-close 72 jam.
- `SlaCountdown` **tidak** ditampilkan ke `REQUESTER` (D24); `fileTypes` tersedia di skema publik.

> **Catatan:** penanda **[ASUMSI]** yang tersisa menandai default teknis yang dapat dikalibrasi (parameter OTP, polling tamu, rate limit, depth/complexity, dsb.); **seluruh asumsi produk A1–A30 sudah dikonfirmasi pengguna 2026-12-06**.
