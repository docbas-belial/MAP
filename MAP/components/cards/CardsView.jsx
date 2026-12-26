'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import PlayerNotesTargetsModal from '@/components/modals/PlayerNotesTargetsModal';
import { buildCardsModel } from './cardsHelpers';
import PlayerCard from './PlayerCard';

// View Cards dipindahkan dari public/js/features/cards.js + app/body_markup.html.
// Data, filter state, dan rendering kartu tetap di cards.js lewat window.__mapCardsBridge;
// komponen ini hanya mengurus UI React dan menempel ke #view-cards via portal.

export default function CardsView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [activePemainId, setActivePemainId] = useState('');
  const [notesTargetPlayer, setNotesTargetPlayer] = useState(null);

  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-cards');
      const b = window.__mapCardsBridge;
      if (el) setTarget(prev => prev || el);
      if (b) setBridge(prev => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const refresh = () => setVersion(v => v + 1);
    window.__mapCardsRefresh = refresh;
    return () => {
      if (window.__mapCardsRefresh === refresh) delete window.__mapCardsRefresh;
    };
  }, []);

  const model = (target && bridge) ? buildCardsModel(bridge) : null;
  const {
    isPemain = false,
    isCoach = false,
    isGuru = false,
    coachLevels = [],
    allowedGenders = ['Putra', 'Putri'],
    scoped,
    st,
    catOptions = [],
    schools = [],
    gradeOptions = [],
    gradeAllLabel = 'All',
    filteredPlayers = [],
    classButtons = {},
    yearSelectHtml = '',
  } = model || {};

  const searchedPlayers = !isPemain && searchTerm
    ? filteredPlayers.filter(p => (p.nama || '').toLowerCase().includes(searchTerm.toLowerCase()))
    : filteredPlayers;

  const gradeFilteredPlayers = isPemain || !st || st.kelas === 'all' || !st.kelas
    ? searchedPlayers
    : searchedPlayers.filter(p => {
        const kelasUpper = (p.kelas || '').toUpperCase();
        const targetUpper = st.kelas.toUpperCase();
        if (targetUpper === 'ALL' || targetUpper === 'ALL GRADES' || targetUpper === 'ALL GRADE / SEM') return true;
        if (targetUpper === 'ALL AGES (U12–U18)' || (window.KU_AGES && window.KU_AGES.includes(st.kelas))) {
          return (window.matchGradeFilter || (() => true))(p.kelas, st.kelas);
        }
        return kelasUpper.includes(targetUpper) || ((window.matchGradeFilter || (() => true))(p.kelas, st.kelas));
      });

  useEffect(() => {
    if (!bridge || !target) return;
    const timeoutId = setTimeout(() => {
      if (typeof bridge.drawCardCharts === 'function') bridge.drawCardCharts();
    }, 50);
    return () => clearTimeout(timeoutId);
  }, [version, bridge, target, searchTerm, activePemainId]);

  if (!target || !bridge) return null;

  const selectedPemainId = (isPemain && gradeFilteredPlayers.length > 1)
    ? (gradeFilteredPlayers.some(p => p.id === activePemainId) ? activePemainId : gradeFilteredPlayers[0].id)
    : '';
  const displayedPlayers = (isPemain && gradeFilteredPlayers.length > 1)
    ? gradeFilteredPlayers.filter(p => p.id === selectedPemainId)
    : gradeFilteredPlayers;

  const needsSelection = !scoped && !isCoach && !isGuru && st.cat === 'none' && st.school === 'all' && st.kelas === 'all';

  const handleClassBtnClick = (g) => {
    bridge.setState({ kelas: g });
    setTimeout(() => {
      const activeBtn = document.querySelector(`.filter-btn[data-kelas="${g}"]`);
      if (activeBtn) {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        activeBtn.classList.add('active');
      }
    }, 0);
  };

  return createPortal(
    <>
      <div className="accent-line"></div>

      {(!isPemain || yearSelectHtml) && (
        <div className="cards-controls">
          {yearSelectHtml && <span dangerouslySetInnerHTML={{ __html: yearSelectHtml }} />}

          {!isPemain && !scoped && (!(isCoach || isGuru) || coachLevels.length > 1) && (
            <select className="cat-sel" value={st.cat} onChange={e => bridge.setState({ cat: e.target.value, school: 'all', kelas: 'all' })}>
              {!(isCoach || isGuru) && <option value="none">Select Level</option>}
              <option value="all">All Levels</option>
              {catOptions.map(c => (
                <option key={c.val} value={c.val}>{c.label}</option>
              ))}
            </select>
          )}

          {!isPemain && !scoped && (
            <select
              className="cat-age-sel"
              style={{ borderColor: 'rgba(245,197,24,0.35)', color: '#FAF0E6' }}
              value={st.school}
              onChange={e => bridge.setState({ school: e.target.value })}
            >
              {(!(isCoach || isGuru) || schools.length > 1) && <option value="all">All Teams</option>}
              {schools.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}

          {!isPemain && (
            <select className="cat-age-sel" value={st.kelas} onChange={e => bridge.setState({ kelas: e.target.value })}>
              <option value="all">{gradeAllLabel}</option>
              {gradeOptions.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          )}

          {!isPemain && !scoped && ((isCoach || isGuru) ? allowedGenders.length > 1 : (st.cat !== 'none' || st.school !== 'all')) && (
            <div className="cat-sub-group">
              <button className={`cat-sub-btn ${st.gender === 'all' ? 'active' : ''}`} onClick={() => bridge.setState({ gender: 'all' })}>All</button>
              {allowedGenders.includes('Putra') && (
                <button className={`cat-sub-btn ${st.gender === 'Putra' ? 'active' : ''}`} onClick={() => bridge.setState({ gender: 'Putra' })}>Boys</button>
              )}
              {allowedGenders.includes('Putri') && (
                <button className={`cat-sub-btn ${st.gender === 'Putri' ? 'active' : ''}`} onClick={() => bridge.setState({ gender: 'Putri' })}>Girls</button>
              )}
              {((isCoach || isGuru) ? allowedGenders.includes('Mix') : st.cat === 'ACADEMY') && (
                <button className={`cat-sub-btn ${st.gender === 'Mix' ? 'active' : ''}`} onClick={() => bridge.setState({ gender: 'Mix' })}>Mix</button>
              )}
            </div>
          )}
        </div>
      )}

      {!isPemain && (() => {
        const role = typeof sessionStorage !== 'undefined' ? (sessionStorage.getItem('mo_role') || '') : '';
        const isPreview = typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem('mo_preview'));
        const isArchived = typeof document !== 'undefined' && (
          Boolean(document.getElementById('season-readonly-badge')) ||
          /archived/i.test(document.querySelector('#season-selector option:checked')?.textContent || '')
        );
        const canAddPlayer = (role === 'admin' || role === 'pelatih') && !isPreview && !isArchived;
        return (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
            <input
              type="text"
              className="search-box"
              placeholder="Search player name..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="btn-ghost" style={{ fontSize: '.75rem', padding: '6px 12px' }} onClick={() => setSearchTerm('')}>
                Clear
              </button>
            )}
            {canAddPlayer && (
              <button
                type="button"
                className="btn-add"
                style={{ marginLeft: 'auto', whiteSpace: 'nowrap' }}
                onClick={() => window.openModal && window.openModal()}
              >
                + Add Player
              </button>
            )}
          </div>
        );
      })()}

      {!isPemain && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <button className={`filter-btn ${st.kelas === 'all' ? 'active' : ''}`} data-kelas="all" onClick={() => bridge.setState({ kelas: 'all' })}>
            <span className="grade-label">All</span>
          </button>
          {Object.entries(classButtons).map(([grade, { count }]) => (
            <button
              key={grade}
              className={`filter-btn ${st.kelas === grade ? 'active' : ''}`}
              data-kelas={grade}
              onClick={() => handleClassBtnClick(grade)}
            >
              <span className="grade-label">{grade}</span>
              <span style={{ fontSize: '10px', marginLeft: 6, opacity: 0.7 }}>{count}</span>
            </button>
          ))}
        </div>
      )}

      {isPemain && gradeFilteredPlayers.length > 1 && (
        <div className="cat-sub-group" style={{ marginBottom: 14, display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
          {gradeFilteredPlayers.map(prof => {
            const isClub = String(prof.team || '').toUpperCase() === 'KU';
            const label = `${prof.school_name || prof.team} (${prof.team}${prof.kelas ? ` · ${prof.kelas}` : ''})`;
            return (
              <button
                key={prof.id}
                type="button"
                className={`cat-sub-btn ${prof.id === selectedPemainId ? 'active' : ''}`}
                onClick={() => setActivePemainId(prof.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <div id="playerGrid" className="cards-grid">
        {needsSelection ? (
          <div className="cards-empty">
            Please select a Level or Tim filter above to view player cards.
          </div>
        ) : displayedPlayers.length === 0 ? (
          <div className="cards-empty">
            No players found for this filter.
          </div>
        ) : (
          displayedPlayers.map((p, idx) => (
            <PlayerCard
              key={p.id}
              p={p}
              idx={idx}
              onOpenNotesTargets={setNotesTargetPlayer}
            />
          ))
        )}
      </div>

      {notesTargetPlayer && (
        <PlayerNotesTargetsModal
          player={notesTargetPlayer}
          onClose={() => setNotesTargetPlayer(null)}
        />
      )}
    </>,
    target
  );
}
