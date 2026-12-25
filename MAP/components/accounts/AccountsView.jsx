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

function splitCsv(value) {
  return String(value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function InstitutionSelectInput({ id, value, options, placeholder, onChange }) {
  const [customMode, setCustomMode] = useState(false);
  const hasOptions = Array.isArray(options) && options.length > 0;
  const trimmedVal = String(value || '').trim();
  const inOptions = !trimmedVal || options.some(o => o.toLowerCase() === trimmedVal.toLowerCase());
  const matchedOption = trimmedVal
    ? (options.find(o => o.toLowerCase() === trimmedVal.toLowerCase()) || trimmedVal)
    : '';

  if (customMode || !hasOptions) {
    return (
      <div>
        <input
          className="fi"
          id={id}
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          autoFocus={customMode}
        />
        {hasOptions ? (
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            style={{
              marginTop: 4,
              fontSize: '.66rem',
              color: '#F5C518',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer'
            }}
          >
            ← Pick from registered list
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <select
      className="fi"
      id={id}
      value={matchedOption}
      onChange={e => {
        const next = e.target.value;
        if (next === '__CUSTOM__') {
          setCustomMode(true);
          onChange('');
        } else {
          onChange(next);
        }
      }}
    >
      <option value="">-- Select School / Club --</option>
      {options.map(opt => (
        <option key={opt} value={opt}>{opt}</option>
      ))}
      {!inOptions ? (
        <option value={trimmedVal}>{trimmedVal} (Unlisted)</option>
      ) : null}
      <option value="__CUSTOM__">+ Type New School / Club...</option>
    </select>
  );
}

function buildInitialCoachScopes(account) {
  if (!account) {
    return [{ tim: 'SMA-Putra', kuAge: 'all', org: '' }];
  }
  const teams = splitCsv(account.team);
  const schools = splitCsv(account.school_name);
  const clubs = splitCsv(account.club_name);
  const kuAges = splitCsv(account.ku_age);
  if (!teams.length) {
    return [{ tim: 'SMA-Putra', kuAge: 'all', org: schools[0] || clubs[0] || '' }];
  }
  let sIdx = 0;
  let cIdx = 0;
  let kIdx = 0;
  return teams.map(tim => {
    const isKu = tim.indexOf('KU-') === 0;
    const org = isKu
      ? (clubs[cIdx++] || schools[sIdx++] || '')
      : (schools[sIdx++] || clubs[cIdx++] || '');
    const kuAge = isKu ? (kuAges[kIdx++] || 'all') : 'all';
    return { tim, kuAge, org };
  });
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
      linkedPlayerId: '',
      linkSearch: '',
      linkedMode: 'existing',
      linkNewTim: 'KU-Putra',
      linkNewKelas: 'U16',
      linkNewOrg: '',
      kat: 'SMA',
      gender: 'Putra',
      kelas: 'X',
      dob: '',
      tinggi: '',
      berat: '',
      coachScopes: buildInitialCoachScopes(null)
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
    linkedPlayerId: splitCsv(account.linked_player_ids)[0] || '',
    linkSearch: '',
    linkedMode: 'existing',
    linkNewTim: 'KU-Putra',
    linkNewKelas: 'U16',
    linkNewOrg: '',
    kat: 'SMA',
    gender: 'Putra',
    kelas: 'X',
    dob: '',
    tinggi: '',
    berat: '',
    coachScopes: buildInitialCoachScopes(account)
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
        if (form.linkedMode === 'create') {
          payload.createLinkedProfile = {
            tim: form.linkNewTim,
            kelas: form.linkNewKelas,
            org: form.linkNewOrg.trim()
          };
        } else {
          payload.linkedPlayerIds = form.linkedPlayerId || '';
        }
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
        const scopes = (form.coachScopes || []).length
          ? form.coachScopes
          : [{ tim: 'SMA-Putra', kuAge: 'all', org: '' }];
        payload.tim = scopes.map(s => s.tim).join(', ');
        payload.asalSekolah = scopes
          .filter(s => s.tim.indexOf('KU-') !== 0 && s.org.trim())
          .map(s => s.org.trim())
          .join(', ');
        payload.asalClub = scopes
          .filter(s => s.tim.indexOf('KU-') === 0 && s.org.trim())
          .map(s => s.org.trim())
          .join(', ');
        payload.kuAge = scopes.some(s => s.tim.indexOf('KU-') === 0)
          ? scopes.filter(s => s.tim.indexOf('KU-') === 0).map(s => s.kuAge || 'all').join(', ')
          : '';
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
              <label className="fl">
                Link 2nd Profile{' '}
                <span style={{ color: '#B89096', fontWeight: 400 }}>(School / Club - Optional)</span>
              </label>
              {form.linkedMode === 'create' ? (
                <div
                  style={{
                    padding: '10px',
                    marginBottom: 8,
                    borderRadius: 8,
                    border: '1px solid rgba(245,197,24,.3)',
                    background: 'rgba(0,0,0,.22)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: '.66rem', fontWeight: 700, color: '#F5C518', letterSpacing: .4 }}>
                      + CREATE &amp; LINK 2ND PROFILE
                    </span>
                    <button
                      type="button"
                      onClick={() => setForm(prev => ({ ...prev, linkedMode: 'existing', linkedPlayerId: '' }))}
                      style={{
                        fontSize: '.65rem',
                        color: '#D4B4B9',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer'
                      }}
                    >
                      ← Pick existing
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 8 }}>
                    <select
                      className="fi"
                      id="ac-p-link-tim"
                      value={form.linkNewTim}
                      onChange={e => {
                        const t = e.target.value;
                        const kat = t.split('-')[0];
                        setForm(prev => ({
                          ...prev,
                          linkNewTim: t,
                          linkNewKelas: kat === 'KU' ? 'U16' : getDefaultGrade(kat)
                        }));
                      }}
                    >
                      <option value="KU-Putra">Club Boys (KU)</option>
                      <option value="KU-Putri">Club Girls (KU)</option>
                      <option value="ACADEMY-Putra">Academy Putra (LTAD)</option>
                      <option value="ACADEMY-Putri">Academy Putri (LTAD)</option>
                      <option value="ACADEMY-Mix">Academy Mix (LTAD)</option>
                      <option value="SMA-Putra">Senior Boys</option>
                      <option value="SMA-Putri">Senior Girls</option>
                      <option value="SMP">Junior Boys</option>
                      <option value="SMP-Putri">Junior Girls</option>
                      <option value="UNIV-Putra">Univ Boys</option>
                      <option value="UNIV-Putri">Univ Girls</option>
                    </select>
                    <select
                      className="fi"
                      id="ac-p-link-kelas"
                      value={form.linkNewKelas}
                      onChange={e => updateField('linkNewKelas', e.target.value)}
                    >
                      {getGradeOptions(form.linkNewTim.split('-')[0]).map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                  <InstitutionSelectInput
                    id="ac-p-link-org"
                    value={form.linkNewOrg}
                    options={bridge.getKnownInstitutions ? bridge.getKnownInstitutions() : []}
                    placeholder="Club / School Name (e.g. Spartan)"
                    onChange={val => updateField('linkNewOrg', val)}
                  />
                </div>
              ) : (
                <div>
                  <select
                    className="fi"
                    id="ac-p-linked"
                    value={form.linkedPlayerId}
                    onChange={e => {
                      if (e.target.value === '__CREATE_NEW__') {
                        setForm(prev => ({ ...prev, linkedMode: 'create', linkedPlayerId: '' }));
                      } else {
                        updateField('linkedPlayerId', e.target.value);
                      }
                    }}
                  >
                    <option value="">-- None (Single Profile) --</option>
                    {form.linkedPlayerId ? (() => {
                      const cur = (bridge.getKnownPlayers ? bridge.getKnownPlayers() : [])
                        .find(p => p.id === form.linkedPlayerId);
                      const lbl = cur
                        ? `${cur.nama} · ${cur.team}${cur.gender ? `-${cur.gender}` : ''}${cur.kelas ? ` (${cur.kelas})` : ''}${cur.school_name ? ` · ${cur.school_name}` : ''}`
                        : `Linked Profile (${form.linkedPlayerId.slice(0, 8)}...)`;
                      return <option value={form.linkedPlayerId}>{lbl}</option>;
                    })() : null}
                    <option value="__CREATE_NEW__">+ Create &amp; Link New Profile (Club / School)...</option>
                  </select>
                </div>
              )}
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label className="fl" style={{ marginBottom: 0 }}>Coached Teams &amp; Institutions</label>
                <button
                  type="button"
                  onClick={() => updateField('coachScopes', [
                    ...(form.coachScopes || []),
                    { tim: 'SMA-Putra', kuAge: 'all', org: '' }
                  ])}
                  style={{
                    fontSize: '.68rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 6,
                    border: '1px solid rgba(245,197,24,.45)',
                    background: 'rgba(245,197,24,.12)',
                    color: '#F5C518',
                    cursor: 'pointer'
                  }}
                >
                  + Add Team
                </button>
              </div>
              {(form.coachScopes || []).map((sc, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px',
                    marginBottom: 8,
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,.1)',
                    background: 'rgba(0,0,0,.22)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: '.66rem', fontWeight: 700, color: '#D4B4B9', letterSpacing: .5 }}>
                      TEAM #{idx + 1}
                    </span>
                    {(form.coachScopes || []).length > 1 ? (
                      <button
                        type="button"
                        onClick={() => updateField('coachScopes', form.coachScopes.filter((_, i) => i !== idx))}
                        style={{
                          fontSize: '.65rem',
                          color: '#FCA5A5',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer'
                        }}
                      >
                        ✕ Remove
                      </button>
                    ) : null}
                  </div>
                  <select
                    className="fi"
                    id={idx === 0 ? 'ac-coach-tim' : `ac-coach-tim-${idx}`}
                    value={sc.tim}
                    onChange={e => {
                      const next = form.coachScopes.map((item, i) => i === idx ? { ...item, tim: e.target.value } : item);
                      updateField('coachScopes', next);
                    }}
                  >
                    <option value="SMA-Putra">Senior Boys</option>
                    <option value="SMA-Putri">Senior Girls</option>
                    <option value="SMP">Junior Boys</option>
                    <option value="SMP-Putri">Junior Girls</option>
                    <option value="UNIV-Putra">Univ Boys</option>
                    <option value="UNIV-Putri">Univ Girls</option>
                    <option value="KU-Putra">Club Boys (KU)</option>
                    <option value="KU-Putri">Club Girls (KU)</option>
                    <option value="ACADEMY-Putra">Academy Putra (LTAD)</option>
                    <option value="ACADEMY-Putri">Academy Putri (LTAD)</option>
                    <option value="ACADEMY-Mix">Academy Mix (LTAD)</option>
                  </select>
                  {sc.tim.indexOf('KU-') === 0 ? (
                    <select
                      className="fi"
                      id={idx === 0 ? 'ac-coach-ku' : `ac-coach-ku-${idx}`}
                      value={sc.kuAge || 'all'}
                      onChange={e => {
                        const next = form.coachScopes.map((item, i) => i === idx ? { ...item, kuAge: e.target.value } : item);
                        updateField('coachScopes', next);
                      }}
                    >
                      <option value="all">All Ages (U12 - U18)</option>
                      {['U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18'].map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  ) : null}
                  <InstitutionSelectInput
                    id={idx === 0 ? 'ac-coach-club' : `ac-coach-org-${idx}`}
                    value={sc.org}
                    options={bridge.getKnownInstitutions ? bridge.getKnownInstitutions() : []}
                    placeholder={sc.tim.indexOf('KU-') === 0 ? 'Club Name (e.g. Olifant Basketball Club)' : 'School / Univ Name (e.g. Olifant School, UII)'}
                    onChange={val => {
                      const next = form.coachScopes.map((item, i) => i === idx ? { ...item, org: val } : item);
                      updateField('coachScopes', next);
                    }}
                  />
                </div>
              ))}
            </div>
          ) : null}

          {form.role !== 'pelatih' ? (
            <div id="ac-school-wrap">
              <label className="fl">Tim (School / University / Club)</label>
              <InstitutionSelectInput
                id="ac-school"
                value={form.asalSekolah}
                options={bridge.getKnownInstitutions ? bridge.getKnownInstitutions() : []}
                placeholder="e.g. Olifant School"
                onChange={val => updateField('asalSekolah', val)}
              />
            </div>
          ) : null}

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
