export const readRole = () => {
  if (typeof window === 'undefined') return 'admin';
  return sessionStorage.getItem('mo_role') || 'admin';
};

export const readTeam = () => {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_tim') || '';
};

export function buildCardsModel(bridge) {
  const role = readRole();
  const myTim = readTeam();
  const isPemain = role === 'pemain';
  const isCoach = role === 'pelatih';
  const isGuru = role === 'guru';
  const scoped = isPemain;
  const st = bridge.getState();
  const roleScope = (typeof window !== 'undefined' && typeof window.getRoleFilterScope === 'function')
    ? window.getRoleFilterScope(st.cat, st.school)
    : { isScoped: false, allowedLevels: [], allowedOrgs: [], allowedGenders: [] };
  const myTims = String(myTim || '').split(',').map(s => s.trim()).filter(Boolean);
  const coachLevels = roleScope.isScoped && roleScope.allowedLevels.length
    ? roleScope.allowedLevels
    : [...new Set(myTims.map(t => {
        const lv = t.toUpperCase().split('-')[0];
        return lv === 'KU' ? 'KU' : lv;
      }).filter(Boolean))];

  const teams = bridge.teams();
  const rawCatOptions = bridge.catOptions();
  const catOptions = (isCoach || isGuru) && coachLevels.length
    ? rawCatOptions.filter(c => coachLevels.includes(c.val))
    : rawCatOptions;
  const schools = roleScope.isScoped && roleScope.allowedOrgs.length
    ? roleScope.allowedOrgs
    : bridge.schools(st.cat, st.gender);
  const effectiveGradeCat = ((isCoach || isGuru) && (st.cat === 'none' || st.cat === 'all') && coachLevels.length === 1)
    ? coachLevels[0]
    : st.cat;
  const gradeOptions = roleScope.isScoped && typeof roleScope.getGrades === 'function'
    ? roleScope.getGrades(effectiveGradeCat)
    : bridge.gradeOptions(effectiveGradeCat);
  const gradeAllLabel = bridge.gradeAllLabel(effectiveGradeCat);
  const allowedGenders = roleScope.isScoped ? roleScope.allowedGenders : ['Putra', 'Putri'];

  const filteredPlayers = bridge.getFilteredPlayers();

  const classButtons = {};
  filteredPlayers.forEach(p => {
    const gl = (window.gradeLabel ? window.gradeLabel(p.kelas) : String(p.kelas || '').toUpperCase().replace(/XII/g, 'XII').replace(/XI/g, 'XI').replace(/IX/g, 'IX').replace(/VIII/g, 'VIII').replace(/VII/g, 'VII').replace(/X[^I]/g, 'X'));
    if (!classButtons[gl]) {
      classButtons[gl] = { label: gl, count: 0 };
    }
    classButtons[gl].count++;
  });

  return {
    isPemain,
    isCoach,
    isGuru,
    coachLevels,
    allowedGenders,
    scoped,
    st,
    teams,
    catOptions,
    schools,
    gradeOptions,
    gradeAllLabel,
    filteredPlayers,
    classButtons,
    yearSelectHtml: bridge.yearSelectHtml ? bridge.yearSelectHtml() : (typeof window.renderSeasonYearSelect === 'function' ? window.renderSeasonYearSelect() : ''),
  };
}

export const sortMonths = arr => [...arr].sort((a, b) => {
  const ya = a.year || new Date().getFullYear(), yb = b.year || new Date().getFullYear();
  if (ya !== yb) return ya - yb;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return MONTHS.indexOf(a.label) - MONTHS.indexOf(b.label);
});
