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
              label: resetCount > 0 ? `Reset Requests (${resetCount})` : 'Reset Requests',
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
                              Reset Requested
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
                            title="View app as this account (read-only)"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-2px', marginRight: 4 }}>
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            Preview
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '5px 10px', fontSize: '.7rem', marginRight: 4 }}
                          onClick={() => bridge.openAccountModal(a.id)}
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 4 }}>
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Edit / Password
                        </button>
                        <button
                          type="button"
                          className="btn-del"
                          style={{ padding: '5px 10px', fontSize: '.7rem' }}
                          onClick={() => bridge.deleteAccountItem(a.id)}
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 4 }}>
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                          Delete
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
