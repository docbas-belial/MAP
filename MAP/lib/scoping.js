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
  if (kode === 'academy') return player.team === 'ACADEMY';
  if (kode === 'academy-putra') return player.team === 'ACADEMY' && player.gender === 'Putra';
  if (kode === 'academy-putri') return player.team === 'ACADEMY' && player.gender === 'Putri';
  if (kode === 'academy-mix') return player.team === 'ACADEMY' && player.gender === 'Mix';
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

export function splitScopeList(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function orgCanAccess(player, session) {
  const orgs = [...splitScopeList(session.schoolName), ...splitScopeList(session.clubName)];
  return orgs.some((org) => orgsMatch(player.school_name, org));
}

// A coach may only touch players inside every scope that is configured on the
// account. Supports comma-separated multi-team / multi-org values.
// An account without any scope is denied rather than seeing everything.
export function pelatihCanAccess(player, session) {
  if (!session || session.role !== 'pelatih') return true;
  const teams = splitScopeList(session.team);
  const schools = splitScopeList(session.schoolName);
  const clubs = splitScopeList(session.clubName);
  const orgs = [...schools, ...clubs];
  const kuAges = splitScopeList(session.kuAge).filter((k) => k.toLowerCase() !== 'all');

  if (!teams.length && !orgs.length && !kuAges.length) return false;

  // Strict per-index pairing when multiple teams match an equal number of schools (and no separate club list).
  if (teams.length > 1 && schools.length === teams.length && clubs.length === 0) {
    const matchedPair = teams.some((t, idx) => timCocok(player, t) && orgsMatch(player.school_name, schools[idx]));
    if (!matchedPair) return false;
  } else {
    if (teams.length && !teams.some((t) => timCocok(player, t))) return false;
    if (orgs.length && !orgs.some((org) => orgsMatch(player.school_name, org))) return false;
  }

  if (kuAges.length && (player.team === 'KU' || teams.every((t) => t.toUpperCase().startsWith('KU-')))) {
    if (!kuAges.some((ku) => matchesKu(player.kelas || player.grade, ku))) return false;
  }

  return true;
}
