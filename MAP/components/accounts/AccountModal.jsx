'use client';

import { useState } from 'react';
import { getGradeOptions, getDefaultGrade, createInitialForm } from './accountHelpers';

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
              cursor: 'pointer',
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

export default function AccountModal({ modalAccount, bridge }) {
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
      kelas: getDefaultGrade(value),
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
        asalSekolah: form.asalSekolah.trim(),
      };
      if (form.role === 'pemain') {
        payload.pemain = form.nick.trim();
        payload.statsToken = form.statsToken.trim();
        if (form.linkedMode === 'create') {
          payload.createLinkedProfile = {
            tim: form.linkNewTim,
            kelas: form.linkNewKelas,
            org: form.linkNewOrg.trim(),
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
        overflowY: 'auto',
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
          margin: 'auto',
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
                    background: 'rgba(0,0,0,.22)',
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
                        cursor: 'pointer',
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
                          linkNewKelas: kat === 'KU' ? 'U16' : getDefaultGrade(kat),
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
                    {form.linkNewTim.startsWith('ACADEMY-') ? (
                      <input
                        className="fi"
                        id="ac-p-link-kelas"
                        type="text"
                        placeholder="Group label (optional)"
                        value={form.linkNewKelas}
                        onChange={e => updateField('linkNewKelas', e.target.value)}
                      />
                    ) : (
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
                    )}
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
                    { tim: 'SMA-Putra', kuAge: 'all', org: '' },
                  ])}
                  style={{
                    fontSize: '.68rem',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 6,
                    border: '1px solid rgba(245,197,24,.45)',
                    background: 'rgba(245,197,24,.12)',
                    color: '#F5C518',
                    cursor: 'pointer',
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
                    background: 'rgba(0,0,0,.22)',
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
                          cursor: 'pointer',
                        }}
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ display: 'inline-block', verticalAlign: '-1px', marginRight: 3 }}>
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                        Remove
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
