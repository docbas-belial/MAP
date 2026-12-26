// ════════════ PLAYER CARDS ════════════
// File modularized for React + CardsView.jsx migration.
// Core rendering moved to components/cards/CardsView.jsx.
// This file provides helper functions and window bridge for the React component.

function gradeClass(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'gXII';if(k.includes('XI'))return'gXI';if(k.includes('IX'))return'gIX';if(k.includes('VIII'))return'gVIII';if(k.includes('VII'))return'gVII';if(k.includes('X'))return'gX';return'gOther'}
function gradeLabel(kelas){const k=(kelas||'').toUpperCase();if(k.includes('XII'))return'XII';if(k.includes('XI'))return'XI';if(k.includes('IX'))return'IX';if(k.includes('VIII'))return'VIII';if(k.includes('VII'))return'VII';if(k.includes('X'))return'X';return k.split(' ')[0]||'?'}
function gradeColorRGB(kelas){const g=gradeClass(kelas);return g==='gXII'?'245,197,24':g==='gXI'?'62,207,237':g==='gX'?'46,204,113':g==='gIX'?'139,92,246':g==='gVIII'?'236,72,153':g==='gVII'?'251,146,60':'148,163,184'}
function colorBar(v,hi,mid){if(!v&&v!==0)return'#333';if(v===0)return'#333';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function statColor(v,hi,mid){if(!v)return'#D4B4B9';return v>=hi?'#2ECC71':v>=mid?'#E8B800':'#E8445A'}
function momDeltaBadge(sortedMonths, getter, unit, lowerIsBetter, decimals){
  const vals = sortedMonths.map(getter).filter(v => v !== null && v !== undefined && !isNaN(v));
  if(vals.length < 2) return '';
  const prev = vals[vals.length - 2], curr = vals[vals.length - 1];
  const rawDiff = curr - prev;
  const diff = decimals ? +rawDiff.toFixed(decimals) : Math.round(rawDiff);
  if(diff === 0) return `<span style="font-size:10px;color:#D4B4B9;margin-left:5px;font-weight:600" title="vs previous month">• 0${unit}</span>`;
  const improved = lowerIsBetter ? diff < 0 : diff > 0;
  const col = improved ? '#2ECC71' : '#E8445A';
  const arrow = improved ? '↑' : '↓';
  const sign = diff > 0 ? '+' : '';
  return `<span style="font-size:10px;color:${col};margin-left:5px;font-weight:700" title="vs previous month">${arrow} ${sign}${diff}${unit}</span>`;
}
function attColor(v){return v>=80?'rgba(46,204,113,0.75)':v>=60?'rgba(245,197,24,0.75)':v>=30?'rgba(232,68,90,0.65)':'rgba(80,80,100,0.4)'}
function attTextColor(v){return '#FFFFFF'}
function perfLabel(v,type){
  if(type==='att'){if(v>=90)return['S','tag-s'];if(v>=80)return['A','tag-a'];if(v>=70)return['B+','tag-b'];if(v>=60)return['B','tag-b'];return['C','tag-c']}
  if(type==='shoot'){if(v>=70)return['S','tag-s'];if(v>=55)return['A','tag-a'];if(v>=45)return['B','tag-b'];if(v>0)return['C','tag-c'];return['—','tag-x']}
  if(type==='vo2'){if(v>=55)return['Elite','tag-s'];if(v>=48)return['Good','tag-a'];if(v>=38)return['Avg','tag-b'];if(v>15)return['Low','tag-c'];return['—','tag-x']}
  return['—','tag-x'];
}

// ── Data constants sudah dideklarasikan di public/js/core/config.js ───────────

// ── Helper functions ───────────────────────────────────────────────────────────
function escHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function matchAgeGrade(kelas, age){
  if(!age || age==='all') return true;
  const k=String(kelas||'').toUpperCase().trim().replace(/^KU-?/, 'U');
  const tg=String(age).toUpperCase().trim().replace(/^KU-?/, 'U');
  return k===tg || k===tg.replace(/^U/, '') || k.includes(tg);
}
function normalizeGradeLabel(kelas){
  const raw=String(kelas||'').trim();
  const k=raw.toUpperCase();
  if(k.includes('XII')) return 'XII';
  if(k.includes('XI')) return 'XI';
  if(k.includes('IX')) return 'IX';
  if(k.includes('VIII')) return 'VIII';
  if(k.includes('VII')) return 'VII';
  if(k==='X' || /^X(\s|$|[^I])/.test(k)) return 'X';
  return raw;
}
function matchGradeFilter(kelas, target){
  if(!target || target==='all') return true;
  if(KU_AGES.includes(target)) return matchAgeGrade(kelas, target);
  const raw=String(kelas||'').trim().toLowerCase();
  const tgt=String(target).trim().toLowerCase();
  if(raw===tgt) return true;
  return normalizeGradeLabel(kelas).toLowerCase()===tgt;
}
function getGradeOptionsForCat(cat){
  if(cat==='SMA') return KELAS_SMA;
  if(cat==='SMP') return KELAS_SMP;
  if(cat==='SEKOLAH') return KELAS_ALL;
  if(cat==='UNIV') return SEMESTERS;
  if(cat==='KU') return KU_AGES;
  if(cat==='ACADEMY'){
    if(typeof players==='undefined'||!Array.isArray(players)) return [];
    const set=new Set();
    players.forEach(p=>{
      if(p.__absSessions||p.team!=='ACADEMY') return;
      const g=(p.group_label||p.kelas||'').trim();
      if(g) set.add(g);
    });
    return [...set].sort((a,b)=>a.localeCompare(b));
  }
  return [...KELAS_SMA,...KELAS_SMP,...SEMESTERS,...KU_AGES];
}
function getGradeAllLabel(cat){
  if(cat==='KU') return 'All Ages (U8–U18)';
  if(cat==='ACADEMY') return 'All Groups';
  if(cat==='UNIV') return 'All Semesters';
  if(cat==='SMA'||cat==='SMP'||cat==='SEKOLAH') return 'All Grades';
  return 'All Grade / Sem';
}
function renderSeasonYearSelect(){
  if(typeof allSeasons==='undefined'||!Array.isArray(allSeasons)||!allSeasons.length) return '';
  return `<select class="cat-age-sel season-year-sel" onchange="switchSeason(this.value)" title="Filter Tahun / Season">`+
    allSeasons.map(s=>`<option value="${s.id}" ${s.id===currentSeasonId?'selected':''}>📅 ${escHtml(s.year||s.name)}</option>`).join('')+
    `</select>`;
}
function matchSchool(p, schoolVal){
  if(!schoolVal || schoolVal === 'all') return true;
  return (p.school_name || '').trim().toLowerCase() === schoolVal.trim().toLowerCase();
}
function getSchoolList(catFilter, genderFilter){
  const set = new Set();
  players.forEach(p => {
    if(p.__absSessions) return; // Skip session-only entries
    if(catFilter && catFilter !== 'all' && catFilter !== 'none'){
      if(catFilter === 'SEKOLAH'){ if(p.team !== 'SMA' && p.team !== 'SMP') return; }
      else if(p.team !== catFilter) return;
    }
    if(genderFilter && genderFilter !== 'all' && p.gender !== genderFilter) return;
    const sn = (p.school_name || '').trim();
    if(sn) set.add(sn);
  });
  return [...set].sort((a,b) => a.localeCompare(b));
}

// Scoring helpers (sAtt..totals) live in public/js/core/scoring.js (KPI-aware).

// ── Filter state (shim: sekarang dikelola React lewat bridge; cardCharts & kelasFilter ada di config.js) ──
let _cardCat = 'none', _cardGender = 'all', _cardSchool = 'all';

// ════════════ FILTER HANDLERS ════════════
// Shim: filter bar kini dirender React melalui CardsView.jsx + window.__mapCardsRefresh
function renderCardsCatBar() {
  if (typeof window.__mapCardsRefresh === 'function') window.__mapCardsRefresh();
}

function renderKelasButtons() {
  // Shim: kelas filter akan diperbarui oleh React melalui window.__mapCardsRefresh
  if (typeof window.__mapCardsRefresh === 'function') window.__mapCardsRefresh();
}

window.onCardCatChange=function(v){
  _cardCat=v; _cardGender='all'; _cardSchool='all'; kelasFilter='all';
  renderCardsCatBar();
};
window.onCardGenderChange=function(g){
  _cardGender=g; kelasFilter='all';
  renderCardsCatBar();
};
window.onCardAgeChange=function(a){
  kelasFilter=a||'all';
  renderCards();
};
window.onCardSchoolChange=function(s){
  _cardSchool=s||'all';
  renderCardsCatBar();
};

function renderCards() {
  // Shim: kartu akan dirender React melalui CardsView.jsx + window.__mapCardsBridge
  if (typeof window.__mapCardsRefresh === 'function') window.__mapCardsRefresh();
  return;
}

function setTeamFilter(t,btn){
  teamFilter=t;
  if(t==='all'){ _cardCat='all'; _cardGender='all'; }
  else {
    const tObj=TEAMS.find(x=>x.key===t);
    if(tObj){ _cardCat=tObj.team; _cardGender=tObj.gender; }
  }
  kelasFilter='all'; // reset kelas when switching team
  renderCardsCatBar();
  renderKelasButtons();
  renderCards();
}

function setKelasFilter(g,btn){
  kelasFilter=g;
  document.querySelectorAll('.filter-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  renderCards();
}

// ════════════ DOWNLOAD PLAYER CARD ════════════
function downloadCard(playerId, playerName) {
  if (typeof html2canvas !== 'function') { showToast('Export library not ready', 'err'); return; }
  const canvasEl = document.getElementById('prc_' + playerId);
  if (!canvasEl) { showToast('Card not found', 'err'); return; }
  const card = canvasEl.closest('.pcard');
  if (!card) { showToast('Card not found', 'err'); return; }

  const footer = card.querySelector('.pcard-footer');
  if (footer) footer.style.visibility = 'hidden';
  const editBtn = card.querySelector('.btn-edit-name');
  if (editBtn) editBtn.style.visibility = 'hidden';

  showToast('Processing image...');

  html2canvas(card, {
    backgroundColor: '#240914',
    scale: 2,
    useCORS: true,
    logging: false,
    onclone: function(doc) {
      var clonedCanvas = doc.getElementById('prc_' + playerId);
      if (clonedCanvas) {
        var clonedCard = clonedCanvas.closest('.pcard');
        if (clonedCard) {
          var fc = clonedCard.querySelector('.pcard-footer');
          if (fc) fc.style.visibility = 'hidden';
          var eb = clonedCard.querySelector('.btn-edit-name');
          if (eb) eb.style.visibility = 'hidden';
        }
      }
    }
  }).then(function(c) {
    if (footer) footer.style.visibility = '';
    if (editBtn) editBtn.style.visibility = '';
    var link = document.createElement('a');
    var safeName = String(playerName || 'player').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\-]/g, '') || 'player';
    link.download = 'Olifant_' + safeName + '.png';
    link.href = c.toDataURL('image/png');
    link.click();
    showToast('Player Card downloaded! ✓');
  }).catch(function(err) {
    if (footer) footer.style.visibility = '';
    if (editBtn) editBtn.style.visibility = '';
    showToast('Failed to download card', 'err');
    console.error(err);
  });
}

