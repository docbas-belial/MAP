// ════════════ BULK MONTH MANAGER ════════════
let _bulkOpen = false;
let _bulkTab = 'del';
let _bulkAddMonth = '';
let _bulkAddYear = new Date().getFullYear();

function notifyBulkMonthView() {
  if (typeof window.__mapBulkMonthRefresh === 'function') {
    window.__mapBulkMonthRefresh();
  }
}

function openBulkMonthModal() {
  if (sessionStorage.getItem('mo_role') !== 'admin') {
    showToast('Hanya Admin yang bisa menggunakan fitur ini.', 'err');
    return;
  }
  _bulkOpen = true;
  _bulkTab = 'del';
  _bulkAddMonth = '';
  _bulkAddYear = new Date().getFullYear();
  notifyBulkMonthView();
}

function closeBulkMonthModal() {
  _bulkOpen = false;
  notifyBulkMonthView();
}

function setBulkTab(tab) {
  _bulkTab = tab || 'del';
  notifyBulkMonthView();
}

function getBulkDeleteEntries() {
  const ASM_FIELDS = ['shoot2', 'shoot2Made', 'shoot2Att', 'shoot3', 'shoot3Made', 'shoot3Att', 'shootFT', 'ftMade', 'ftAtt', 'beep', 'shuttle', 'illinois', 'vo2', 'eff', 'coach', 'hustle', 'iq', 'leadership'];
  const realPlayers = players.filter(p => !p.__absSessions);
  const monthMap = {};
  realPlayers.forEach(p => {
    p.months.forEach(m => {
      const yr = m.year || new Date().getFullYear();
      const key = m.label + '|' + yr;
      if (!monthMap[key]) monthMap[key] = { label: m.label, year: yr, count: 0, withAtt: 0, withAsm: 0 };
      monthMap[key].count++;
      if (m.att !== '') monthMap[key].withAtt++;
      if (ASM_FIELDS.some(f => m[f] !== '' && m[f] !== 0)) monthMap[key].withAsm++;
    });
  });

  return Object.values(monthMap).sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    return MONTHS.indexOf(a.label) - MONTHS.indexOf(b.label);
  });
}

function bulkDeleteMonth(label, year) {
  const realPlayers = players.filter(p => !p.__absSessions);
  const affected = realPlayers.filter(p => p.months.find(m => m.label === label && (m.year || new Date().getFullYear()) === year));
  const withData = affected.filter(p => {
    const m = p.months.find(x => x.label === label && (x.year || new Date().getFullYear()) === year);
    return m && (m.att !== '' || m.shoot2 !== '' || m.beep !== '' || m.eff !== '');
  });

  const konfirmasi = withData.length
    ? `Hapus bulan "${label} ${year}" dari ${affected.length} pemain?\n\n⚠ PERINGATAN: ${withData.length} pemain punya data yang akan ikut terhapus:\n${withData.slice(0, 5).map(p => '  • ' + p.nama).join('\n')}${withData.length > 5 ? '\n  ... dan ' + (withData.length - 5) + ' lainnya' : ''}\n\nTindakan ini tidak bisa dibatalkan.`
    : `Hapus bulan "${label} ${year}" dari ${affected.length} pemain?\n\nSemua bulan ini masih kosong (tidak ada data).`;

  if (!confirm(konfirmasi)) return;

  affected.forEach(p => {
    p.months = p.months.filter(m => !(m.label === label && (m.year || new Date().getFullYear()) === year));
    if (p.id === curId) {
      curMonth = p.months.length ? p.months[p.months.length - 1].id : null;
    }
  });

  savePlayers();

  if (curId) {
    const p = players.find(x => x.id === curId);
    if (p) {
      renderMonthTabs(p);
      if (curMonth) renderMonthForm(p, p.months.find(m => m.id === curMonth));
      else onPlayerSelect();
      updateStrip(p);
    }
  }

  notifyBulkMonthView();
  showToast(`✓ Bulan ${label} ${year} dihapus dari ${affected.length} pemain.`);
}

