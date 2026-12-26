export const F = "'Barlow Condensed',sans-serif";

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const summaryClass = (pct) => (pct >= 85 ? 'abs-pct-hi' : pct >= 70 ? 'abs-pct-md' : 'abs-pct-lo');

export const statsFrom = (p, source) => {
  let H = 0, S = 0, I = 0, A = 0;
  source.forEach((s) => {
    const v = (p.attendance || {})[s.id] || '';
    if (v === 'H') H++;
    else if (v === 'S') S++;
    else if (v === 'I') I++;
    else if (v === 'A') A++;
  });
  const pct = source.length ? Math.round((H / source.length) * 100) : 0;
  return { pct, H, S, I, A };
};
