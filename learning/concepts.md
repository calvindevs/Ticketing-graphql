# Concepts

Record durable understanding, not every definition encountered.

## 2026-12-07: Rotasi token CSRF setelah login

- **Learner's explanation:** Token XSRF berubah setelah login; kalau dibaca sekali di luar fungsi dan disimpan global, request pertama setelah login kena 419.
- **Corrected understanding:** Sudah benar. Konsekuensi desain: baca cookie **per request** (di dalam `setContext` Apollo), bukan sekali saat modul dimuat.
- **Example:** `setContext((_op, { headers }) => { const token = readCookie('XSRF-TOKEN'); ... })`
- **Related concepts:** session fixation, `ensureCsrfCookie()` sebelum POST, Sanctum stateful SPA, `credentials: 'include'`.

## 2026-12-07: State turunan (`computed`) vs state yang ditulis (`ref`)

- **Learner's explanation:** Saat `user` jadi null, semua nilai ikut kosong otomatis; belum bisa membedakan `false` dari `null`.
- **Corrected understanding:** `isAuthenticated` bertipe boolean (`user.value !== null` → `false`), sedangkan `roleCode` bertipe `string | null` (→ `null`). Keduanya turunan, jadi tidak pernah di-set manual; cukup ubah `user`.
- **Example:** Percobaan `count`/`double` di `App.vue`: `double` berubah tanpa kode yang menulisnya, dan `double++` gagal karena `computed value is read only`.
- **Related concepts:** Pinia setup store, satu sumber kebenaran, `initialized` sebagai penanda "sudah dicek" (bukan bagian dari `user`).

## 2026-12-07: Default kolom DB menyembunyikan bug aplikasi

- **Learner's explanation:** Test registrasi tetap lulus walau baris `role_code` dikomentari, karena kolom punya `default('REQUESTER')`.
- **Corrected understanding:** Aturan bisnis tidak boleh bergantung pada default kolom; hapus default, isi eksplisit di aplikasi, lalu test baru bisa membedakan.
- **Example:** Dengan default, insert sukses walau `CreateNewUser` lupa set role. Tanpa default, insert gagal → test merah.
- **Related concepts:** migration `->default()`, NOT NULL + FK, test yang harus bisa gagal (falsifiable), D27.

## 2026-12-10: --color-*: initial bukan sekadar "hapus semua warna"

- **Learner's explanation:** Awalnya: palette default dimatikan supaya hanya 7 token yang bisa dipakai. Setelah revisi: palette dihidupkan lagi karena butuh warna status (merah/hijau) tanpa mengubah 6 hex brand.
- **Corrected understanding:** `--color-*: initial` menghapus **namespace warna** saja (`bg-*`, `text-*`, `border-*` saat diikuti nama warna). Spacing, radius, shadow, typography, dan layout tidak terpengaruh. Token di `@theme` tetap ada setelah baris itu dihapus - keduanya hidup berdampingan karena `@import "tailwindcss"` memuat theme default lebih dulu.
- **Example:** Tanpa `--color-*: initial`: `text-red-500` menghasilkan CSS; `text-ink/60` tetap bekerja karena token masih terdefinisi.
- **Related concepts:** Tailwind v4 `@theme`, tree-shaking utility (kelas tak terpakai tidak masuk build), design token vs palette, D30.
