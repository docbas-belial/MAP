// ════════════ INPUT VIEW (Data & Bridge untuk components/input/InputView.jsx) ════════════
window.__mapInputRefresh = null;

function _refreshInputView() {
  if (typeof window.__mapInputRefresh === 'function') window.__mapInputRefresh();
}

function renderInputView() {
  syncAttFromAbsensi(); // pastikan att% sudah fresh dari data absensi
  _refreshInputView();
}

function loadPlayer(id) {
  curId = id || null;
  const p = curId ? players.find(x => x.id === curId) : null;
  if (p) {
    if (!curMonth || !p.months.find(m => m.id === curMonth)) {
      curMonth = p.months.length ? p.months[p.months.length - 1].id : null;
    }
  }
  _refreshInputView();
}

function onPlayerSelect() {
  const sel = document.getElementById('p-select');
  if (sel) curId = sel.value || null;
  loadPlayer(curId);
}

function hideRight() {
  curId = null;
  _refreshInputView();
}

function syncToggle() {
  _refreshInputView();
}

function toggleRoster() {
  if (!curId) return;
  const p = players.find(x => x.id === curId);
  if (!p) return;
  if (!p.inRoster) {
    const grp = rosterGroupOf(p);
    if (!grp) { showToast('Player group not recognized', 'err'); return; }
    const n = rosterCountForGroup(grp.key);
    if (n >= 12) { showToast(`Roster ${grp.label} is full (12/12)`, 'err'); return; }
  }
  p.inRoster = !p.inRoster;
  savePlayers();
  _refreshInputView();
  showToast(p.inRoster ? p.nama + ' added to roster ✓' : p.nama + ' removed from roster');
}

function renderMonthTabs() {
  _refreshInputView();
}

function renderMonthForm() {
  _refreshInputView();
}

function updateStrip() {
  _refreshInputView();
}

