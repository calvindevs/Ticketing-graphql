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
