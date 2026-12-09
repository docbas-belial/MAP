// Shared player scoping rules for API routes.
// No framework imports here so the rules can be tested in isolation.

export function timCocok(player, timKode) {
  const kode = (timKode || '').trim().toLowerCase();
  if (!kode) return false;
  if (kode === 'smp' || kode === 'smp-putra') return player.team === 'SMP' && player.gender === 'Putra';
  if (kode === 'smp-putri') return player.team === 'SMP' && player.gender === 'Putri';
  if (kode === 'sma-putra') return player.team === 'SMA' && player.gender === 'Putra';
  if (kode === 'sma-putri') return player.team === 'SMA' && player.gender === 'Putri';
  if (kode === 'univ-putra') return player.team === 'UNIV' && player.gender === 'Putra';
  if (kode === 'univ-putri') return player.team === 'UNIV' && player.gender === 'Putri';
  if (kode === 'ku-putra') return player.team === 'KU' && player.gender === 'Putra';
  if (kode === 'ku-putri') return player.team === 'KU' && player.gender === 'Putri';
  return false;
}

// Compare organisation names exactly after stripping punctuation and spacing.
// Substring matching is deliberately avoided: "SMA" must not match every school.
export function normalizeOrg(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function orgsMatch(a, b) {
  const left = normalizeOrg(a);
  const right = normalizeOrg(b);
  return Boolean(left && right && left === right);
}

export function matchesKu(grade, kuAge) {
  if (!kuAge || String(kuAge).toLowerCase() === 'all') return true;
  const target = String(kuAge).toUpperCase().replace(/^KU-?/, 'U');
  const value = String(grade || '').toUpperCase().trim().replace(/^KU-?/, 'U');
  return value === target || value === target.replace(/^U/, '');
}

export function orgCanAccess(player, session) {
  if (session.schoolName && orgsMatch(player.school_name, session.schoolName)) return true;
  if (session.clubName && orgsMatch(player.school_name, session.clubName)) return true;
  return false;
}

// A coach may only touch players inside every scope that is configured on the
// account. An account without any scope is denied rather than seeing everything.
export function pelatihCanAccess(player, session) {
  if (!session || session.role !== 'pelatih') return true;
  let hasScope = false;

  if (session.team) {
    hasScope = true;
    if (!timCocok(player, session.team)) return false;
  }

  if (session.kuAge && String(session.kuAge).toLowerCase() !== 'all') {
    hasScope = true;
    if (!matchesKu(player.kelas || player.grade, session.kuAge)) return false;
  }

  if (session.schoolName || session.clubName) {
    hasScope = true;
    if (!orgCanAccess(player, session)) return false;
  }

  return hasScope;
}
