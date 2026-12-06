# Product Requirements Document (PRD) — Enterprise School Helpdesk & Asset Ticketing System

| Metadata | Detail |
| :--- | :--- |
| **Nama Produk** | Enterprise School Helpdesk & Asset Ticketing System |
| **Konteks** | Studi kasus arsitektur kompleks untuk laporan akhir Praktik Kerja Lapangan (PKL), metode pengembangan **Incremental Development** |
| **Versi Dokumen** | 2.1 (migrasi dari sistem ticketing sederhana — versi 1 diarsipkan di `docs/archive/PRD-v1-sistem-tiket-sederhana.md`) |
| **Status** | Ready for Development |
| **Tech Stack** | Laravel 12, GraphQL (Lighthouse), MySQL, Laravel Sanctum + OTP email, Queue/Worker; Laravel Reverb + Laravel Echo; Vue 3 + TypeScript, Tailwind CSS, Apollo Client, GraphQL Code Generator |
| **Dokumen terkait** | `docs/ARCHITECTURE.md` (arsitektur & sequence diagram), `docs/DATABASE.md` (ERD), `docs/API_SPEC.md` (kontrak GraphQL), `docs/UI_SPECIFICATION.md` (UI), `docs/ROADMAP.md` (5 inkremen), `docs/STATUS.md` (progres, daftar `[ASUMSI]`, keputusan) |

> **Aturan pemakaian dokumen ini:** setiap topik hanya dimiliki satu file (prinsip anti-tumpang tindih). PRD memiliki aturan bisnis, role, lifecycle, SLA, parameter teknis, dan matriks hak akses. Dokumen lain merujuk ke sini dan tidak menyalin ulang.

---

## 1. Latar Belakang & Tujuan Produk

### 1.1 Masalah yang Diselesaikan

Sistem ticketing lama (3 role: User/Admin/Agent) hanya menutup alur pelaporan–penugasan–penyelesaian sederhana. Kebutuhan nyata sebuah sekolah jauh lebih kompleks:

* Penanganan kendala tersebar antara **Tim IT Support** dan **Sarpras** dengan triase yang belum terstruktur, sehingga SLA tidak terukur dan tiket saling menumpuk.
* Tidak ada pemisahan wewenang: satu "Admin" memegang triase, penugasan, verifikasi, sekaligus pengaturan sistem.
* Orang tua / pihak luar **tidak punya kanal resmi** untuk melapor, sehingga pengaduan masuk lewat kanal tidak terkontrol dan rawan iseng/spam yang mengganggu antrean teknisi.
* Tidak ada pengukuran performa layanan (response/resolution time), riwayat aset, maupun jejak audit untuk pertanggungjawaban.

### 1.2 Tujuan Utama

Membangun aplikasi *helpdesk & asset ticketing* berbasis web yang:

1. Melayani **3 role internal** (login + verifikasi OTP email) dan **Public Guest Portal** tanpa akun.
2. Menerapkan **siklus tiket enterprise** dengan SLA per prioritas, eskalasi, dan moderasi spam.
3. Menyediakan **komunikasi real-time per tiket** (chat + Internal Note) via WebSocket privat.
4. Mengelola **aset & ruangan** beserta riwayat kerusakan, **audit trail** komprehensif, **penjadwalan** pengerjaan, **analitik**, dan **export PDF**.

### 1.3 Model Pengembangan

Proyek dikembangkan dengan **Incremental Development** dalam 5 inkremen (detail, jam, dan Definition of Done di `docs/ROADMAP.md`). Setiap inkremen menghasilkan sistem yang berjalan dan dapat didemokan.

---

## 2. Tech Stack (Wajib Konsisten di Seluruh Dokumen)

| Lapisan | Teknologi |
| :--- | :--- |
| Backend | **Laravel 12**, **GraphQL via Lighthouse** (`nuwave/lighthouse`), **MySQL**, **Laravel Sanctum** (cookie/session SPA) + **OTP email**, **Queue/Worker** (driver `database` — D19; Redis dapat menyusul) |
| Autentikasi | Laravel Fortify + Sanctum cookie/session (keputusan 2026-11-24) **+ verifikasi OTP email 2 langkah** |
| Real-time | **Laravel Reverb** + **Laravel Echo**, private channel per tiket **`ticket.{id}`**; GraphQL untuk query/mutation, **broadcasting untuk event real-time** (pesan chat, notifikasi) |
| Frontend | **Vue 3 + TypeScript**, **Tailwind CSS**, **Apollo Client** (`@vue/apollo-composable`) [ASUMSI: dipilih atas urql karena integrasi composable & dokumentasi lebih matang], **GraphQL Code Generator** (tipe TypeScript dari schema) |
| Web push | `laravel-notification-channels/webpush` (VAPID, `minishlink/web-push`) + service worker [ASUMSI: library push standar Laravel; hanya dipakai Inkremen 5] |
| PDF | `barryvdh/laravel-dompdf` (keputusan 2026-11-24) |
| Kalender | `@fullcalendar/vue3` [ASUMSI: komponen kalender Vue paling umum; versi awal cukup daftar jadwal + validasi bentrok] |
| Chart | `chart.js` + `vue-chartjs` [ASUMSI: ringan dan cukup untuk 1 rekap dashboard] |

