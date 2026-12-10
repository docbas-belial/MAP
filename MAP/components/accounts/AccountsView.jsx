'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// View Account Center dipindahkan dari public/js/features/accounts.js + app/body_markup.html.
// Data, cache, filter, dan API mutasi tetap di accounts.js lewat window.__mapAccountsBridge;
// komponen ini mengurus UI React dan menempel ke #view-accounts (serta modal ke document.body) via portal.

const ROLE_BADGE = {
  pemain:  { label: 'Player',  bg: 'rgba(245,197,24,0.16)', color: '#F5C518', border: 'rgba(245,197,24,0.35)' },
  pelatih: { label: 'Coach',   bg: 'rgba(184,37,56,0.28)', color: '#FCA5A5', border: 'rgba(184,37,56,0.5)' },
  guru:    { label: 'Teacher', bg: 'rgba(46,204,113,0.16)', color: '#7EE2A8', border: 'rgba(46,204,113,0.35)' }
};

function getGradeOptions(kat) {
  if (kat === 'SMA') return ['XII', 'XI', 'X'];
  if (kat === 'SMP') return ['IX', 'VIII', 'VII'];
  if (kat === 'UNIV') return [1, 2, 3, 4, 5, 6, 7, 8].map(n => `Sem ${n}`);
  if (kat === 'KU') return ['U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18'];
  return ['XII', 'XI', 'X'];
}

function getDefaultGrade(kat) {
  if (kat === 'SMA') return 'X';
  if (kat === 'SMP') return 'VII';
  if (kat === 'UNIV') return 'Sem 1';
  if (kat === 'KU') return 'U12';
  return 'X';
}

function createInitialForm(account) {
  if (!account) {
    return {
      id: '',
      role: 'pemain',
      nama: '',
      username: '',
      password: '',
      asalSekolah: '',
      nick: '',
      statsToken: '',
      kat: 'SMA',
      gender: 'Putra',
      kelas: 'X',
      dob: '',
      tinggi: '',
      berat: '',
      coachTim: 'SMA-Putra',
      coachKu: 'all',
      coachClub: ''
    };
  }
  return {
    id: String(account.id || ''),
    role: account.role || 'pemain',
    nama: account.name || '',
    username: account.username || '',
    password: '',
    asalSekolah: account.school_name || account.players?.school_name || '',
    nick: account.players?.name || '',
    statsToken: account.players?.stats_token || '',
    kat: 'SMA',
    gender: 'Putra',
    kelas: 'X',
    dob: '',
    tinggi: '',
    berat: '',
    coachTim: account.team || 'SMA-Putra',
    coachKu: account.ku_age || 'all',
    coachClub: account.club_name || ''
  };
}

