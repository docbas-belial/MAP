---
name: vibe-guardrails
description: Rem darurat wajib agar agen AI tidak muter-muter, tidak memuat skill berat yang tidak perlu, dan hemat kuota token.
---

# Guardrails Anti Muter-Muter & Hemat Kuota

1. **Rencana Singkat Dulu:** Sebelum mengubah kode apa pun, tulis rencana maksimal **5 poin singkat** (sebutkan path file di dalam `MAP/` yang akan diubah dan ringkasan perubahannya) lalu tunggu persetujuan user.
2. **Batasi Lingkup Edit:** Ubah maksimal **2–3 file** per tugas. Dilarang merapikan atau mengubah kode lama di luar fitur yang diminta (*no unsolicited refactoring*).
3. **Rem Darurat 2x Error:** Jika terjadi error yang sama **2 kali berturut-turut**, **BERHENTI SEGERA**. Jelaskan penyebabnya dengan bahasa sederhana kepada user dan tawarkan 2 pilihan solusi—jangan mencoba-coba perbaikan berulang kali sendiri.
4. **Satu Fitur per Sesi:** Setelah 1 fitur selesai dan dites, ingatkan user untuk membuka chat/task baru (`+`) sebelum lanjut ke fitur berikutnya.