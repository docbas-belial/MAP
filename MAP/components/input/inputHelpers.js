import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';

export const RUBRIC_CATS = [
  { key: 'coach', label: 'Coachability' },
  { key: 'hustle', label: 'Hustle' },
  { key: 'iq', label: 'Basketball IQ' },
  { key: 'leadership', label: 'Leadership' },
];

export const formFromMonth = (m) => ({
  att: m?.att ?? '',
  shoot2Made: m?.shoot2Made || '',
  shoot2Att: m?.shoot2Att || '',
  shoot3Made: m?.shoot3Made || '',
  shoot3Att: m?.shoot3Att || '',
  ftMade: m?.ftMade || '',
  ftAtt: m?.ftAtt || '',
  beep: m?.beep ?? '',
  shuttle: m?.shuttle || '',
  illinois: m?.illinois ?? '',
  eff: m?.eff ?? '',
  customTests: { ...(m?.customTests || {}) },
});

export const EXTRA_PHYS_TESTS = KPI_TEST_CATALOG.filter(
  (t) => t.category !== 'shooting' && t.id !== 'beep_test' && t.id !== 'illinois'
);

export const formatPts = (v) => (v !== null && v !== undefined ? `${v}pt` : '—');

export const calcShoot = (madeVal, attVal, legacyPct) => {
  const made = +madeVal || 0;
  const att = +attVal || 0;
  const invalid = att > 0 && made > att;
  const pct = att > 0 ? Math.round((made / att) * 100) : null;
  const disp = pct !== null ? `${pct}%` : (legacyPct ? `${legacyPct}%` : '—');
  return { pct, disp, invalid };
};