---

## 3. Peran Pengguna (*Roles & Access Model*)

### 3.1 Tiga Role Internal (Terverifikasi OTP Email)

Role **bukan enum**, melainkan **tabel lookup `roles`** dengan kode kanonikal UPPER_SNAKE_CASE — tiga nilai `SUPER_ADMIN`, `TECHNICIAN`, `REQUESTER` (isi seeder di `docs/LOOKUP_REFERENCE.md` §3.1). Daftar dan label tampilan diambil dari kolom `name`, sedangkan otorisasi teknis tetap di Policy kode (Laravel Policy + directive `@can`/`@guard`). Matriks hak akses di §6 dan §7 memakai kode huruf besar.

| Kode (tabel `roles`) | Nama | Tanggung Jawab Utama | Hak Akses Ringkas |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | **Super Admin** | Master data, kebijakan, moderasi, triase, audit | Kelola pengguna & role, kategori, ruangan, aset, kebijakan SLA; verifikasi/moderasi tiket tamu; assign/reassign teknisi; menetapkan prioritas; penjadwalan; monitoring SLA; tutup/buka ulang tiket; audit log penuh; analitik & export PDF |
| `TECHNICIAN` | **Technician / Agent** (divisi IT Support & Sarpras) | Eksekusi penanganan | Menangani tiket yang ditugaskan, chat real-time, menulis Internal Note, jadwal pengerjaan sendiri, log perbaikan aset, eskalasi ke Super Admin |
| `REQUESTER` | **Internal Requester** (Guru, Siswa, Staf TU) | Pelapor & pemantau | Registrasi mandiri, membuat tiket dengan pilihan ruangan & aset, chat real-time per tiket, memantau jadwal & status, membatalkan tiketnya, membuka ulang tiket `RESOLVED`, rating kepuasan (CSAT) |

> **Registrasi:** pengguna publik dapat **mendaftar sendiri** dan otomatis menjadi `REQUESTER` (email bebas, tanpa allowlist domain). Akun `TECHNICIAN` dan `SUPER_ADMIN` **hanya dibuat oleh Super Admin** melalui master data pengguna. Role `SUPERVISOR` tidak dipakai pada versi ini; tugas dispatcher dilebur ke `SUPER_ADMIN` (keputusan 2026-12-05).

### 3.2 Public Guest Portal (Tanpa Akun)

Khusus **Orang Tua / pihak luar**. Tidak memiliki kredensial; mengakses lewat alur 3 layar ringan (Submit → Receipt → Track) dengan verifikasi kode tiket + kontak. Akses ini **dipisahkan tuntas** dari sistem internal (lihat §4.3.6 dan `docs/API_SPEC.md` §8).

### 3.3 Use Case per Role (Diagram)

```mermaid
flowchart LR
  subgraph SA["Super Admin"]
    SA1[Kelola master data<br/>pengguna, role, ruangan, kategori, aset]
    SA2[Kelola kebijakan SLA]
    SA3[Moderasi tiket tamu/spam]
    SA4[Triase, assign/reassign,<br/>jadwal, monitoring SLA]
    SA5[Membaca audit log penuh]
    SA6[Analitik & export PDF]
  end

  subgraph TECH["Technician"]
    T1[Menangani tiket]
    T2[Chat real-time per tiket]
    T3[Menulis Internal Note]
    T4[Jadwal pengerjaan di kalender]
    T5[Log perbaikan aset]
    T6[Eskalasi ke Super Admin]
  end

  subgraph REQ["Internal Requester"]
    R1[Membuat tiket dengan ruangan & aset]
    R2[Chat real-time per tiket]
    R3[Memantau status & jadwal]
    R4[Rating kepuasan CSAT]
    R5[Batal / buka ulang tiketnya]
  end

  subgraph GUEST["Public Guest (tanpa akun)"]
    G1[Submit pengaduan publik]
    G2[Menerima kode tiket]
    G3[Lacak status via kode tiket]
    G4[Balasan terbatas]
  end

  SA3 -. memoderasi .-> G1
  SA4 -. menindaklanjuti .-> R1
  SA4 -. menugaskan .-> T1
  T1 -. memberi kabar .-> R3
```

---

## 4. Spesifikasi Fitur Fungsional

### 4.1 Autentikasi & Otorisasi

