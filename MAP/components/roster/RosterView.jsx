'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// View Roster dipindahkan dari public/js/features/roster.js + app/body_markup.html.
// Komponen ini menempel ke #view-roster lewat portal dan memakai helper global
// yang sudah ada (totals, matchGradeFilter, matchSchool, renderCatFilterBar, showToast)
// agar perilakunya sama seperti versi lama.

const HEADER_FONT = "'Barlow Condensed',sans-serif";

export default function RosterView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [cat, setCat] = useState('none');
  const [gender, setGender] = useState('all');
  const [age, setAge] = useState('all');
  const [school, setSchool] = useState('all');
  const [version, setVersion] = useState(0);
  const catBarRef = useRef(null);

  // Tunggu container #view-roster dan bridge dari roster.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-roster');
      const b = window.__mapRosterBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Pemanggil lama (sync.js, nav.js, cards.js) tetap lewat renderRosterView() shim.
  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapRosterRefresh = refresh;
    return () => {
      if (window.__mapRosterRefresh === refresh) delete window.__mapRosterRefresh;
    };
  }, []);

  // Handler nama global yang dipanggil inline oleh renderCatFilterBar.
  useEffect(() => {
    window.onRosterCatChange = v => {
      setCat(v);
      setGender('all');
      setAge('all');
      setSchool('all');
    };
    window.onRosterGenderChange = g => setGender(g);
    window.onRosterAgeChange = a => setAge(a);
    window.onRosterSchoolChange = s => setSchool(s || 'all');
    return () => {
      delete window.onRosterCatChange;
      delete window.onRosterGenderChange;
      delete window.onRosterAgeChange;
      delete window.onRosterSchoolChange;
    };
  }, []);

  // Pelatih terkunci ke timnya sendiri (single tim) atau All Levels miliknya (multi tim).
  useEffect(() => {
    if (!bridge) return;
    const role = sessionStorage.getItem('mo_role') || 'admin';
    if (role !== 'pelatih') return;
    const myTims = String(sessionStorage.getItem('mo_tim') || '').split(',').map(s => s.trim()).filter(Boolean);
    if (myTims.length > 1) {
      setCat('all');
      setGender('all');
      return;
    }
    const firstTim = myTims[0] || '';
    const tObj = bridge.getTeams().find(t => t.key === firstTim || (firstTim === 'SMP-Putra' && t.key === 'SMP'));
    if (tObj) {
      setCat(tObj.team);
      setGender(tObj.gender);
    }
  }, [bridge, version]);

  // Filter bar dirender oleh helper lama ke container yang dikelola React.
  useEffect(() => {
    if (!bridge || !catBarRef.current) return;
    const role = sessionStorage.getItem('mo_role') || 'admin';
    const myTim = sessionStorage.getItem('mo_tim') || '';
    const scoped = role === 'pelatih' && !!myTim;
    window.renderCatFilterBar({
      containerId: 'roster-cat-bar',
      cat, gender, age, school,
      includePlaceholderCat: !scoped,
      includeAllCat: false,
      includeAllGender: true,
      showGradeFilter: true,
      scopedTeam: scoped ? myTim : '',
      onCatChange: 'onRosterCatChange',
      onGenderChange: 'onRosterGenderChange',
      onAgeChange: 'onRosterAgeChange',
      onSchoolChange: 'onRosterSchoolChange'
    });
  }, [bridge, cat, gender, age, school, version]);

  if (!target || !bridge) return null;

  const role = sessionStorage.getItem('mo_role') || 'admin';
  const players = bridge.getPlayers() || [];
  const groups = bridge.getGroups() || [];
  const totals = p => window.totals(p).total;
  const matchAge = p => window.matchGradeFilter(p.kelas, age);
  const matchSchool = p => window.matchSchool(p, school);

  const countForGroup = key => {
    const g = groups.find(x => x.key === key);
    if (!g) return 0;
    return players.filter(p => p.inRoster && g.filter(p)).length;
  };

  const myCoachTims = role === 'pelatih'
    ? String(sessionStorage.getItem('mo_tim') || '').split(',').map(s => s.trim()).filter(Boolean)
    : [];
  const teamsList = bridge.getTeams() || [];

  const visibleGroups = groups.filter(g => {
    if (myCoachTims.length > 0) {
      const tMeta = teamsList.find(t => t.tab === g.key);
      const tKey = tMeta ? tMeta.key : '';
      if (!myCoachTims.some(tm => tKey === tm || (tm === 'SMP-Putra' && tKey === 'SMP'))) return false;
    }
    if (cat !== 'all' && cat !== 'none' && g.team !== cat) return false;
    if (cat !== 'all' && cat !== 'none' && gender !== 'all' && g.gender !== gender) return false;
    return true;
  });

  const needsSelection = role !== 'pelatih' && cat === 'none' && school === 'all' && age === 'all';

  const chipParts = visibleGroups.map(g => {
    const n = countForGroup(g.key);
    return `${g.label.replace(/^[^ ]+ /, '').replace(' ', '\u00A0')}\u00A0${n}/12`;
  });

  const bump = () => setVersion(v => v + 1);

  const addToRoster = id => {
    const p = players.find(x => x.id === id);
    if (!p) return;
    const grp = groups.find(g => g.filter(p));
    if (!grp) {
      window.showToast('Player group not recognized', 'err');
      return;
    }
    const n = countForGroup(grp.key);
    if (n >= 12) {
      window.showToast(`Roster ${grp.label} is full (12/12)`, 'err');
      return;
    }
    p.inRoster = true;
    bridge.save();
    bump();
    window.showToast(`${p.nama} added to roster`);
  };

  const removeFromRoster = id => {
    const p = players.find(x => x.id === id);
    if (!p) return;
    p.inRoster = false;
    bridge.save();
    bump();
    window.showToast('Player removed from roster');
  };

  const autoSelectTop12 = () => {
    const scopeFilter = (p) => !p.__absSessions && matchSchool(p) && visibleGroups.some((g) => g.filter(p));
    players.filter(scopeFilter).forEach((p) => { p.inRoster = false; });
    visibleGroups.forEach(({ filter }) => {
      [...players]
        .filter((p) => !p.__absSessions && matchSchool(p) && filter(p))
        .sort((a, b) => totals(b) - totals(a))
        .slice(0, 12)
        .forEach((p) => { p.inRoster = true; });
    });
    bridge.save();
    bump();
    window.showToast('Auto-selected top 12 for visible team');
  };

  const clearRoster = () => {
    if (!confirm('Clear roster selections for the current filter?')) return;
    players
      .filter((p) => !p.__absSessions && matchSchool(p) && visibleGroups.some((g) => g.filter(p)))
      .forEach((p) => { p.inRoster = false; });
    bridge.save();
    bump();
    window.showToast('Roster cleared for current filter');
  };

  const renderGroup = g => {
    const inP = players
      .filter(p => p.inRoster && g.filter(p) && matchAge(p) && matchSchool(p))
      .sort((a, b) => totals(b) - totals(a));
    const outP = players
      .filter(p => !p.inRoster && g.filter(p) && matchAge(p) && matchSchool(p))
      .sort((a, b) => totals(b) - totals(a));
    const n = inP.length;
    const isFull = n >= 12;

    return (
      <div className="kard" key={g.key} style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <div style={{ fontFamily: HEADER_FONT, fontWeight: 800, fontSize: '.9rem', letterSpacing: '.1em', textTransform: 'uppercase', color: g.color }}>{g.label}</div>
          </div>
          <span style={{ fontFamily: HEADER_FONT, fontSize: '.9rem', color: g.color, fontWeight: 800 }}>{n}/12</span>
        </div>

        <div style={{ fontSize: '.58rem', fontWeight: 600, color: '#E8B800', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6, paddingBottom: 5, borderBottom: '1px solid rgba(245,197,24,0.12)' }}>In Roster</div>
        {inP.length ? inP.map((p, i) => {
          const s = window.totals(p);
          return (
            <div className="roster-player-row" key={p.id}>
              <div style={{ fontFamily: HEADER_FONT, fontWeight: 900, fontSize: '.95rem', color: '#E8B800', width: 18, textAlign: 'center', flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nama}</div>
                <div style={{ fontSize: '.58rem', color: '#EAD7CE', marginTop: 2 }}>{p.kelas}</div>
              </div>
              <div style={{ fontFamily: HEADER_FONT, fontWeight: 800, fontSize: '1rem', color: '#E8B800', flexShrink: 0 }}>{s.total}</div>
              <span className="pill-sel pill" style={{ fontSize: '.58rem', padding: '2px 6px' }} onClick={() => removeFromRoster(p.id)}>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </span>
            </div>
          );
        }) : (
          <div style={{ fontSize: '.72rem', color: '#D8B8BD', padding: '8px 0', fontStyle: 'italic' }}>None yet</div>
        )}

        <div style={{ fontSize: '.58rem', fontWeight: 600, color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.08em', marginTop: 10, marginBottom: 6, paddingBottom: 5, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>Not Selected</div>
        {outP.length ? outP.map(p => {
          const s = window.totals(p);
          return (
            <div className="roster-player-row" key={p.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nama}</div>
                <div style={{ fontSize: '.58rem', color: '#EAD7CE', marginTop: 2 }}>{p.kelas}</div>
              </div>
              <div style={{ fontFamily: HEADER_FONT, fontWeight: 700, fontSize: '.9rem', color: '#EAD7CE', flexShrink: 0 }}>{s.total}</div>
              {isFull ? (
                <span className="pill" style={{ fontSize: '.56rem', padding: '2px 5px', background: 'rgba(239,68,68,.08)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,.2)', cursor: 'default' }}>12/12</span>
              ) : (
                <span className="pill-sel pill" style={{ fontSize: '.56rem', padding: '2px 5px' }} onClick={() => addToRoster(p.id)}>+</span>
              )}
            </div>
          );
        }) : (
          <div style={{ fontSize: '.72rem', color: '#D8B8BD', padding: '8px 0', fontStyle: 'italic' }}>All selected</div>
        )}
      </div>
    );
  };

  const isPreview = typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem('mo_preview'));
  const isArchived = typeof document !== 'undefined' && (
    Boolean(document.getElementById('season-readonly-badge')) ||
    /archived/i.test(document.querySelector('#season-selector option:checked')?.textContent || '')
  );
  const canAddPlayer = (role === 'admin' || role === 'pelatih') && !isPreview && !isArchived;

  return createPortal(
    <>
      <div className="accent-line"></div>
      <div style={{ marginBottom: 13, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <div style={{ fontFamily: HEADER_FONT, fontWeight: 800, fontSize: '1.05rem', letterSpacing: '.1em', textTransform: 'uppercase' }}>Final 12 Roster (Per Team)</div>
          <div style={{ fontSize: '.7rem', color: '#EAD7CE', marginTop: 2 }}>Scrimmage &amp; Coach Rubric only active for rostered players · max 12 per team</div>
        </div>
        <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontFamily: HEADER_FONT, fontSize: '.82rem', color: '#E8B800', fontWeight: 800, letterSpacing: '.04em' }}>{needsSelection ? '-' : chipParts.join(' · ')}</span>
          {canAddPlayer && (
            <button type="button" className="btn-add" onClick={() => window.openModal && window.openModal()}>+ Add Player</button>
          )}
          <button className="btn-add" onClick={autoSelectTop12}>Auto Top 12</button>
          <button className="btn-ghost" onClick={clearRoster}>Clear All</button>
        </div>
      </div>

      <div className="cat-filter-bar" id="roster-cat-bar" ref={catBarRef}></div>

      {needsSelection ? (
        <div className="kard" style={{ padding: 40, textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem', gridColumn: '1/-1' }}>Select a Level or Team filter above to view the roster.</div>
      ) : (
        <div id="roster-tables-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 14 }}>
          {visibleGroups.map(renderGroup)}
        </div>
      )}
    </>
  , target);
}
