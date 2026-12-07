-- Simpan histori grade/kelas/semester/KU per bulan & tahun (season)
-- agar data tahun sebelumnya tetap akurat saat pemain naik kelas/KU/semester.
ALTER TABLE player_months
  ADD COLUMN IF NOT EXISTS grade TEXT;