* **Login 2 langkah** untuk 3 role internal: password (Fortify) → **kode OTP email** → sesi cookie Sanctum (bukan `Authorization: Bearer`).
* **Registrasi mandiri** terbuka untuk publik dan selalu menghasilkan role `REQUESTER` (email bebas, tanpa allowlist domain). Akun `TECHNICIAN` dan `SUPER_ADMIN` **hanya dibuat oleh Super Admin**.
* `register`/`login`/`logout` memakai endpoint REST Fortify; OTP request/verify memakai REST `POST /api/otp/*` (dipilih agar konsisten dengan alur login; lihat `docs/API_SPEC.md` §4.1/§7); hanya `me` yang menjadi query GraphQL utama sesi.
* **Gerbang verifikasi email:** pengguna boleh login, tetapi **belum boleh membuat tiket** sampai email terverifikasi. Verifikasi email dilakukan sekali (link bertanda tangan), terpisah dari OTP login.
* Route guard Vue Router per role; penamaan rute lengkap dimiliki oleh `docs/UI_SPECIFICATION.md` §2.3 (`/admin/…` untuk `SUPER_ADMIN`, `/technician/…`, `/requester/…`), guest portal di route publik tanpa guard sesi (`/pengaduan`, `/pengaduan/terkirim`, `/lacak`).
* Otorisasi wajib di **tiga permukaan**: GraphQL (policy/directive), WebSocket (`routes/channels.php` untuk `ticket.{id}` dan `App.Models.User.{id}`), dan endpoint REST (upload lampiran, export PDF, endpoint publik). Rincian di `docs/ARCHITECTURE.md` §8.

**Urutan pembangunan auth (inkremental — lihat `docs/ROADMAP.md` Inkremen 1A–1E):**

| Sub-inkremen | Cakupan | Definition of Done ringkas |
| :--- | :--- | :--- |
| **1A** | Register, login, logout, sesi cookie, `me`, route guard 3 role | Publik bisa register → `REQUESTER`; 3 role bisa login/logout; unauthorized ditolak; password hashed |
| **1B** | Forgot/reset password | Token reset sekali pakai + kedaluwarsa + rate limit |
| **1C** | Verifikasi email | User belum verifikasi dibatasi dari membuat tiket |
| **1D** | OTP email sebagai 2FA login | 6 digit, 5 menit, maks 5 percobaan, cooldown 60 detik, hashed, via queue |
| **1E** | Master data + RBAC 3 role | CRUD ruangan/kategori/aset/SLA/pengguna + otorisasi per role |

> Verifikasi email ditempatkan **sebelum** OTP login karena OTP dikirim ke email; memastikan alamat email valid lebih dulu menghindari alur OTP yang menargetkan email yang belum terbukti.

### 4.2 Public Guest Portal — Alur 3 Layar

| Layar | Route (usulan) | Isi & Perilaku |
| :--- | :--- | :--- |
| **1. Form Pengaduan Publik** | `/pengaduan` | Input identitas siswa (nama + kelas) + kontak (email/telepon) + **kategori** + judul + deskripsi + lampiran (≤3 file, lihat §5.3). Kategori wajib karena `tickets.category_id` NOT NULL dan rate limit dihitung per kategori. Proteksi anti-spam: honeypot + rate limiting (§5.2). Tiket masuk status `PENDING_VERIFICATION` dengan kode tiket unik. |
| **2. Halaman Bukti & Kode Tiket** | `/pengaduan/terkirim` | Menampilkan **kode tiket unik** + ringkasan laporan + instruksi menyimpan kode. Kode hanya disimpan *hashed* di server [ASUMSI: mencegah pembocoran seluruh kode tiket bila tabel terbaca]. |
| **3. Halaman Lacak Status** | `/lacak` | Verifikasi ringan: **kode tiket + kontak** → timeline status sederhana (hanya status umum, tanpa SLA, tanpa Internal Note, tanpa data internal) + komunikasi terbatas (balasan terbatas, dibatasi jumlah & panjangnya) [ASUMSI: polling ±60 detik, tamu tidak memakai sesi sehingga tidak berhak atas channel privat WebSocket]. |

**Moderasi & anti-spam (alur admin):**

1. Semua tiket tamu (dan tiket internal) masuk **`PENDING_VERIFICATION`** terlebih dahulu.
2. Super Admin memilih: **Verifikasi** → `OPEN` (masuk antrean triase) atau **Tolak sebagai spam/iseng** → `REJECTED_SPAM` (dengan alasan).
3. Tiket `REJECTED_SPAM` **tidak pernah masuk antrean teknisi** dan tidak menghitung SLA, sehingga antrean & SLA teknisi tidak terganggu.
4. Super Admin dapat memulihkan salah moderasi: `REJECTED_SPAM` → `OPEN`.

### 4.3 Ticket Lifecycle

