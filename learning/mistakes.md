# Mistakes

Record meaningful bugs or recurring misconceptions. Preserve the original reasoning.

## 2026-12-07: Assertion "missing" tanpa input yang bisa membuatnya ada

- **Problem:** Test `client_supplied_role_is_ignored` lulus padahal tidak mengirim `role_code` sama sekali.
- **Mistake:** Memakai `assertDatabaseMissing` untuk membuktikan sesuatu yang tidak pernah dikirim klien; lalu tertukar antara `Has` (role yang diharapkan) dan `Missing` (role yang ditolak).
- **Original mental model:** "Kalau tidak ada SUPER_ADMIN di DB, berarti aman."
- **Correct mental model:** Assertion negatif hanya bermakna bila input yang memungkinkan pelanggaran benar-benar dikirim. Pola benar: kirim `role_code => 'SUPER_ADMIN'`, lalu `Has(REQUESTER)` + `Missing(SUPER_ADMIN)`.
- **Category:** testing / security
- **Prevention:** Sebelum menulis assertion, tanyakan "perubahan kode apa yang membuat test ini gagal?" Jika tidak ada, test tidak menguji apa pun.
- **Follow-up exercise:** Tulis satu test mass-assignment untuk endpoint lain dan buktikan test itu merah saat proteksi dihapus.

## 2026-12-09: Spasi sebelum `<?php` merusak respons 204

- **Problem:** `GET /sanctum/csrf-cookie` lewat proxy Vite gagal `502`; request langsung ke backend `204`. Error Vite: `Parse Error: Data after 'Connection: close'`.
- **Mistake:** Saat membersihkan kode debug, seluruh isi `backend/bootstrap/app.php` ikut terindentasi 4 spasi, sehingga file diawali spasi sebelum `<?php`.
- **Original mental model:** "Spasi di dalam file PHP tidak berpengaruh, toh tidak terlihat."
- **Correct mental model:** Semua byte di luar `<?php ... ?>` **dikirim sebagai body respons**. Untuk JSON, spasi di awal diabaikan parser sehingga bug tak terlihat. Untuk `204 No Content`, body sekecil apa pun melanggar protokol → Node menolak respons → proxy 502.
- **Category:** backend / HTTP
- **Prevention:** Setelah menyunting file bootstrap, periksa byte pertama. Verifikasi dengan respons mentah (`node` socket atau `curl --raw`), bukan hanya "halaman tidak error".
- **Follow-up exercise:** Cari endpoint yang mengembalikan 204 dan pastikan body-nya benar-benar kosong.
