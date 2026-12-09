# Mighty Olifant — Basketball Tracker

Aplikasi manajemen performa, absensi, assessment, dan player card untuk tim basket **Mighty Olifant** (Next.js + Supabase + Vercel).

## Struktur Folder

```text
mighty-olifant-next/
├── app/
│   ├── api/
│   │   ├── auth/            # Login, register, session check, admin-exists
│   │   ├── players/         # GET & POST data pemain, nilai bulanan, dan absensi per season
│   │   └── seasons/         # GET & POST manajemen season (aktif, arsip, carry-over)
│   ├── body_markup.html     # Markup UI utama aplikasi
│   ├── layout.js            # Root layout (fonts, CDN Chart.js & html2canvas, CSS)
│   └── page.js              # Halaman utama & loader script modular
├── lib/
│   └── supabase.js          # Koneksi Supabase (admin & public) + SHA-256 & token helper
├── public/
│   ├── assets/              # Logo & aset gambar
│   ├── css/                 # Stylesheet modular per fitur
│   │   ├── base.css, layout.css, auth.css, dashboard.css,
│   │   └── input-form.css, assessment.css, absensi.css, cards.css, responsive.css
│   └── js/
│       ├── core/            # config.js, sync.js, scoring.js, nav.js, init.js
│       ├── auth/            # session-check.js, auth.js
│       └── features/        # dashboard.js, input-view.js, roster.js, assessment.js, absensi.js, cards.js, bulk-manager.js
└── scripts/
    └── migrate.js           # Script migrasi awal dari backup Google Sheets ke Supabase
```

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Pastikan `.env.local` berisi:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Opsional:
- `JWT_SECRET` — wajib diisi di production agar token tidak bisa dipalsukan.
- `STAFF_REGISTRATION_MODE` — `closed` (default), `code`, atau `open`.
- `STAFF_REGISTER_CODE` — kode bersama saat mode `code`.

## Registrasi & Role

- **Pemain** boleh mendaftar sendiri. Akun ditautkan ke record pemain dengan nama yang sama persis, tanpa menimpa profil yang sudah ada. Satu record hanya bisa diklaim satu akun.
- **Coach dan Teacher** dibuat oleh Admin lewat Account Center. Ini perilaku default (`STAFF_REGISTRATION_MODE=closed`).
- Untuk membuka pendaftaran staff mandiri, set `STAFF_REGISTRATION_MODE=code` dan `STAFF_REGISTER_CODE=<kode rahasia>`. Mode `open` hanya untuk uji coba, jangan dipakai di production.
- Akun `admin` tidak bisa dibuat dari halaman register.

## Preview Role (Admin)

Admin bisa melihat aplikasi dari sudut pandang Player, Coach, atau Teacher tanpa logout:

1. Buka **Account Center**.
2. Klik **👁 Preview** pada baris akun Player/Coach/Teacher.
3. Aplikasi reload memakai role dan scope akun tersebut. Banner kuning di atas menandai **MODE PREVIEW**.
4. Klik **Keluar Preview** untuk kembali ke sesi admin.

Preview bersifat **hanya baca**: tombol simpan diblokir di browser dan API menolak token preview (`403`), jadi data tidak bisa berubah. Token preview berlaku 30 menit dan hanya ada di tab tersebut; sesi admin asli tetap tersimpan.