**Pilihan domain = tabel lookup.** Status dan prioritas, bersama sumber tiket, status jadwal, dan level eskalasi, menggunakan tabel lookup dengan foreign key ke `code`; tidak ada SQL `ENUM` atau GraphQL enum.  Sebelas status tiket dan empat prioritas tidak lagi disimpan sebagai enum, melainkan sebagai tabel lookup **`ticket_statuses`** dan **`priorities`** dengan kode kanonikal UPPER_SNAKE_CASE (mis. `OPEN`, `CRITICAL`) yang seluruhnya terdaftar di `docs/LOOKUP_REFERENCE.md`. UI hanya menampilkan label dari kolom `name` dan **tidak boleh mengubah kode** tersebut (konsisten dengan `docs/UI_SPECIFICATION.md` §7.5).

#### 4.3.1 Diagram Status (State Diagram)

Setiap transisi pada diagram ini **divalidasi server terhadap tabel `status_transitions`** (kolom `from_status_code`, `to_status_code`, `role_code`, `requires_reason`, `requires_assignee`) — bukan terhadap status yang di-hardcode — dan isinya mengikuti matriks §4.3.2 (lihat `docs/LOOKUP_REFERENCE.md` §3.3). Aturan bisnis di PRD ini tetap menang bila berbeda dengan isi seeder.

```mermaid
stateDiagram-v2
    [*] --> PENDING_VERIFICATION: Submit (REQUESTER / tamu)
    PENDING_VERIFICATION --> OPEN: Verifikasi (SUPER_ADMIN)
    PENDING_VERIFICATION --> REJECTED_SPAM: Tolak spam (SUPER_ADMIN)
    PENDING_VERIFICATION --> CLOSED: Batal (REQUESTER)
    REJECTED_SPAM --> OPEN: Pulihkan (SUPER_ADMIN)
    OPEN --> ASSIGNED: Assign teknisi (SUPER_ADMIN)
    OPEN --> CLOSED: Batal (REQUESTER)
    ASSIGNED --> SCHEDULED: Jadwalkan (SUPER_ADMIN / TECHNICIAN)
    ASSIGNED --> IN_PROGRESS: Mulai kerja (TECHNICIAN)
    ASSIGNED --> CLOSED: Batal (REQUESTER)
    SCHEDULED --> IN_PROGRESS: Mulai kerja (TECHNICIAN)
    IN_PROGRESS --> PENDING: Tahan (TECHNICIAN)
    PENDING --> IN_PROGRESS: Lanjut (TECHNICIAN)
    IN_PROGRESS --> RESOLVED: Ajukan selesai (TECHNICIAN)
    IN_PROGRESS --> ESCALATED: Eskalasi L1 (TECHNICIAN)
    PENDING --> ESCALATED: Eskalasi otomatis 200% SLA (SYSTEM)
    ESCALATED --> IN_PROGRESS: Tangani kembali (SUPER_ADMIN)
    ESCALATED --> RESOLVED: Selesai (TECHNICIAN / SUPER_ADMIN)
    RESOLVED --> REOPENED: Buka ulang (REQUESTER / SUPER_ADMIN)
    RESOLVED --> CLOSED: Tutup manual (SUPER_ADMIN)
    RESOLVED --> CLOSED: Auto-close 72 jam (SYSTEM)
    CLOSED --> REOPENED: Buka ulang (SUPER_ADMIN)
    REOPENED --> OPEN: Triase ulang (SUPER_ADMIN)
    CLOSED --> [*]
```

#### 4.3.2 Matriks Transisi Status (Siapa Boleh Mengubah Apa)

Aturan ini **divalidasi di sisi server** — bukan sekadar tombol disembunyikan di UI.

