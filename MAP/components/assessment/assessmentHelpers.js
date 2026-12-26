export const F = "'Barlow Condensed',sans-serif";

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const CATEGORY_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'shooting', label: '🎯 Shooting' },
  { id: 'endurance', label: '🫀 Endurance' },
  { id: 'agility', label: '⚡ Agility' },
  { id: 'speed', label: '💨 Speed' },
  { id: 'explosive', label: '💥 Explosive' },
];

export const EMPTY_DRAFT = {
  s2m: '', s2a: '', s3m: '', s3a: '', ftm: '', fta: '',
  beep: '', shuttle: '', ill: '', customTests: {},
};

export const monthToDraft = (m, kpiAtt) => (m ? {
  s2m: String(m.shoot2Made ?? ''),
  s2a: String(m.shoot2Att || kpiAtt?.s2a || ''),
  s3m: String(m.shoot3Made ?? ''),
  s3a: String(m.shoot3Att || kpiAtt?.s3a || ''),
  ftm: String(m.ftMade ?? ''),
  fta: String(m.ftAtt || kpiAtt?.fta || ''),
  beep: String(m.beep ?? ''),
  shuttle: String(m.shuttle ?? ''),
  ill: String(m.illinois ?? ''),
  customTests: (m.customTests && typeof m.customTests === 'object' && !Array.isArray(m.customTests))
    ? { ...m.customTests }
    : {},
} : {
  ...EMPTY_DRAFT,
  s2a: String(kpiAtt?.s2a ?? ''),
  s3a: String(kpiAtt?.s3a ?? ''),
  fta: String(kpiAtt?.fta ?? ''),
  customTests: {},
});

export const getKpiAttDefaults = (p) => {
  if (typeof window === 'undefined' || typeof window.resolveKpiProfile !== 'function' || !p) return null;
  const prof = window.resolveKpiProfile(p);
  const tests = prof?.config?.tests;
  if (!Array.isArray(tests)) return null;
  const pick = (id) => {
    const t = tests.find((x) => x.id === id);
    return t && t.enabled && +t.attempts > 0 ? String(t.attempts) : '';
  };
  return { s2a: pick('shoot_2pt'), s3a: pick('shoot_3pt'), fta: pick('shoot_ft') };
};

// Pembagian aman: att kosong/0 -> pakai nilai tersimpan saat input masih kosong,
// selain itu '—'. Tidak pernah menghasilkan NaN/Infinity.
export const pctLabel = (made, att, stored) => {
  const a = +att || 0;
  if (a > 0) return Math.round(((+made || 0) / a) * 100) + '%';
  const noInput = String(made ?? '').trim() === '' && String(att ?? '').trim() === '';
  return noInput && stored ? String(stored) + '%' : '—';
};

export const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};