function bulkDeleteMonthData(label, year, type) {
  const ASM_FIELDS = ['shoot2', 'shoot2Made', 'shoot2Att', 'shoot3', 'shoot3Made', 'shoot3Att', 'shootFT', 'ftMade', 'ftAtt', 'beep', 'shuttle', 'illinois', 'vo2', 'eff', 'coach', 'hustle', 'iq', 'leadership'];
  const ASM_ZERO_FIELDS = ['coach', 'hustle', 'iq', 'leadership'];
  const typeLabel = type === 'att' ? 'absensi' : 'assessment';

  const realPlayers = players.filter(p => !p.__absSessions);
  const affected = realPlayers.filter(p => p.months.find(m => m.label === label && (m.year || new Date().getFullYear()) === year));

  const withData = affected.filter(p => {
    const m = p.months.find(x => x.label === label && (x.year || new Date().getFullYear()) === year);
    if (!m) return false;
    if (type === 'att') return m.att !== '';
    return ASM_FIELDS.some(f => m[f] !== '' && m[f] !== 0);
  });

  if (!withData.length) {
    showToast('Tidak ada data ' + typeLabel + ' di bulan ' + label + ' ' + year + '.', 'err');
    return;
  }

  const konfirmasi = 'Hapus data ' + typeLabel + ' bulan "' + label + ' ' + year + '" dari ' + affected.length + ' pemain?\n\n'
    + '\u26A0 ' + withData.length + ' pemain punya data ' + typeLabel + ' yang akan terhapus:'
    + '\n' + withData.slice(0, 5).map(p => '  \u2022 ' + p.nama).join('\n')
    + (withData.length > 5 ? '\n  ... dan ' + (withData.length - 5) + ' lainnya' : '')
    + '\n\nTindakan ini tidak bisa dibatalkan.';

  if (!confirm(konfirmasi)) return;

  affected.forEach(p => {
    const m = p.months.find(x => x.label === label && (x.year || new Date().getFullYear()) === year);
    if (!m) return;
    if (type === 'att') {
      m.att = '';
    } else {
      ASM_FIELDS.forEach(f => { m[f] = ASM_ZERO_FIELDS.includes(f) ? 0 : ''; });
    }
  });

  savePlayers();

  if (curId && curMonth) {
    const p = players.find(x => x.id === curId);
    const m = p && p.months.find(x => x.id === curMonth);
    if (p && m) renderMonthForm(p, m);
  }

  notifyBulkMonthView();
  showToast('\u2713 Data ' + typeLabel + ' ' + label + ' ' + year + ' dihapus dari ' + affected.length + ' pemain.');
}

function getBulkAddPreview(mn, yr) {
  if (!mn) return null;
  const realPlayers = players.filter(p => !p.__absSessions);
  const alreadyHave = realPlayers.filter(p => p.months.find(m => m.label === mn && (m.year || new Date().getFullYear()) === yr)).length;
  return {
    totalPlayers: realPlayers.length,
    alreadyHave,
    willAdd: realPlayers.length - alreadyHave
  };
}

function bulkAddMonth() {
  const mn = _bulkAddMonth;
  const yr = parseInt(_bulkAddYear, 10);
  if (!mn) {
    showToast('Pilih bulan terlebih dahulu.', 'err');
    return;
  }

  const realPlayers = players.filter(p => !p.__absSessions);
  let added = 0;
  realPlayers.forEach(p => {
    const alreadyHas = p.months.find(m => m.label === mn && (m.year || new Date().getFullYear()) === yr);
    if (!alreadyHas) {
      const m = blankMonth(mn, yr);
      p.months.push(m);
      if (p.id === curId) { curMonth = m.id; }
      added++;
    }
  });

  if (!added) {
    showToast(`Semua pemain sudah punya bulan ${mn} ${yr}.`, 'warn');
    return;
  }

  savePlayers();
  if (curId) {
    const p = players.find(x => x.id === curId);
    if (p) {
      renderMonthTabs(p);
      if (curMonth) renderMonthForm(p, p.months.find(m => m.id === curMonth));
      updateStrip(p);
    }
  }
  notifyBulkMonthView();
  showToast(`✓ Bulan ${mn} ${yr} ditambahkan ke ${added} pemain.`);
}

window.__mapBulkMonthBridge = {
  getState: () => ({
    open: _bulkOpen,
    tab: _bulkTab,
    addMonth: _bulkAddMonth,
    addYear: _bulkAddYear
  }),
  getMonths: () => (typeof MONTHS !== 'undefined' && Array.isArray(MONTHS) ? MONTHS : []),
  getYearOptions: () => {
    const yr = new Date().getFullYear();
    return [yr - 1, yr, yr + 1];
  },
  getDeleteEntries: getBulkDeleteEntries,
  getAddPreview: getBulkAddPreview,
  open: openBulkMonthModal,
  close: closeBulkMonthModal,
  setTab: setBulkTab,
  setAddMonth: val => {
    _bulkAddMonth = val || '';
    notifyBulkMonthView();
  },
  setAddYear: val => {
    _bulkAddYear = Number(val) || new Date().getFullYear();
    notifyBulkMonthView();
  },
  bulkDeleteMonth,
  bulkDeleteMonthData,
  bulkAddMonth
};