| # | Dari | Aksi | Role yang Berhak | Ke | Catatan |
| :--: | :--- | :--- | :--- | :--- | :--- |
| 1 | *(baru)* | Submit tiket internal | `REQUESTER` | `PENDING_VERIFICATION` | Otomatis membuat chat per tiket |
| 2 | *(baru)* | Submit pengaduan publik | Tamu (tanpa akun) | `PENDING_VERIFICATION` | Kode tiket unik diterbitkan |
| 3 | `PENDING_VERIFICATION` | Verifikasi / terima | `SUPER_ADMIN` | `OPEN` | SLA mulai berjalan |
| 4 | `PENDING_VERIFICATION` | Tolak sebagai spam/iseng | `SUPER_ADMIN` | `REJECTED_SPAM` | Wajib diisi alasan |
| 5 | `REJECTED_SPAM` | Pulihkan salah moderasi | `SUPER_ADMIN` | `OPEN` | |
| 6 | `OPEN` | Assign teknisi | `SUPER_ADMIN` | `ASSIGNED` | Wajib memilih teknisi & divisi |
| 7 | `ASSIGNED` | Jadwalkan pengerjaan | `SUPER_ADMIN`, `TECHNICIAN` | `SCHEDULED` | Validasi bentrok jadwal & jam KBM |
| 8 | `ASSIGNED` | Mulai kerja langsung | `TECHNICIAN` (yang ditugaskan) | `IN_PROGRESS` | |
| 9 | `SCHEDULED` | Mulai kerja | `TECHNICIAN` (yang ditugaskan) | `IN_PROGRESS` | |
| 10 | `IN_PROGRESS` | Tahan (tunggu pihak ketiga/komponen/pelapor) | `TECHNICIAN` | `PENDING` | **SLA berhenti** |
| 11 | `PENDING` | Lanjut pengerjaan | `TECHNICIAN` | `IN_PROGRESS` | SLA berjalan lagi |
| 12 | `IN_PROGRESS` | Ajukan selesai | `TECHNICIAN` | `RESOLVED` | Wajib diisi catatan penyelesaian |
| 13 | `IN_PROGRESS` | Eskalasi Level 1 | `TECHNICIAN` | `ESCALATED` | Naik ke Super Admin |
| 14 | `PENDING` | **Eskalasi otomatis** (200% resolution time) | Sistem | `ESCALATED` | Menaikkan `escalation_level` ke `L1` + notifikasi [ASUMSI] |
| 15 | `ESCALATED` | Tangani kembali / delegasikan | `SUPER_ADMIN` | `IN_PROGRESS` | |
| 16 | `ESCALATED` | Selesai | `TECHNICIAN`, `SUPER_ADMIN` | `RESOLVED` | Wajib catatan penyelesaian |
| 17 | `RESOLVED` | Buka ulang | `REQUESTER`, `SUPER_ADMIN` | `REOPENED` | Wajib alasan |
| 18 | `RESOLVED` | Tutup manual | `SUPER_ADMIN` | `CLOSED` | |
| 19 | `RESOLVED` | **Auto-close oleh sistem** | Sistem | `CLOSED` | 72 jam tanpa `REOPENED` [ASUMSI: 72 jam memberi pelapor waktu memberi rating/membuka ulang tanpa menghambat penutupan laporan] |
| 20 | `CLOSED` | Buka ulang | `SUPER_ADMIN` | `REOPENED` | Khusus kasus banding; tercatat di audit log |
| 21 | `REOPENED` | Triase ulang | `SUPER_ADMIN` | `OPEN` | Kembali ke antrean triase |
| 22 | `PENDING_VERIFICATION`, `OPEN`, `ASSIGNED` | Batalkan tiket | `REQUESTER` | `CLOSED` | Sebelum pengerjaan dimulai; wajib alasan |

Transisi lain yang tidak tercantum **wajib ditolak backend** dengan pesan error yang jelas.

Catatan implementasi:

