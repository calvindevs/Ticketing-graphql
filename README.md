# Enterprise School Helpdesk & Asset Ticketing System

Sistem *helpdesk* & *ticketing* aset sekolah berskala enterprise — studi kasus arsitektur kompleks untuk laporan akhir **Praktik Kerja Lapangan (PKL)**, dikembangkan dengan metode **Incremental Development** (5 inkremen, ±275 jam).

| Lapisan | Teknologi |
| :--- | :--- |
| Backend | Laravel 12 · GraphQL (Lighthouse) · MySQL · Fortify + Sanctum (cookie/session) + OTP email · Queue/Worker · Laravel Reverb |
| Frontend | Vue 3 · TypeScript · Tailwind CSS · Apollo Client · GraphQL Code Generator · Laravel Echo |

**Ringkasan kemampuan:** 4 role internal (Super Admin, Supervisor/Dispatcher, Technician, Internal Requester) dengan login OTP, Public Guest Portal 3 layar tanpa akun, siklus tiket 11 status berbasis SLA, chat real-time per tiket (`ticket.{id}`) dengan mode Internal Note, penjadwalan + validasi bentrok, manajemen aset/ruangan berbasis riwayat, audit trail, analitik + export PDF, dan CSAT.

## Struktur Repositori

```
Ticketing/
├── docs/        # Sumber kebenaran spesifikasi (mulai dari docs/STATUS.md)
├── backend/     # Laravel 12 (GraphQL /graphql, Reverb, queue worker)
├── frontend/    # Vue 3 + Vite + TypeScript
├── learning/    # Log pembelajaran (mentor/mahasiswa)
└── AGENTS.md    # Aturan kerja agent + indeks dokumen
```

## Dokumentasi (baca berurutan)

1. `docs/STATUS.md` — posisi progres, daftar `[ASUMSI]`, pertanyaan terbuka, handoff.
2. `docs/PRD.md` — kebutuhan produk: role, lifecycle tiket, SLA, parameter OTP/rate limit/lampiran, matriks hak akses.
3. `docs/ARCHITECTURE.md` — arsitektur tingkat tinggi, sequence diagram, otorisasi 3 permukaan, strategi optimasi.
4. `docs/DATABASE.md` — ERD dan skema tabel target.
5. `docs/API_SPEC.md` — kontrak GraphQL (internal & publik).
6. `docs/UI_SPECIFICATION.md` — token warna, layout, halaman per role, portal tamu.
7. `docs/ROADMAP.md` — 5 inkremen, alokasi jam, Definition of Done, risiko.

Versi dokumen sistem lama (3 role sederhana) tersimpan di `docs/archive/` sebagai bahan analisis "kondisi lama" laporan PKL.

## Menjalankan (ringkas)

> Kondisi saat ini: **dokumentasi v2 selesai, implementasi untuk spesifikasi baru belum dimulai** (lihat `docs/STATUS.md` §3).

```bash
# Backend
cd backend && cp .env.example .env      # set DB_CONNECTION=mysql + kredensial
composer install && php artisan migrate --seed
php artisan serve                      # aplikasi
php artisan reverb:start                # server WebSocket
php artisan queue:work                  # worker email OTP / notifikasi / PDF

# Frontend
cd frontend && npm install && npm run dev
```

Detail lingkungan: `backend/README.md` (bawaan Laravel) dan `frontend/README.md` (bawaan Vite).