window.__mapInputBridge = {
  refresh: _refreshInputView,
  syncAttFromAbsensi: () => {
    if (typeof syncAttFromAbsensi === 'function') syncAttFromAbsensi();
  },
  getState: () => ({
    curId,
    curMonth,
    role: sessionStorage.getItem('mo_role') || 'admin',
  }),
  getGroups: () => {
    return TEAMS.map(({ team, gender, label }) => ({
      team,
      gender,
      label,
      players: getGroup(team, gender).filter(p => !p.__absSessions),
    })).filter(g => g.players.length > 0);
  },
  getSelectedPlayer: () => {
    if (!curId) return null;
    const p = players.find(x => x.id === curId) || null;
    if (p && (!curMonth || !p.months.find(m => m.id === curMonth))) {
      curMonth = p.months.length ? p.months[p.months.length - 1].id : null;
    }
    return p;
  },
  selectPlayer: (id) => {
    loadPlayer(id);
  },
  selectMonth: (mid) => {
    curMonth = mid || null;
    _refreshInputView();
  },
  getRosterMeta: (p) => {
    const grp = rosterGroupOf(p);
    const count = grp ? rosterCountForGroup(grp.key) : 0;
    return { label: grp ? grp.label : '', count };
  },
  toggleRoster,
  getMonthsSorted: (p) => {
    return [...p.months].sort((a, b) => {
      const ya = a.year || new Date().getFullYear();
      const yb = b.year || new Date().getFullYear();
      if (ya !== yb) return ya - yb;
      return MONTHS.indexOf(a.label) - MONTHS.indexOf(b.label);
    });
  },
  getMonthMeta: (p, m) => {
    const teamKey = playerTeamKey(p);
    const mYear = m.year || new Date().getFullYear();
    const teamSessions = sessionsForTeam(teamKey).filter(
      s => s.month === m.label && (s.year || new Date().getFullYear()) === mYear
    );
    const ilH = p.gender === 'Putra'
      ? 'Putra: ≤15.2=5 | 15.3-16.1=4 | 16.2-18.1=3 | 18.2-19.3=2 | ≥19.4=1'
      : 'Putri: ≤17.0=5 | 17.1-17.9=4 | 18.0-21.7=3 | 21.8-23.0=2 | ≥23.1=1';
    return {
      mYear,
      teamSessionsCount: teamSessions.length,
      hasAbsData: teamSessions.length > 0,
      ilH,
    };
  },
  addMonth: (playerId, monthLabel, year) => {
    const p = players.find(x => x.id === playerId);
    if (!p) return;
    const m = blankMonth(monthLabel, year);
    p.months.push(m);
    curMonth = m.id;
    savePlayers();
    _refreshInputView();
    showToast(`✓ Bulan ${monthLabel} ${year} ditambahkan`);
  },
  setRub: (cat, val) => {
    if (!curId || !curMonth) return;
    const p = players.find(x => x.id === curId);
    const m = p && p.months.find(x => x.id === curMonth);
    if (!m) return;
    m[cat] = val;
    _refreshInputView();
  },
  saveMonth: (form) => {
    if (!curId || !curMonth) {
      showToast('Pilih pemain dan bulan terlebih dahulu', 'err');
      return false;
    }
    const s2m = +(form.shoot2Made || 0), s2a = +(form.shoot2Att || 0);
    const s3m = +(form.shoot3Made || 0), s3a = +(form.shoot3Att || 0);
    const ftm = +(form.ftMade || 0), fta = +(form.ftAtt || 0);
    const checks = [
      [s2m, s2a, '2-Point'],
      [s3m, s3a, '3-Point'],
      [ftm, fta, 'Free Throw'],
    ];
    for (let i = 0; i < checks.length; i++) {
      if (checks[i][1] > 0 && checks[i][0] > checks[i][1]) {
        showToast(`⚠ ${checks[i][2]}: Made (${checks[i][0]}) tidak boleh melebihi Attempt (${checks[i][1]})`, 'err');
        return false;
      }
    }
    const p = players.find(x => x.id === curId);
    const m = p && p.months.find(x => x.id === curMonth);
    if (!p || !m) return false;

    if (!form.hasAbsData) m.att = form.att;
    m.shoot2Made = form.shoot2Made;
    m.shoot2Att = form.shoot2Att;
    m.shoot3Made = form.shoot3Made;
    m.shoot3Att = form.shoot3Att;
    m.ftMade = form.ftMade;
    m.ftAtt = form.ftAtt;
    m.shoot2 = s2a > 0 ? String(Math.round(s2m / s2a * 100)) : '';
    m.shoot3 = s3a > 0 ? String(Math.round(s3m / s3a * 100)) : '';
    m.shootFT = fta > 0 ? String(Math.round(ftm / fta * 100)) : '';
    m.beep = form.beep;
    m.shuttle = form.shuttle || '';
    m.illinois = form.illinois;
    m.vo2 = m.beep ? calcVO2max(m.beep, m.shuttle) : '';
    if (form.customTests && typeof form.customTests === 'object') {
      const cleaned = {};
      Object.keys(form.customTests).forEach(k => {
        const v = form.customTests[k];
        if (v !== '' && v !== null && v !== undefined) cleaned[k] = v;
      });
      m.customTests = cleaned;
    }
    if (p.inRoster) m.eff = form.eff;

    savePlayers();
    _refreshInputView();
    showToast(`✓ ${m.label} data for ${escHtml(p.nama)} saved!`);
    return true;
  },
  deleteMonth: (mid) => {
    if (!curId) return;
    const p = players.find(x => x.id === curId);
    if (!p) return;
    if (!confirm("Delete this month's data?")) return;
    p.months = p.months.filter(m => m.id !== mid);
    curMonth = p.months.length ? p.months[p.months.length - 1].id : null;
    savePlayers();
    _refreshInputView();
    showToast('Month deleted');
  },
  openNewPlayerModal: () => {
    if (typeof openModal === 'function') openModal();
  },
  deleteCurrentPlayer: () => {
    if (typeof deletePlayer === 'function') deletePlayer();
  },
  monthsList: () => MONTHS,
  calcVO2max: (b, s) => calcVO2max(b, s),
  scoreMonth: (m, gender, inRoster) => scoreMonth(m, gender, inRoster),
  totals: (p) => totals(p),
  sAtt: (v) => sAtt(v),
  s2PT: (v) => s2PT(v),
  s3PT: (v) => s3PT(v),
  sFT: (v) => sFT(v),
  sBeep: (v) => sBeep(v),
  sIll: (v, g) => sIll(v, g),
  sEff: (v) => sEff(v),
  sRub: (m) => sRub(m),
};