* Matriks ini **di-seed ke tabel `status_transitions`** — total **27 baris** (beberapa aturan dipecah per role; #7 dan #16 dipecah dua, #17 dipecah dua, #22 dipecah tiga, #14 dan #19 memakai `SYSTEM`). Isi lengkapnya di `docs/LOOKUP_REFERENCE.md` §3.3; backend memvalidasi transisi dari tabel tersebut, bukan dari status yang di-hardcode.
* Baris **"Tamu (tanpa akun)"** memakai `role_code` = `GUEST`, dan baris **#14/#19 (otomatis)** memakai `role_code` = `SYSTEM` — dua kode khusus non-FK di luar tiga kode role di §3.1.
* **Eskalasi satu level:** `L1` = `TECHNICIAN` → `SUPER_ADMIN`. Level `L2` tidak dipakai pada versi ini.

#### 4.3.3 Kondisi `ESCALATED` (Naik ke Siapa)

| Level | Dari → Ke | Pemicu |
| :--- | :--- | :--- |
| **Level 1** | Technician → **Super Admin** | Teknisi menilai butuh kewenangan/keahlian lintas divisi, atau menemui hambatan yang tidak dapat diselesaikan sendiri |
| **Otomatis** | Sistem → `ESCALATED` | Resolution time terlampaui 200% pada status `IN_PROGRESS`/`PENDING`, sistem menaikkan `escalation_level` ke `L1` dan mengirim notifikasi [ASUMSI] |

Tiket `ESCALATED` selalu terlihat di dasbor Super Admin, dengan penanda level eskalasi. Versi ini hanya memakai satu level (`L1`); level tambahan dapat ditambahkan kelak lewat seeder `escalation_levels`.

#### 4.3.4 Kondisi `REOPENED` & Auto-Close

* **`REOPENED`**: pelapor merasa masalah belum selesai, atau verifikasi menemukan hasil tidak sesuai. Selalu wajib alasan, selalu tercatat di audit log, dan mengembalikan tiket ke `OPEN` (triase ulang) — bukan langsung ke `IN_PROGRESS`, agar beban kerja ulang terlihat oleh Super Admin.
* **Auto-Close**: `RESOLVED` → `CLOSED` otomatis setelah **72 jam** tanpa `REOPENED` [ASUMSI]. Auto-close memicu notifikasi penutupan ke pelapor. Rating CSAT hanya dapat diisi sebelum `CLOSED`.

#### 4.3.5 Prioritas & SLA

| Prioritas | Response Time | Resolution Time | Contoh Kasus |
| :--- | :--- | :--- | :--- |
| `LOW` | 8 jam kerja | 3 hari kerja | Permintaan umum, kerusakan minor non-mendesak |
| `MEDIUM` | 4 jam kerja | 2 hari kerja | Gangguan sebagian yang mengganggu satu unit kerja |
| `HIGH` | 2 jam kerja | 1 hari kerja | Gangguan yang menghambat kegiatan belajar mengajar |
| `CRITICAL` | 30 menit | 4 jam kerja | Jaringan/sistem inti sekolah mati total, ujian/kegiatan massal terhambat |

*(Nilai SLA **dikonfirmasi pengguna 2026-12-06 (D18)**; disusun agar `CRITICAL` menuntut respons cepat namun tetap realistis untuk kapasitas satu sekolah dengan tim kecil; kebijakan dapat diubah lewat tabel `sla_policies` tanpa deploy. MVP memakai kalender 24/7 — `working_hours_only = false`.)*

**Aturan penghitungan SLA:**

1. **Response Time** dihitung sejak tiket masuk `OPEN` sampai aksi pertama dari teknisi/Super Admin (pesan pertama di chat atau perubahan status apa pun).
2. **Resolution Time** dihitung sejak `OPEN` sampai `RESOLVED`.
3. **SLA berhenti (pause)** selama status **`PENDING`** (menunggu pihak ketiga/komponen/pelapor) dan **`PENDING_VERIFICATION`** (belum diverifikasi). Pause dicatat sebagai `sla_paused_at` sehingga waktu tunggu moderasi/pelapor tidak menyalahkan teknisi.
4. SLA **tetap berjalan** pada `ASSIGNED`, `SCHEDULED`, `IN_PROGRESS`, dan `ESCALATED`.
5. Countdown SLA ditampilkan real-time di UI (`SlaCountdown`); saat mendekati 100% tampil peringatan, saat lewat tampil **overdue alert** + notifikasi ke Super Admin. Nilai default SLA dapat dikelola Super Admin melalui `sla_policies`.

### 4.4 Chat Real-Time per Tiket

* **Satu ruang chat per tiket**, diakses lewat private channel **`ticket.{id}`** (berbeda dengan sistem lama yang memakai 2 ruang `user_admin`/`agent_admin`).
* Pesan berflag **`is_internal`** = **Internal Note**: tersembunyi sepenuhnya dari `REQUESTER` maupun tamu — baik di UI maupun di payload broadcast/channel.
* Fitur: pengiriman pesan via GraphQL mutation, **lampiran file** (§5.3), *typing indicator* (Echo whisper, tanpa baris database), dan *read receipts*.
* Tamu **tidak memakai chat WebSocket**; komunikasi tamu = balasan terbatas di halaman Track (§4.2, Layar 3).
* Kriteria penerimaan: pesan tampil di layar penerima **< 1 detik tanpa reload halaman**.

### 4.5 Notifikasi Real-Time

* Dua channel Laravel notification: **`database`** (riwayat lonceng notifikasi) + **`broadcast`** ke `App.Models.User.{id}` (toast in-app).
* Pemicu: tiket baru masuk (Super Admin), tiket diverifikasi (Requester), penugasan/penggantian teknisi (Technician), pesan baru (partisipan), perubahan status (pelapor), SLA mendekati/lewat batas (Super Admin), auto-close (Requester), tiket `ESCALATED` (Super Admin).
* **Versi awal: in-app saja.** Browser push (VAPID/service worker) adalah **Inkremen 5 / future work**.

### 4.6 Integrasi Email (OTP)

* Kode OTP dikirim lewat **queue worker** agar request tidak menunggu SMTP.
* Parameter lengkap lihat **§5.1**.

### 4.7 Penjadwalan & Kalender

* Super Admin/Technician menetapkan jadwal eksekusi per tiket (`ticket_schedules`: teknisi, waktu mulai, waktu selesai).
* **Validasi bentrok:** (a) jadwal teknisi yang sama tidak boleh overlap; (b) tidak boleh bentrok dengan **jam KBM** pada ruang terkait (`kbm_slots`) [ASUMSI: data jam KBM diinput sebagai master sederhana; integrasi jadwal otomatis dari aplikasi sekolah adalah future work].
* **Versi awal: daftar jadwal + validasi bentrok.** Tampilan mingguan penuh dengan drag-drop adalah future work.

### 4.8 Asset & Location Management

* Master **ruangan** (`rooms`) dan **aset** (`assets`) dengan kode aset unik, kategori, ruangan, kondisi, dan status.
* Tiket dapat terikat pada **ruangan dan/atau aset**, sehingga tersedia **riwayat kerusakan per barang/ruangan** (`asset_logs`) siap ditampilkan di halaman detail aset/ruangan.
* Technician mencatat **log perbaikan** (kondisi sebelum → sesudah, catatan) saat menangani tiket aset.

### 4.9 Audit Trail Komprehensif

* Setiap aksi penting tercatat di `audit_logs` (actor, aksi, objek polimorfik, diff perubahan, IP, user agent): perubahan status, assign/reassign, perubahan prioritas & SLA, moderasi, perubahan master data, akses export PDF, buka ulang setelah `CLOSED`.
* Penulisan lewat mekanisme **after-commit/queue** agar tidak membebani request [ASUMSI]; kebijakan retensi lihat `docs/DATABASE.md` §5.
* Hanya Super Admin yang membaca audit log penuh.

### 4.10 Analytics Dashboard & Export PDF

* **Versi awal:** satu rekap dashboard analitik (metrik utama + 1 grafik tren + distribusi status/prioritas) dan **satu template PDF** rekapitulasi tiket.
* Metrik minimal: jumlah tiket baru, rata-rata response/resolution time, persentase pencapaian SLA, tiket overdue, beban per teknisi.
* Ekspor PDF melalui endpoint REST terproteksi `GET /api/tickets/{id}/export-pdf` (dan rekap periodik) yang **menjalankan policy sendiri**.
* Drill-down analitik lanjutan & template PDF kustom = future work.

### 4.11 Rating Kepuasan (CSAT)

* Diberikan `REQUESTER` **satu kali** saat status `RESOLVED` (sebelum `CLOSED`): rating bintang 1–5 + komentar singkat opsional.
* **Versi dasar** pada Inkremen 3; analitik CSAT lanjutan = future work.

---

## 5. Parameter Teknis Wajib

Semua nilai di bawah adalah **[ASUMSI]** yang diusulkan sebagai default masuk akal — silakan ditinjau dan disesuaikan; seluruhnya dirancang agar mudah diubah tanpa mengubah kode (konfigurasi/tabel).

### 5.1 Parameter OTP Email

| Parameter | Nilai Default [ASUMSI] | Alasan |
| :--- | :--- | :--- |
| Panjang kode | **6 digit angka** | Standar umum, cukup kuat dengan batas percobaan |
| Masa berlaku | **5 menit** | Cukup untuk membuka email, singkat untuk membatasi jendela serangan |
| Maksimal percobaan | **5 percobaan** lalu kode hangus | Mencegah brute force 6 digit |
| Cooldown kirim ulang | **60 detik** | Mencegah flood email |
| Penyimpanan | **Hashed** (`code_hash`) | Kode tidak pernah tersimpan plaintext |
| Rate limit email | **3 kirim/menit** dan **10 kirim/jam** per alamat | Mencegah abuse pengiriman |
| Pengiriman | Via **queue worker** | Request login tidak menunggu SMTP |

### 5.2 Rate Limiting Form Tamu

| Parameter | Nilai Default [ASUMSI] | Alasan |
| :--- | :--- | :--- |
| Per IP | **3 submit/jam**, **15 submit/hari** | Menahan bot/serangan massal dari satu sumber |
| Per identitas siswa | **1 tiket aktif per kategori per 24 jam** | Menahan spam berulang tanpa memblokir laporan tulus |
| Honeypot field | **Aktif** | Menangkap bot tanpa mengganggu manusia |
| Endpoint publik GraphQL | **10 request/menit per IP** | Endpoint publik jauh lebih ketat daripada internal (60/menit) |
| Respons saat kena limit | Pesan error yang jelas + Retry-After | UX yang bisa dimengerti pengguna awam |

### 5.3 Batas Ukuran & Tipe Lampiran

| Parameter | Nilai Default [ASUMSI] | Alasan |
| :--- | :--- | :--- |
| Gambar | `jpg`, `jpeg`, `png`, `webp` — maks **5 MB/file** | Cukup untuk foto dari HP |
| Dokumen | `pdf`, `docx`, `xlsx` — maks **10 MB/file** | Cukup untuk laporan/skema jaringan |
| Per pesan chat | Maks **5 file** | Menjaga performa broadcast & storage |
| Per submit tamu | Maks **3 file** | Menahan abuse dari pihak luar |
| Per submit tiket internal | Maks **5 file** | Menyamakan dengan batas per pesan agar form tidak lebih longgar |
| Per tiket | Total maks **50 MB** | Menjaga kuota storage sekolah |
| Upload | Endpoint **REST terpisah** `POST /api/attachments` (bukan lewat GraphQL) [ASUMSI: validasi MIME + ukuran lebih jelas dan tidak membebani resolver] | |

---

## 6. Matriks Hak Akses (Role × Fitur)

Keterangan: **✓** penuh, **◐** terbatas/scope tertentu, **✗** tidak berhak.

| Fitur / Aksi | Super Admin | Technician | Requester | Tamu |
| :--- | :---: | :---: | :---: | :---: |
| Submit tiket internal | ✗ | ✗ | **✓** | — |
| Submit pengaduan publik | — | — | — | **✓** |
| Verifikasi / tolak (moderasi) tiket | **✓** | ✗ | ✗ | ✗ |
| Assign / reassign teknisi | **✓** | ✗ | ✗ | ✗ |
| Mengubah prioritas | **✓** | ✗ | ✗ | ✗ |
| Menetapkan/mengubah kebijakan SLA | **✓** | ✗ | ✗ | ✗ |
| Mengubah status (sesuai matriks §4.3.2) | **✓** | **◐** (tiket miliknya) | **◐** (batal, buka ulang) | ✗ |
| Chat per tiket | **✓** | **✓** (tiket miliknya) | **✓** (tiket miliknya) | **◐** (balasan terbatas via Track) |
| Menulis Internal Note | **✓** | **✓** | ✗ | ✗ |
| Membaca Internal Note | **✓** | **✓** | ✗ | ✗ |
| Penjadwalan di kalender | **✓** | **◐** (miliknya) | **◐** (melihat jadwal miliknya) | ✗ |
| Kelola pengguna & role | **✓** | ✗ | ✗ | ✗ |
| Kelola ruangan, kategori, aset | **✓** | **◐** (log perbaikan) | ✗ | ✗ |
| Melihat riwayat kerusakan aset/ruangan | **✓** | **✓** | ✗ | ✗ |
| Audit log penuh | **✓** | ✗ | ✗ | ✗ |
| Analitik dashboard | **✓** | **◐** (miliknya) | ✗ | ✗ |
| Export PDF | **✓** | **◐** (tiket miliknya) | **◐** (tiket miliknya) | ✗ |
| Rating CSAT | ✗ | ✗ | **✓** (sekali, saat `RESOLVED`) | ✗ |
| Melihat status ringkas miliknya | — | — | — | **✓** (via kode tiket) |

---

## 7. Kebutuhan Non-Fungsional & Kriteria Penerimaan

* **Keamanan & Privasi**
  * Internal Note dan SLA **tidak pernah** bocor ke `REQUESTER` maupun tamu (di UI, query, maupun payload broadcast).
  * Validasi transisi status & otorisasi di **sisi server** pada ketiga permukaan (GraphQL, WebSocket channel, REST).
  * Endpoint publik terpisah, tanpa introspeksi GraphQL di produksi [ASUMSI].
* **Performa**
  * Pesan chat & notifikasi tampil **< 1 detik** tanpa reload.
  * Query daftar tiket & chat memakai pagination + eager loading (anti N+1) — detail di `docs/ARCHITECTURE.md` §10.
* **Ketersediaan Increment**
  * Setiap inkremen berakhir dengan sistem yang **berjalan dan dapat didemokan** (lihat `docs/ROADMAP.md`).
* **Konsistensi UI**
  * Seluruh tampilan memakai token warna tetap: `#0f172a`, `#f1f5f9`, `#ffffff`, `#2563eb`, `#3b82f6`, `#93c5fd`, `#e0f2fe` (`docs/UI_SPECIFICATION.md`).
* **Jejak Audit**
  * Semua aksi pada §4.9 tercatat dan dapat dibaca kembali oleh Super Admin.

---

## 8. Batasan Cakupan: Versi Awal vs Future Work

| Fitur | Versi awal (dikerjakan) | Future work (ditandai, tidak dikejar) |
| :--- | :--- | :--- |
| Notifikasi | In-app (database + toast) | Browser push VAPID/service worker (Inkremen 5) |
| Kalender | Daftar jadwal + validasi bentrok jadwal/jam KBM | Tampilan minggu/bulan drag-drop, sinkronisasi jadwal sekolah otomatis |
| Analytics & PDF | Satu rekap dashboard + satu template PDF | Drill-down analitik, template kustom, ekspor berkala otomatis |
| Audit log / CSAT / riwayat aset | Versi dasar (catat, tampilkan sederhana) | Analitik audit lanjutan, tren CSAT, prediksi kerusakan aset |
| Escalasi | Level 1 (Technician → Super Admin) + aturan otomatis sederhana | Notifikasi multi-channel, runbook per kategori, level tambahan |

Prioritas pengerjaan, risiko, dan daftar fitur yang dipotong lebih dahulu bila waktu mepet ada di `docs/ROADMAP.md` §4–§5.

---

## 9. Catatan Asumsi & Keputusan

* Seluruh penanda **`[ASUMSI]`** di dokumen ini terkumpul rapi di `docs/STATUS.md` §4.2; **A1–A30 sudah dikonfirmasi pengguna 2026-12-06** dan tercatat sebagai D17–D24.
* **Pertanyaan terbuka** (modul *milestone*, ambang eskalasi otomatis, komunikasi tamu, dsb.) sudah terjawab dan diarsipkan di `docs/STATUS.md` §5.