// ════════════ ADMIN / COACH EDIT PLAYER CARD MODAL ════════════
window.openEditCardModal = function(playerId) {
  const role = sessionStorage.getItem('mo_role');
  if (role !== 'admin' && role !== 'pelatih') return;
  const p = players.find(x => x.id === playerId);
  if (!p) return;

  let modal = document.getElementById('edit-card-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'edit-card-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:rgba(12,3,6,.88);z-index:999;display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto;';
    modal.innerHTML = `
      <div style="background:#38101A;border:1px solid rgba(245,197,24,0.35);border-radius:14px;padding:20px;max-width:410px;width:100%;color:#FAF0E6;margin:auto">
        <h3 style="font-family:\'Barlow Condensed\',sans-serif;font-weight:800;font-size:1.15rem;color:#E8B800;margin-bottom:14px;text-transform:uppercase;letter-spacing:.06em">Edit Player Details &amp; Evaluation</h3>
        <input type="hidden" id="ec-pid"/>
        <div id="ec-admin-fields">
          <div style="margin-bottom:10px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Player Name</label>
            <input id="ec-nama" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Grade / KU / Sem</label>
              <input id="ec-kelas" placeholder="e.g. XI / Sem 3 / U14" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Date of Birth</label>
              <input id="ec-dob" type="date" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
          </div>
          <div style="margin-bottom:10px">
            <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">School / University / Club</label>
            <input id="ec-school" placeholder="e.g. SMA Olifant" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Height (cm)</label>
              <input id="ec-height" type="number" placeholder="175" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
            <div>
              <label style="font-size:.63rem;text-transform:uppercase;color:#E2C8CC;display:block;margin-bottom:4px">Weight (kg)</label>
              <input id="ec-weight" type="number" placeholder="68" style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.18);border-radius:7px;color:#FAF0E6;font-size:.85rem"/>
            </div>
          </div>
        </div>
        <div style="margin-bottom:16px">
          <label style="font-size:.63rem;text-transform:uppercase;color:#F5C518;display:block;margin-bottom:4px;font-weight:700">Coach Evaluation Note</label>
          <textarea id="ec-note" rows="3" placeholder="e.g. Great perimeter shooting; focus on weak-hand layups & box-out." style="width:100%;padding:8px 10px;background:rgba(255,255,255,0.06);border:1px solid rgba(245,197,24,0.3);border-radius:7px;color:#FAF0E6;font-size:.82rem;font-family:inherit;resize:vertical"></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button onclick="document.getElementById('edit-card-modal').style.display='none'" style="padding:7px 14px;border:1px solid rgba(255,255,255,0.15);background:transparent;color:#FAF0E6;border-radius:6px;cursor:pointer;font-size:.75rem">Cancel</button>
          <button onclick="saveEditCardName()" style="padding:7px 16px;border:none;background:linear-gradient(135deg,#8C162A,#B82538);color:#fff;border-radius:6px;cursor:pointer;font-weight:700;font-size:.75rem">Save</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  document.getElementById('ec-pid').value = p.id;
  document.getElementById('ec-nama').value = p.nama || '';
  document.getElementById('ec-kelas').value = p.kelas || 'X';
  document.getElementById('ec-school').value = p.school_name || '';
  document.getElementById('ec-dob').value = p.birth_date || '';
  document.getElementById('ec-height').value = p.height_cm || '';
  document.getElementById('ec-weight').value = p.weight_kg || '';
  document.getElementById('ec-note').value = p.coach_note || '';
  const adminFields = document.getElementById('ec-admin-fields');
  if (adminFields) adminFields.style.display = role === 'admin' ? 'block' : 'none';
  modal.style.display = 'flex';
  setTimeout(() => document.getElementById(role === 'admin' ? 'ec-nama' : 'ec-note').focus(), 50);
};

window.saveEditCardName = function() {
  const role = sessionStorage.getItem('mo_role');
  const pid = document.getElementById('ec-pid').value;
  const p = players.find(x => x.id === pid);
  if (!p) return;

  if (role === 'admin') {
    const nama = document.getElementById('ec-nama').value.trim();
    const kelas = document.getElementById('ec-kelas').value.trim();
    if (!nama) {
      showToast('Name cannot be empty', 'err');
      return;
    }
    p.nama = nama;
    p.kelas = kelas;
    p.school_name = document.getElementById('ec-school').value.trim();
    p.birth_date = document.getElementById('ec-dob').value || '';
    p.height_cm = Number(document.getElementById('ec-height').value) || 0;
    p.weight_kg = Number(document.getElementById('ec-weight').value) || 0;
  }
  p.coach_note = document.getElementById('ec-note').value.trim();

  document.getElementById('edit-card-modal').style.display = 'none';
  savePlayers();
  renderDashboard();
  renderInputView();
  renderRosterView();
  renderCards();
  if (typeof renderAbsensiTable === 'function') renderAbsensiTable();
  showToast('Player details updated!', 'ok');
};

// ── Bridge untuk CardsView.jsx (React) ───────────────────────────────────────
window.__mapCardsBridge = {
  getState: () => ({ cat: _cardCat, gender: _cardGender, school: _cardSchool, kelas: kelasFilter }),
  setState: (newState) => {
    if (newState.cat !== undefined) { _cardCat = newState.cat; kelasFilter = 'all'; }
    if (newState.gender !== undefined) { _cardGender = newState.gender; }
    if (newState.school !== undefined) { _cardSchool = newState.school; }
    if (newState.kelas !== undefined) { kelasFilter = newState.kelas; }
    if (typeof window.__mapCardsRefresh === 'function') window.__mapCardsRefresh();
  },
  refresh: () => { if (typeof window.__mapCardsRefresh === 'function') window.__mapCardsRefresh(); },

  // Safely get filtered players, handling NaN/Infinity in calculations
  getFilteredPlayers: () => {
    const allPlayers = typeof players !== 'undefined' ? players : [];
    const role = typeof sessionStorage !== 'undefined' ? (sessionStorage.getItem('mo_role') || 'admin') : 'admin';
    if (role === 'pemain') {
      return allPlayers.filter(p => !p.__absSessions);
    }
    return allPlayers.filter(p => {
      if (p.__absSessions) return false; // Skip session-only entries
      // Apply team filter
      if (_cardCat && _cardCat !== 'all' && _cardCat !== 'none') {
        if (p.team !== _cardCat) return false;
      }
      // Apply gender filter
      if (_cardGender && _cardGender !== 'all') {
        if (p.gender !== _cardGender) return false;
      }
      // Apply school filter
      if (_cardSchool && _cardSchool !== 'all') {
        const pname = (p.school_name || '').trim().toLowerCase();
        const s = _cardSchool.trim().toLowerCase();
        if (pname !== s) return false;
      }
      // Apply grade/kelas filter
      if (kelasFilter && kelasFilter !== 'all') {
        if (!matchGradeFilter(p.kelas, kelasFilter)) return false;
      }
      return true;
    });
  },

  // Chart.js helper - destroy old chart before redrawing
  drawCardCharts: function() {
    if (!window.Chart) return;
    const gridEl = document.getElementById('playerGrid');
    if (!gridEl) return;
    const filtered = this.getFilteredPlayers();
    requestAnimationFrame(() => {
      if (!window.Chart) return;
      filtered.forEach(p => {
        const el = document.getElementById('prc_' + p.id);
        if (!el) return;
        // Destroy old chart if exists
        if (cardCharts[p.id]) {
          try { cardCharts[p.id].destroy(); } catch(e) {}
          delete cardCharts[p.id];
        }
        if (typeof window.Chart.getChart === 'function') {
          const existing = window.Chart.getChart(el);
          if (existing) {
            try { existing.destroy(); } catch(e) {}
          }
        }
        // Calculate radar values safely (no NaN / Infinity)
        const months = Array.isArray(p.months) ? p.months : [];
        const toNum = v => {
          if (v === '' || v === undefined || v === null) return null;
          const n = Number(v);
          return Number.isFinite(n) ? n : null;
        };
        const safeAvg = (arr, decimals) => {
          if (!arr.length) return 0;
          const res = arr.reduce((a, b) => a + b, 0) / arr.length;
          if (!Number.isFinite(res)) return 0;
          return decimals === 0 ? Math.round(res) : res;
        };

        const kpiProf = typeof window.resolveKpiProfile === 'function' ? window.resolveKpiProfile(p) : null;
        const enabledIds = kpiProf && kpiProf.config && Array.isArray(kpiProf.config.tests)
          ? kpiProf.config.tests.filter(t => t.enabled).map(t => t.id)
          : ['beep_test', 'illinois'];

        const illVals = months.map(m => toNum(m.illinois)).filter(v => v !== null && v > 5);
        const tTestVals = months.map(m => toNum(m.customTests && m.customTests.t_test)).filter(v => v !== null && v > 3);
        const laneVals = months.map(m => toNum(m.customTests && m.customTests.lane_agility)).filter(v => v !== null && v > 3);
        const illAvg = safeAvg(illVals);
        const altAgilAvg = illAvg > 5 ? illAvg : safeAvg(tTestVals.length ? tTestVals : laneVals);
        const agilityNorm = illAvg > 5
          ? Math.max(0, Math.min(Math.round((25 - illAvg) / 12 * 100), 100))
          : altAgilAvg > 3
            ? Math.max(0, Math.min(Math.round((16 - altAgilAvg) / 8 * 100), 100))
            : 0;

        const s2v = months.map(m => toNum(m.shoot2)).filter(v => v !== null && v > 0);
        const s3v = months.map(m => toNum(m.shoot3)).filter(v => v !== null && v > 0);
        const ftv = months.map(m => toNum(m.shootFT)).filter(v => v !== null && v > 0);
        const s2a = safeAvg(s2v, 0);
        const s3a = safeAvg(s3v, 0);
        const fta = safeAvg(ftv, 0);
        const vo2v = months.map(m => toNum(m.vo2)).filter(v => v !== null && v > 15);
        const vo2 = safeAvg(vo2v);
        const yoyoVals = months.map(m => toNum(m.customTests && m.customTests.yoyo_test)).filter(v => v !== null && v > 0);
        const yoyoAvg = safeAvg(yoyoVals);
        const vo2Norm = vo2 > 15
          ? Math.max(0, Math.min(Math.round((vo2 - 10) / 55 * 100), 100))
          : yoyoAvg > 0
            ? Math.max(0, Math.min(Math.round(yoyoAvg / 22 * 100), 100))
            : 0;

        const hasSpeed = enabledIds.includes('sprint_10m') || enabledIds.includes('sprint_20m');
        const sp10 = months.map(m => toNum(m.customTests && m.customTests.sprint_10m)).filter(v => v !== null && v > 0.5);
        const sp20 = months.map(m => toNum(m.customTests && m.customTests.sprint_20m)).filter(v => v !== null && v > 0.5);
        const is10m = enabledIds.includes('sprint_10m') || (!enabledIds.includes('sprint_20m') && sp10.length > 0);
        const speedAvg = safeAvg(is10m ? sp10 : sp20);
        const speedNorm = speedAvg > 0.5
          ? Math.max(0, Math.min(Math.round(((is10m ? 2.8 : 4.6) - speedAvg) / (is10m ? 1.3 : 1.8) * 100), 100))
          : 0;

        const hasExp = enabledIds.includes('standing_vertical') || enabledIds.includes('standing_broad');
        const vertVals = months.map(m => toNum(m.customTests && m.customTests.standing_vertical)).filter(v => v !== null && v > 5);
        const broadVals = months.map(m => toNum(m.customTests && m.customTests.standing_broad)).filter(v => v !== null && v > 30);
        const isVert = enabledIds.includes('standing_vertical') || (!enabledIds.includes('standing_broad') && vertVals.length > 0);
        const expAvg = safeAvg(isVert ? vertVals : broadVals);
        const expNorm = expAvg > 5
          ? Math.max(0, Math.min(Math.round(expAvg / (isVert ? 80 : 280) * 100), 100))
          : 0;

        // Sync radar color with card stat numbers
        const tierOf = (val, hi, mid, hasData) => {
          if (!hasData) return null;
          return val >= hi ? 2 : val >= mid ? 1 : 0;
        };
        const tierRGB = t => t === 2 ? '46,204,113' : t === 1 ? '245,197,24' : t === 0 ? '232,68,90' : '122,150,200';
        const tAgil = illAvg > 5
          ? tierOf(25 - illAvg, 8, 4, true)
          : tierOf(agilityNorm, 70, 45, altAgilAvg > 3);
        const t2PT = tierOf(s2a, 60, 45, s2a > 0);
        const t3PT = tierOf(s3a, 40, 30, s3a > 0);
        const tFT = tierOf(fta, 80, 60, fta > 0);
        const tVO2 = vo2 > 15
          ? tierOf(vo2, 55, 40, true)
          : tierOf(yoyoAvg, 18, 15, yoyoAvg > 0);

        const radarLabels = ['Agility', '2PT', '3PT', 'Free Throw', 'Endurance'];
        const radarData = [agilityNorm, s2a, s3a, fta, vo2Norm];
        const radarTiers = [tAgil, t2PT, t3PT, tFT, tVO2];
        const radarTipLabels = ['Agility (avg)', '2PT %', '3PT %', 'FT %', 'Endurance (norm)'];
        if (hasSpeed) {
          radarLabels.push('Speed');
          radarData.push(speedNorm);
          radarTiers.push(tierOf(speedNorm, 70, 45, speedAvg > 0.5));
          radarTipLabels.push('Speed (norm)');
        }
        if (hasExp) {
          radarLabels.push('Explosive');
          radarData.push(expNorm);
          radarTiers.push(tierOf(expAvg, isVert ? 55 : 220, isVert ? 40 : 185, expAvg > 5));
          radarTipLabels.push('Explosive (norm)');
        }

        const pointColors = radarTiers.map(t => `rgba(${tierRGB(t)},1)`);
        const validTiers = radarTiers.filter(t => t !== null);
        const avgTier = validTiers.length ? validTiers.reduce((a, b) => a + b, 0) / validTiers.length : null;
        const radarRGB = avgTier === null ? '122,150,200' : avgTier >= 1.5 ? '46,204,113' : avgTier >= 0.75 ? '245,197,24' : '232,68,90';

        cardCharts[p.id] = new window.Chart(el, {
          type: 'radar',
          data: {
            labels: radarLabels,
            datasets: [{
              data: radarData,
              borderColor: `rgba(${radarRGB},0.9)`,
              backgroundColor: `rgba(${radarRGB},0.14)`,
              pointBackgroundColor: pointColors,
              pointBorderColor: pointColors,
              borderWidth: 1.8,
              pointRadius: 3.5
            }]
          },
          options: {
            responsive: true,
            resizeDelay: 120,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: ctx => {
                    if (ctx.dataIndex === 0 && illAvg > 5) return ` ${radarTipLabels[0]}: ${ctx.raw} (${illAvg.toFixed(1)}s)`;
                    return ` ${radarTipLabels[ctx.dataIndex] || ctx.label}: ${ctx.raw}`;
                  }
                }
              }
            },
            scales: {
              r: {
                min: 0,
                max: 100,
                grid: { color: 'rgba(255,255,255,0.07)' },
                angleLines: { color: 'rgba(255,255,255,0.07)' },
                pointLabels: { color: '#D4B4B9', font: { size: 9, family: "'Barlow Condensed',sans-serif" } },
                ticks: { display: false }
              }
            }
          }
        });
      });
    });
  },

  // Bridge for React components to call
  teams: () => TEAMS,
  catOptions: () => CAT_OPTIONS,
  schools: (cat, gender) => {
    const set = new Set();
    players.forEach(p => {
      if (p.__absSessions) return; // Skip session-only entries
      if (cat && cat !== 'all' && cat !== 'none') {
        if (cat === 'SEKOLAH') { if (p.team !== 'SMA' && p.team !== 'SMP') return; }
        else if (p.team !== cat) return;
      }
      if (gender && gender !== 'all' && p.gender !== gender) return;
      const sn = (p.school_name || '').trim();
      if (sn) set.add(sn);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  },
  gradeOptions: getGradeOptionsForCat,
  gradeAllLabel: getGradeAllLabel,
  matchSchool: matchSchool,
  matchGradeFilter: matchGradeFilter,
  totals: (p) => {
    const t = (typeof totals !== 'undefined' ? totals(p) : null);
    if (!t) return { total: 0, att: 0, shoot: 0, phys: 0, scrim: 0, rubric: 0 };
    return {
      total: isFinite(t.total) ? t.total : 0,
      att: isFinite(t.att) ? t.att : 0,
      shoot: isFinite(t.shoot) ? t.shoot : 0,
      phys: isFinite(t.phys) ? t.phys : 0,
      scrim: isFinite(t.scrim) ? t.scrim : 0,
      rubric: isFinite(t.rubric) ? t.rubric : 0
    };
  },
  yearSelectHtml: () => renderSeasonYearSelect(),
  escHtml: escHtml
};

// Export cardCharts for Chart.js management
window.cardCharts = cardCharts;

// Expose helper functions to window for React components
window.downloadCard = downloadCard;
window.gradeClass = gradeClass;
window.gradeLabel = gradeLabel;
window.colorBar = colorBar;
window.statColor = statColor;
window.attColor = attColor;
window.perfLabel = perfLabel;
window.momDeltaBadge = momDeltaBadge;
window.escHtml = escHtml;
window.matchGradeFilter = matchGradeFilter;
window.matchSchool = matchSchool;
window.renderSeasonYearSelect = renderSeasonYearSelect;
window.getGradeOptionsForCat = getGradeOptionsForCat;
window.getGradeAllLabel = getGradeAllLabel;
window.getSchoolList = getSchoolList;
window.KU_AGES = KU_AGES;
window.TEAMS = TEAMS;
window.CAT_OPTIONS = CAT_OPTIONS;
window.MONTHS = MONTHS;