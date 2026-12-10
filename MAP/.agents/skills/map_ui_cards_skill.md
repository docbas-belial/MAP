---
name: map-ui-cards
description: Standar penambahan kartu statistik, tampilan UI di body_markup.html, dan modul fitur di MAP/public/js/features.
---

# Standar UI & Fitur Kartu Statistik MAP

- **Alur Tambah Komponen/Kartu Baru:**
  1. Tambahkan struktur HTML di bagian yang sesuai pada `MAP/app/body_markup.html` dengan `id` atau `class` yang unik.
  2. Tambahkan styling di file CSS fitur terkait di `MAP/public/css/` (misalnya `cards.css`, `dashboard.css`, atau `competitions.css`) dan pastikan tetap rapi di layar **tablet landscape** maupun HP (`responsive.css`).
  3. Tambahkan logika render & kalkulasi di file fitur terkait di `MAP/public/js/features/` (`cards.js`, `dashboard.js`, `competitions.js`, dll.) serta sambungkan sinkronisasi data lewat `MAP/public/js/core/sync.js` bila perlu.
- **Keamanan Data & Kalkulasi Basket:**
  - Tangani pembagian dengan nol (`0`) atau nilai kosong (`null`/`undefined`) pada perhitungan persentase (`FG%`, `2P%`, `3P%`, `FT%`, `eFG%`, `TS%`, `EFF`, `PPP`) agar tidak pernah menampilkan `NaN` atau `Infinity`.
  - Pastikan kartu baru tetap kompatibel saat diekspor menjadi gambar (`html2canvas` di `cards.js`).