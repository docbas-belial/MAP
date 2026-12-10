---
name: map-backend-scoping
description: Aturan koneksi Supabase, pembagian scoping tim/divisi, token statistik, dan endpoint API di dalam MAP/app/api dan MAP/lib.
---

# Aturan Backend, Database & Scoping MAP

- **Database Client (`MAP/lib/supabase.js`):**
  - Gunakan `supabaseAdmin` hanya di dalam `MAP/app/api/**/route.js` (server-side).
  - Gunakan `supabase` (anon key) untuk akses publik yang tunduk pada RLS.
- **Scoping & Hak Akses (`MAP/lib/scoping.js` & `MAP/lib/preview.js`):**
  - Setiap fitur yang menampilkan atau menyimpan data pemain, sesi, maupun statistik kompetisi wajib menghormati filter/scoping tim dan role pengguna yang sudah diatur di `MAP/lib/scoping.js`.
  - Cek perilaku mode preview (`MAP/lib/preview.js` dan `/api/admin/preview`) agar fitur baru tidak merusak tampilan akun preview.
- **Endpoint API Aktif:**
  - Pemain & nilai bulanan/absensi: `MAP/app/api/players/route.js`
  - Statistik pertandingan/kompetisi: `MAP/app/api/competition-stats/route.js`
  - Manajemen season: `MAP/app/api/seasons/route.js`
  - Profil & akun: `MAP/app/api/profile/route.js` & `MAP/app/api/admin/accounts/route.js`
  - Token publik/statistik: `MAP/lib/stats-token.js`