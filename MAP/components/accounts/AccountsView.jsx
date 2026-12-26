'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ROLE_BADGE } from './accountHelpers';
import AccountModal from './AccountModal';

// View Account Center dipindahkan dari public/js/features/accounts.js + app/body_markup.html.
// Data, cache, filter, dan API mutasi tetap di accounts.js lewat window.__mapAccountsBridge;
// komponen ini mengurus UI React dan menempel ke #view-accounts (serta modal ke document.body) via portal.

export default function AccountsView() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const catBarRef = useRef(null);

  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('view-accounts');
      const b = window.__mapAccountsBridge;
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
    window.__mapAccountsRefresh = refresh;
    return () => {
      if (window.__mapAccountsRefresh === refresh) delete window.__mapAccountsRefresh;
    };
  }, []);

  useEffect(() => {
    if (!bridge || !target || !catBarRef.current) return;
    bridge.renderCatBar();
  }, [bridge, target, version]);

  const state = bridge ? bridge.getState() : null;
  const modalOpen = Boolean(state?.modal?.open);
  const modalAccount = state?.modal?.account || null;
  const modalKey = `${state?.modal?.nonce || 0}:${modalAccount?.id || 'new'}`;

  if (!target || !bridge || !state) return null;

  const { filtered, resetCount } = bridge.getModel();

  const viewContent = (
    <>
      <div className="accent-line" />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <div>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif",
            fontSize: '1.7rem',
            letterSpacing: 4,
            background: 'linear-gradient(135deg,#FAF0E6 30%,#F5C518)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            lineHeight: 1,
          }}>
            ACCOUNT CENTER
          </div>
          <div style={{
            fontFamily: "'Barlow Condensed',sans-serif",
            fontSize: '.7rem',
            letterSpacing: 2.5,
            color: '#EAD7CE',
            textTransform: 'uppercase',
            marginTop: 2,
          }}>
            Manage Player, Coach &amp; Teacher Accounts ·{' '}
            <span id="ac-total-count" style={{ color: '#F5C518' }}>{filtered.length} accounts</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn-add" onClick={() => bridge.openAccountModal()}>+ Add Account</button>
          <button type="button" className="btn-ghost" onClick={() => bridge.openQuickPlayerModal()}>+ Quick Player Data</button>
        </div>
      </div>

      <div className="cat-filter-bar" id="ac-cat-bar" ref={catBarRef} style={{ marginBottom: 12 }} />

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <div className="tab-bar" id="ac-role-tabs" style={{ marginBottom: 0, flex: 1, minWidth: 260 }}>
          {[
            { key: 'all', label: 'All' },
            { key: 'pemain', label: 'Player' },
            { key: 'pelatih', label: 'Coach' },
            { key: 'guru', label: 'Teacher' },
            {
              key: 'reset',
              id: 'ac-reset-tab',
              label: resetCount > 0 ? `🔔 Reset Requests (${resetCount})` : '🔔 Reset Requests',
            },
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              id={tab.id}
              className={`tab-btn${state.roleFilter === tab.key ? ' active' : ''}`}
              onClick={() => bridge.setRoleFilter(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <input
          className="search-box"
          type="text"
          id="ac-search"
          placeholder="Search name, username, tim…"
          value={state.search}
          onChange={e => bridge.setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
        />
      </div>

      <div className="kard" style={{ padding: 12 }} id="accounts-list">
        {state.loading ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#D8B8BD', fontSize: '.82rem' }}>
            Loading accounts...
          </div>
        ) : state.error ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#FCA5A5', fontSize: '.82rem' }}>
            {state.error}
          </div>
        ) : !filtered.length ? (
          <div style={{ padding: 36, textAlign: 'center', color: '#D8B8BD', fontSize: '.82rem' }}>
            No accounts match the current filter.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="lb-table" style={{ minWidth: 680 }}>
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Username</th>
                  <th>Role</th>
                  <th>Details (Level / Tim)</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(a => {
                  const rb = ROLE_BADGE[a.role] || ROLE_BADGE.pemain;
                  const details = [];
                  if (a.role === 'pemain') {
                    if (a.players?.name) details.push('Card: ' + a.players.name);
                    if (a.players?.team) details.push(a.players.team + ' ' + (a.players.gender || ''));
                    if (a.players?.grade) details.push(a.players.grade);
                    if (a.school_name || a.players?.school_name) details.push(a.school_name || a.players.school_name);
                  } else if (a.role === 'pelatih') {
                    if (a.team) details.push('Team: ' + a.team);
                    if (a.ku_age && a.ku_age !== 'all') details.push(a.ku_age);
                    if (a.club_name) details.push('Club: ' + a.club_name);
                    if (a.school_name) details.push('School: ' + a.school_name);
                  } else if (a.role === 'guru') {
                    if (a.school_name) details.push('School: ' + a.school_name);
                  }

                  return (
                    <tr key={a.id} className="lb-row" style={{ cursor: 'default' }}>
                      <td style={{ fontWeight: 700, color: '#FAF0E6' }}>
                        {a.name || '—'}
                        {a.reset_requested ? (
                          <div style={{ marginTop: 4 }}>
                            <span
                              className="pill"
                              style={{
                                background: 'rgba(239,68,68,0.2)',
                                color: '#FCA5A5',
                                border: '1px solid rgba(239,68,68,0.45)',
                              }}
                            >
                              🔔 Reset Requested
                            </span>
                            {a.reset_note ? (
                              <span style={{ fontSize: '.68rem', color: '#F5C518', marginLeft: 4 }}>
                                {a.reset_note}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ color: '#EAD7CE', fontFamily: 'monospace', fontSize: '.78rem' }}>
                        {a.username}
                      </td>
                      <td>
                        <span
                          className="pill"
                          style={{
                            background: rb.bg,
                            color: rb.color,
                            border: `1px solid ${rb.border}`,
                          }}
                        >
                          {rb.label}
                        </span>
                      </td>
                      <td style={{ fontSize: '.75rem', color: '#EAD7CE', whiteSpace: 'normal', maxWidth: 300 }}>
                        {details.join(' · ') || '—'}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {(a.role === 'pelatih' || a.role === 'guru' || a.role === 'pemain') ? (
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '5px 10px', fontSize: '.7rem', marginRight: 4 }}
                            onClick={() => bridge.startRolePreview(a.id)}
                            title="Lihat aplikasi sebagai akun ini (hanya baca)"
                          >
                            👁 Preview
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '5px 10px', fontSize: '.7rem', marginRight: 4 }}
                          onClick={() => bridge.openAccountModal(a.id)}
                        >
                          ✎ Edit / Password
                        </button>
                        <button
                          type="button"
                          className="btn-del"
                          style={{ padding: '5px 10px', fontSize: '.7rem' }}
                          onClick={() => bridge.deleteAccountItem(a.id)}
                        >
                          🗑 Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {createPortal(viewContent, target)}
      {modalOpen && typeof document !== 'undefined'
        ? createPortal(<AccountModal key={modalKey} modalAccount={modalAccount} bridge={bridge} />, document.body)
        : null}
    </>
  );
}