function AccountModal({ modalAccount, bridge }) {
  const [form, setForm] = useState(() => createInitialForm(modalAccount));
  const [saving, setSaving] = useState(false);

  const isEdit = Boolean(form.id);
  const gradeOptions = getGradeOptions(form.kat);

  const updateField = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleKatChange = value => {
    setForm(prev => ({
      ...prev,
      kat: value,
      kelas: getDefaultGrade(value)
    }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        id: form.id || undefined,
        role: form.role,
        nama: form.nama.trim(),
        username: form.username.trim(),
        password: form.password,
        asalSekolah: form.asalSekolah.trim()
      };
      if (form.role === 'pemain') {
        payload.pemain = form.nick.trim();
        payload.statsToken = form.statsToken.trim();
        if (!form.id) {
          payload.pemainTim = (form.kat === 'SMP' && form.gender === 'Putra')
            ? 'SMP'
            : `${form.kat}-${form.gender}`;
          payload.pemainKelas = form.kelas;
          payload.tanggalLahir = form.dob;
          payload.tinggiBadan = form.tinggi;
          payload.beratBadan = form.berat;
        }
      } else if (form.role === 'pelatih') {
        payload.tim = form.coachTim;
        payload.asalClub = form.coachClub.trim();
        if (form.coachTim.indexOf('KU-') === 0) {
          payload.kuAge = form.coachKu;
        }
      }
      await bridge.saveAccount(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      id="ac-modal-bg"
      className="ac-modal-overlay open"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(12,3,6,.92)',
        zIndex: 210,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 20,
        overflowY: 'auto'
      }}
      onClick={e => {
        if (e.target === e.currentTarget) bridge.closeAccountModal();
      }}
    >
      <div
        style={{
          background: '#38101A',
          border: '1px solid rgba(245,197,24,0.3)',
          borderRadius: 16,
          padding: 22,
          width: '100%',
          maxWidth: 440,
          margin: 'auto'
        }}
      >
        <div className="modal-ttl" id="ac-modal-title">
          {isEdit
            ? `Edit Account (${modalAccount?.name || modalAccount?.username || ''})`
            : 'Add New Account'}
        </div>
        <form id="ac-form" onSubmit={handleSubmit}>
          <input type="hidden" id="ac-id" value={form.id} />

          <label className="fl">Role</label>
          <select
            className="fi"
            id="ac-role"
            value={form.role}
            disabled={isEdit}
            onChange={e => updateField('role', e.target.value)}
          >
            <option value="pemain">Player</option>
            <option value="pelatih">Coach</option>
            <option value="guru">Teacher</option>
          </select>

          <label className="fl">Full Name</label>
          <input
            className="fi"
            id="ac-nama"
            type="text"
            placeholder="Full name"
            required
            value={form.nama}
            onChange={e => updateField('nama', e.target.value)}
          />

          <label className="fl">Username</label>
          <input
            className="fi"
            id="ac-username"
            type="text"
            placeholder="Login username"
            required
            value={form.username}
            onChange={e => updateField('username', e.target.value)}
          />

          <label className="fl" id="ac-pass-lbl">
            {isEdit ? 'New Password (Optional)' : 'Password'}
          </label>
          <input
            className="fi"
            id="ac-password"
            type="password"
            required={!isEdit}
            placeholder={isEdit ? 'Leave blank to keep current password' : 'Enter password'}
            value={form.password}
            onChange={e => updateField('password', e.target.value)}
          />

          {form.role === 'pemain' ? (
            <div id="ac-fields-pemain">
              <label className="fl">Player Name (Nickname / Card Name)</label>
              <input
                className="fi"
                id="ac-p-nick"
                type="text"
                placeholder="e.g. Adesta"
                value={form.nick}
                onChange={e => updateField('nick', e.target.value)}
              />
              <label className="fl">
                StatsYour Link / Token{' '}
                <span style={{ color: '#B89096', fontWeight: 400 }}>(statsyour.vercel.app)</span>
              </label>
              <input
                className="fi"
                id="ac-p-stats-token"
                type="text"
                placeholder="https://statsyour.vercel.app/api/player-report?token=... or token"
                value={form.statsToken}
                onChange={e => updateField('statsToken', e.target.value)}
              />
              {!isEdit ? (
                <div id="ac-pemain-create-only">
                  <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 8 }}>
                    <div>
                      <label className="fl">Level</label>
                      <select
                        className="fi"
                        id="ac-p-kat"
                        value={form.kat}
                        onChange={e => handleKatChange(e.target.value)}
                      >
                        <option value="SMA">Senior High School</option>
                        <option value="SMP">Junior High School</option>
                        <option value="UNIV">University</option>
                        <option value="KU">Club / Age Group</option>
                      </select>
                    </div>
                    <div>
                      <label className="fl">Division</label>
                      <select
                        className="fi"
                        id="ac-p-gender"
                        value={form.gender}
                        onChange={e => updateField('gender', e.target.value)}
                      >
                        <option value="Putra">Boys</option>
                        <option value="Putri">Girls</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label className="fl">Grade / Age / Sem</label>
                      <select
                        className="fi"
                        id="ac-p-kelas"
                        value={form.kelas}
                        onChange={e => updateField('kelas', e.target.value)}
                      >
                        {gradeOptions.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="fl">Date of Birth</label>
                      <input
                        className="fi"
                        id="ac-p-dob"
                        type="date"
                        value={form.dob}
                        onChange={e => updateField('dob', e.target.value)}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div>
                      <label className="fl">Height (cm)</label>
                      <input
                        className="fi"
                        id="ac-p-tinggi"
                        type="number"
                        placeholder="175"
                        value={form.tinggi}
                        onChange={e => updateField('tinggi', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="fl">Weight (kg)</label>
                      <input
                        className="fi"
                        id="ac-p-berat"
                        type="number"
                        placeholder="68"
                        value={form.berat}
                        onChange={e => updateField('berat', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {form.role === 'pelatih' ? (
            <div id="ac-fields-pelatih">
              <label className="fl">Coached Team</label>
              <select
                className="fi"
                id="ac-coach-tim"
                value={form.coachTim}
                onChange={e => updateField('coachTim', e.target.value)}
              >
                <option value="SMA-Putra">Senior Boys</option>
                <option value="SMA-Putri">Senior Girls</option>
                <option value="SMP">Junior Boys</option>
                <option value="SMP-Putri">Junior Girls</option>
                <option value="UNIV-Putra">Univ Boys</option>
                <option value="UNIV-Putri">Univ Girls</option>
                <option value="KU-Putra">Club Boys (KU)</option>
                <option value="KU-Putri">Club Girls (KU)</option>
              </select>
              {form.coachTim.indexOf('KU-') === 0 ? (
                <div id="ac-coach-ku-wrap">
                  <label className="fl">Age Group (U12 - U18)</label>
                  <select
                    className="fi"
                    id="ac-coach-ku"
                    value={form.coachKu}
                    onChange={e => updateField('coachKu', e.target.value)}
                  >
                    <option value="all">All Ages (U12 - U18)</option>
                    {['U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18'].map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              ) : null}
              <label className="fl">Club Name</label>
              <input
                className="fi"
                id="ac-coach-club"
                type="text"
                placeholder="e.g. Olifant Basketball Club"
                value={form.coachClub}
                onChange={e => updateField('coachClub', e.target.value)}
              />
            </div>
          ) : null}

          <div id="ac-school-wrap">
            <label className="fl">Tim (School / University / Club)</label>
            <input
              className="fi"
              id="ac-school"
              type="text"
              placeholder="e.g. SMA Olifant"
              value={form.asalSekolah}
              onChange={e => updateField('asalSekolah', e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <button type="submit" className="btn-save" style={{ flex: 1 }} disabled={saving}>
              {saving ? 'Saving...' : 'Save Account'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => bridge.closeAccountModal()}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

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
            lineHeight: 1
          }}>
            ACCOUNT CENTER
          </div>
          <div style={{
            fontFamily: "'Barlow Condensed',sans-serif",
            fontSize: '.7rem',
            letterSpacing: 2.5,
            color: '#EAD7CE',
            textTransform: 'uppercase',
            marginTop: 2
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
              label: resetCount > 0 ? `🔔 Reset Requests (${resetCount})` : '🔔 Reset Requests'
            }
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
                                border: '1px solid rgba(239,68,68,0.45)'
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
                            border: `1px solid ${rb.border}`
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
