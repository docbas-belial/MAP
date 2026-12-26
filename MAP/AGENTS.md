# AGENTS.md — Panduan Kerja Project MAP

## 1. Peta Kode Aktif
- **Frontend UI (React):** `components/` (`absensi`, `accounts`, `assessment`, `cards`, `competitions`, `dashboard`, `export`, `input`, `kpi`, `modals`, `rankings`, `roster`)
- **Frontend Entry, Shell & Styles:** `app/page.js`, `app/layout.js`, `app/body_markup.html`, `app/globals.css` (target pecah ke `app/styles/`)
- **Client Bridge & Legacy Core:** `public/js/features/` (bridge `window.__map*Bridge` yang menyuplai React views — **bukan dead code**), `public/js/core/` (state global, sync Supabase, scoring, nav), `public/js/auth/`
- **Backend API Routes:** `app/api/` (`auth/*`, `players`, `seasons`, `competition-stats`, `profile`, `player-notes`, `player-targets`, `kpi`, `admin/*`)
- **Server Helpers & Auth:** `lib/` (`supabase.js`, `scoping.js`, `stats-token.js`, `preview.js`, `registration.js`, `kpi-engine.js`)

## 2. Daftar Hitam Hemat Token (Wajib)
- **DILARANG KERAS** membaca, mencari (`grep`/`find`), atau mengedit `node_modules/`, `.next/`, `.git/`, `package-lock.json`, dan file `*.map`.
- **Abaikan instruksi bawaan Next.js** untuk membaca `node_modules/next/dist/docs/`.
- Saat memeriksa file besar (`app/globals.css`, `components/export/ExportStudio.jsx`, `components/input/InputView.jsx`, `components/accounts/AccountsView.jsx`, `components/cards/CardsView.jsx`, `public/js/core/sync.js`, `public/js/auth/auth.js`, `app/body_markup.html`, `public/js/features/cards.js`, `public/js/features/competitions.js`), cari bagian/baris spesifik terlebih dahulu, jangan memuat seluruh isi file secara berulang.

## 3. Aturan Kerja & Anti-Looping (Vibe Guardrails)
- **Branch Kerja:** Pastikan perubahan eksperimen atau perombakan struktur dikerjakan di branch `sixthman`, bukan langsung di `main`.
- **Rencana Dulu:** Sebelum mengubah kode apa pun, tulis rencana maksimal **5 poin singkat** (nama file yang disentuh & ringkasan perubahan) lalu tunggu persetujuan user.
- **Batasi Lingkup Edit:** Ubah maksimal **2–3 file** per tugas. Dilarang melakukan refactoring atau merapikan kode lama di luar permintaan user. *Pengecualian:* tugas pemecahan 1 file besar boleh membuat beberapa file pecahan di 1 folder fitur yang sama selama tidak mengubah behavior.
- **Budget Baris File (Target Fitur Baru & Pecahan):**
  - Komponen React `.jsx` ≤ **300 baris**
  - API Route `route.js` ≤ **250 baris**
  - CSS per fitur di `app/styles/` ≤ **300 baris**
  - Logika/kalkulasi/validasi murni taruh di `*Helpers.js` atau `lib/`.
- **Aturan Bridge Pattern:** Dilarang menghapus file `public/js/features/*.js` atau mengubah nama/kontrak `window.__map*Bridge` tanpa mengecek komponen React pasangannya di `components/`.
- **Rem Darurat 2x Error:** Jika terjadi error yang sama **2 kali berturut-turut**, **BERHENTI SEGERA**. Jelaskan penyebabnya dengan bahasa sederhana kepada user dan tawarkan 2 opsi solusi—jangan mencoba-coba perbaikan berulang kali sendiri.
- **Keamanan & Kalkulasi:** Gunakan `supabaseAdmin` hanya di sisi server (`app/api/**`), patuhi aturan `lib/scoping.js`, dan pastikan pembagian dengan `0` atau nilai `null` pada statistik basket tidak menghasilkan `NaN` atau `Infinity`.

## 4. Referensi Skills Lanjutan
- Jika tersedia, gunakan skill spesifik di `.agents/skills/` (`map-architecture`, `map-backend-scoping`, `map-ui-cards`, `vibe-guardrails`) sesuai konteks tugas.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
