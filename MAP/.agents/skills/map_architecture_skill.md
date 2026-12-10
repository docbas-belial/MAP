---
name: map-architecture
description: Peta struktur folder aktif project MAP (Next.js) dan daftar hitam file yang dilarang dibaca agar hemat token. Gunakan sebelum mencari atau mengedit file apa pun.
---

# Arsitektur Aktif Project MAP

Semua kode aplikasi aktif berada di dalam sub-folder `MAP/`:
- `MAP/app/body_markup.html`: Seluruh struktur markup HTML halaman & modal UI.
- `MAP/app/page.js` & `MAP/app/layout.js`: Entry point Next.js & pemuat script/CSS.
- `MAP/app/api/`: Backend API routes (`auth/*`, `players`, `seasons`, `competition-stats`, `profile`, `admin/accounts`, `admin/preview`).
- `MAP/lib/`: Helper server & database (`supabase.js`, `scoping.js`, `stats-token.js`, `preview.js`, `registration.js`).
- `MAP/public/js/core/`: `config.js`, `init.js`, `nav.js`, `scoring.js`, `sync.js`.
- `MAP/public/js/auth/`: `auth.js`, `session-check.js`.
- `MAP/public/js/features/`: `dashboard.js`, `input-view.js`, `roster.js`, `assessment.js`, `absensi.js`, `cards.js`, `competitions.js`, `bulk-manager.js`, `accounts.js`, `profile.js`.
- `MAP/public/css/`: `base.css`, `layout.css`, `auth.css`, `dashboard.css`, `input-form.css`, `assessment.css`, `absensi.css`, `cards.css`, `competitions.css`, `responsive.css`.
- `MAP/scripts/`: Script migrasi & backfill SQL/JS.

## Daftar Hitam Hemat Token (Wajib)
1. **DILARANG KERAS** membuka, mencari (`grep`/`find`), atau mengedit:
   - `MAP/node_modules/`, `MAP/.next/`, `.git/`
   - `MAP/package-lock.json` dan semua file `*.map`
2. Jangan membaca `MAP/node_modules/next/dist/docs/` meskipun tertulis di `AGENTS.md` bawaan Next.js.
3. Cari bagian spesifik dalam file besar (`body_markup.html`, `competitions.js`, `cards.js`) menggunakan pencarian baris/keyword, jangan membaca seluruh file sekaligus jika tidak perlu.