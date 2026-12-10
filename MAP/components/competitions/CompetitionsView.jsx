'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import CompetitionsTimTab from './CompetitionsTimTab';
import CompetitionsPlayerTab, { PlayerDetailSection } from './CompetitionsPlayerTab';

// View Competitions dipindahkan dari public/js/features/competitions.js + app/body_markup.html.
// Data, fetch API, dan kalkulasi box-score tetap di competitions.js lewat window.__mapCompetitionsBridge;
// komponen ini mengurus UI React dan menempel ke #view-competitions via portal.

export default function CompetitionsView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [, setVersion] = useState(0);
  const [tokenInput, setTokenInput] = useState('');

  // Tunggu container #view-competitions dan bridge dari competitions.js siap.
  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-competitions');
      const b = window.__mapCompetitionsBridge;
      if (el) setTarget((prev) => prev || el);
      if (b) setBridge((prev) => prev || b);
      tries += 1;
      if ((!el || !b) && tries < 600) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Daftarkan callback refresh untuk shim di competitions.js.
  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    window.__mapCompetitionsRefresh = refresh;
    return () => {
      if (window.__mapCompetitionsRefresh === refresh) {
        window.__mapCompetitionsRefresh = null;
      }
    };
  }, []);

  const state = bridge ? bridge.getState() : null;
  const filteredAdminPlayers = bridge ? bridge.getAdminTokenFilteredPlayers() : [];
  const selectedAdminPlayer =
    state && state.adminTokPlayerId
      ? filteredAdminPlayers.find((p) => p.id === state.adminTokPlayerId) || null
      : null;

  useEffect(() => {
    setTokenInput(selectedAdminPlayer?.stats_token || '');
  }, [selectedAdminPlayer?.id, selectedAdminPlayer?.stats_token]);

  if (!target || !bridge || !state) return null;

  const isAdmin = state.role === 'admin';
  const isCoach = state.role === 'pelatih';
  const isPlayer = state.role === 'pemain';
  const withStats = state.players.filter((p) => p.has_stats_token || p.stats_cache);

  const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'];
  const genderOpts = state.adminTokCat ? ['Putra', 'Putri'] : [];
  const schoolOpts =
    state.adminTokCat && state.adminTokGender
      ? [
          ...new Set(
            state.players
              .filter(
                (p) => p.team === state.adminTokCat && p.gender === state.adminTokGender
              )
              .map((p) => String(p.school_name || '').trim())
              .filter(Boolean)
          ),
        ].sort()
      : [];

  return createPortal(
    <>
      <div className="accent-line"></div>
      <div id="comp-root">
        {state.loading ? (
          <div className="comp-empty">Memuat data statistik kompetisi...</div>
        ) : state.error ? (
          <div className="comp-empty" style={{ color: '#FCA5A5' }}>
            {state.error}
          </div>
        ) : (
          <div className="comp-shell">
            {(isAdmin || isCoach) && (
              <div className="comp-top-bar">
                <div
                  className="comp-subtabs"
                  role="tablist"
                  aria-label="Navigasi Statistik Kompetisi"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.subTab === 'tim' ? 'true' : 'false'}
                    className={`comp-subtab-btn${state.subTab === 'tim' ? ' active' : ''}`}
                    onClick={() => bridge.setSubTab('tim')}
                  >
                    Tim
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.subTab === 'player' ? 'true' : 'false'}
                    className={`comp-subtab-btn${state.subTab === 'player' ? ' active' : ''}`}
                    onClick={() => bridge.setSubTab('player')}
                  >
                    Player
                  </button>
                </div>
                <div className="comp-actions">
                  {isAdmin && (
                    <button
                      type="button"
                      className="comp-btn-dark"
                      aria-expanded={state.adminTokenPanelOpen ? 'true' : 'false'}
                      onClick={() =>
                        bridge.setAdminTokenPanelOpen(!state.adminTokenPanelOpen)
                      }
                    >
                      {state.adminTokenPanelOpen
                        ? 'Tutup Input Link ▴'
                        : 'Input Link Pemain ▾'}
                    </button>
                  )}
                  {!isPlayer && withStats.length > 0 && (
                    <button
                      type="button"
                      className="comp-btn-orange"
                      disabled={state.syncingId === 'all'}
                      onClick={() => bridge.syncCompetitionPlayer('all')}
                    >
                      {state.syncingId === 'all' ? 'Syncing...' : '↻ Sync All'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {isAdmin && state.adminTokenPanelOpen && (
              <div className="comp-admin-token-box">
                <div className="comp-admin-token-head">
                  <span
                    style={{
                      fontFamily: "'Barlow Condensed',sans-serif",
                      fontWeight: 800,
                      fontSize: '.92rem',
                      letterSpacing: '.06em',
                      textTransform: 'uppercase',
                      color: '#FF8A3D',
                    }}
                  >
                    Input Link Pemain
                  </span>
                  <button
                    type="button"
                    onClick={() => bridge.setAdminTokenPanelOpen(false)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#C7B3B8',
                      fontSize: '.74rem',
                      cursor: 'pointer',
                    }}
                  >
                    Tutup
                  </button>
                </div>
                <div className="comp-admin-token-row">
                  <select
                    className="comp-select"
                    aria-label="Pilih Level"
                    value={state.adminTokCat}
                    onChange={(e) => bridge.setAdminTokCat(e.target.value)}
                  >
                    <option value="">-- Pilih Level --</option>
                    {levelOpts.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    className="comp-select"
                    aria-label="Pilih Gender"
                    disabled={!state.adminTokCat}
                    value={state.adminTokGender}
                    onChange={(e) => bridge.setAdminTokGender(e.target.value)}
                  >
                    <option value="">-- Pilih Gender --</option>
                    {genderOpts.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select
                    className="comp-select"
                    aria-label="Pilih Tim"
                    disabled={!state.adminTokGender}
                    value={state.adminTokSchool}
                    onChange={(e) => bridge.setAdminTokSchool(e.target.value)}
                  >
                    <option value="">-- Pilih Tim --</option>
                    {schoolOpts.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <select
                    className="comp-select"
                    id="comp-admin-player-sel"
                    aria-label="Pilih Nama Pemain"
                    disabled={!state.adminTokSchool}
                    value={selectedAdminPlayer ? selectedAdminPlayer.id : ''}
                    onChange={(e) => bridge.setAdminTokPlayerId(e.target.value)}
                  >
                    <option value="">
                      {!state.adminTokSchool
                        ? '-- Pilih Nama Pemain --'
                        : filteredAdminPlayers.length
                          ? '-- Pilih Nama Pemain --'
                          : 'Tidak ada pemain'}
                    </option>
                    {filteredAdminPlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.grade ? ` (${p.grade})` : ''}
                        {p.has_stats_token ? ' ✓' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedAdminPlayer ? (
                  <div className="comp-admin-token-row">
                    <input
                      className="comp-input"
                      id="comp-admin-token-input"
                      type="text"
                      style={{ flex: 1, minWidth: 220 }}
                      placeholder="Paste link https://statsyour.vercel.app/api/player-report?token=... atau token"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="comp-btn-orange"
                      id="comp-admin-token-save"
                      disabled={state.savingToken}
                      onClick={() =>
                        bridge.saveAdminPlayerStatsToken(
                          selectedAdminPlayer.id,
                          tokenInput
                        )
                      }
                    >
                      {state.savingToken ? 'Saving...' : 'Save & Sync'}
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: '.74rem', color: '#A8969B' }}>
                    Pilih Level, Gender, Tim, lalu Nama Pemain untuk menampilkan input Link /
                    Token.
                  </div>
                )}
              </div>
            )}

            {isAdmin || isCoach ? (
              state.subTab === 'tim' ? (
                <CompetitionsTimTab bridge={bridge} state={state} withStats={withStats} />
              ) : (
                <CompetitionsPlayerTab bridge={bridge} state={state} withStats={withStats} />
              )
            ) : (
              <PlayerDetailSection
                bridge={bridge}
                state={state}
                pool={state.players}
                isPlayer={true}
              />
            )}
          </div>
        )}
      </div>
    </>,
    target
  );
}
