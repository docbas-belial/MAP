export const ROLE_BADGE = {
  pemain:  { label: 'Player',  bg: 'rgba(245,197,24,0.16)', color: '#F5C518', border: 'rgba(245,197,24,0.35)' },
  pelatih: { label: 'Coach',   bg: 'rgba(184,37,56,0.28)', color: '#FCA5A5', border: 'rgba(184,37,56,0.5)' },
  guru:    { label: 'Teacher', bg: 'rgba(46,204,113,0.16)', color: '#7EE2A8', border: 'rgba(46,204,113,0.35)' },
};

export function getGradeOptions(kat) {
  if (kat === 'SMA') return ['XII', 'XI', 'X'];
  if (kat === 'SMP') return ['IX', 'VIII', 'VII'];
  if (kat === 'UNIV') return [1, 2, 3, 4, 5, 6, 7, 8].map(n => `Sem ${n}`);
  if (kat === 'KU') return ['U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18'];
  if (kat === 'ACADEMY') return [];
  return ['XII', 'XI', 'X'];
}

export function getDefaultGrade(kat) {
  if (kat === 'SMA') return 'X';
  if (kat === 'SMP') return 'VII';
  if (kat === 'UNIV') return 'Sem 1';
  if (kat === 'KU') return 'U12';
  if (kat === 'ACADEMY') return '';
  return 'X';
}

export function splitCsv(value) {
  return String(value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

export function buildInitialCoachScopes(account) {
  if (!account) {
    return [{ tim: 'SMA-Putra', kuAge: 'all', org: '' }];
  }
  const teams = splitCsv(account.team);
  const schools = splitCsv(account.school_name);
  const clubs = splitCsv(account.club_name);
  const kuAges = splitCsv(account.ku_age);
  if (!teams.length) {
    return [{ tim: 'SMA-Putra', kuAge: 'all', org: schools[0] || clubs[0] || '' }];
  }
  let sIdx = 0;
  let cIdx = 0;
  let kIdx = 0;
  return teams.map(tim => {
    const isKu = tim.indexOf('KU-') === 0;
    const org = isKu
      ? (clubs[cIdx++] || schools[sIdx++] || '')
      : (schools[sIdx++] || clubs[cIdx++] || '');
    const kuAge = isKu ? (kuAges[kIdx++] || 'all') : 'all';
    return { tim, kuAge, org };
  });
}

export function createInitialForm(account) {
  if (!account) {
    return {
      id: '',
      role: 'pemain',
      nama: '',
      username: '',
      password: '',
      asalSekolah: '',
      nick: '',
      statsToken: '',
      linkedPlayerId: '',
      linkSearch: '',
      linkedMode: 'existing',
      linkNewTim: 'KU-Putra',
      linkNewKelas: 'U16',
      linkNewOrg: '',
      kat: 'SMA',
      gender: 'Putra',
      kelas: 'X',
      dob: '',
      tinggi: '',
      berat: '',
      coachScopes: buildInitialCoachScopes(null),
    };
  }
  return {
    id: String(account.id || ''),
    role: account.role || 'pemain',
    nama: account.name || '',
    username: account.username || '',
    password: '',
    asalSekolah: account.school_name || account.players?.school_name || '',
    nick: account.players?.name || '',
    statsToken: account.players?.stats_token || '',
    linkedPlayerId: splitCsv(account.linked_player_ids)[0] || '',
    linkSearch: '',
    linkedMode: 'existing',
    linkNewTim: 'KU-Putra',
    linkNewKelas: 'U16',
    linkNewOrg: '',
    kat: 'SMA',
    gender: 'Putra',
    kelas: 'X',
    dob: '',
    tinggi: '',
    berat: '',
    coachScopes: buildInitialCoachScopes(account),
  };
}
