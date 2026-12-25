'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACADEMY_LTAD_STAGES } from '@/lib/kpi-engine';

// Modal Quick Add Player dipindahkan dari app/body_markup.html + public/js/features/roster.js.
// State & mutasi pemain tetap di roster.js lewat window.__mapQuickAddBridge;
// komponen ini merender #modal-box ke #modal-bg via createPortal.

const TEAM_OPTIONS = [
  { value: 'SMA|Putra', label: '🔵 Senior Boys (SMA Putra)' },
  { value: 'SMA|Putri', label: '🟠 Senior Girls (SMA Putri)' },
  { value: 'SMP|Putra', label: '🟣 Junior Boys (SMP Putra)' },
  { value: 'SMP|Putri', label: '🩷 Junior Girls (SMP Putri)' },
  { value: 'UNIV|Putra', label: '🔷 Univ Putra' },
  { value: 'UNIV|Putri', label: '🟡 Univ Putri' },
  { value: 'KU|Putra', label: '🟢 KU Putra (12–18 th)' },
  { value: 'KU|Putri', label: '🔴 KU Putri (12–18 th)' },
  { value: 'ACADEMY|Putra', label: '⭐ Academy Putra (LTAD)' },
  { value: 'ACADEMY|Putri', label: '🌟 Academy Putri (LTAD)' },
  { value: 'ACADEMY|Mix', label: '✨ Academy Mix (FUNdamentals / Learn to Train)' },
];

const TIM_CODE_TO_TEAMGENDERS = {
  'sma-putra': ['SMA|Putra'],
  'sma-putri': ['SMA|Putri'],
  smp: ['SMP|Putra'],
  'smp-putra': ['SMP|Putra'],
  'smp-putri': ['SMP|Putri'],
  'univ-putra': ['UNIV|Putra'],
  'univ-putri': ['UNIV|Putri'],
  'ku-putra': ['KU|Putra'],
  'ku-putri': ['KU|Putri'],
  academy: ['ACADEMY|Putra', 'ACADEMY|Putri', 'ACADEMY|Mix'],
  'academy-putra': ['ACADEMY|Putra'],
  'academy-putri': ['ACADEMY|Putri'],
  'academy-mix': ['ACADEMY|Mix'],
};

function splitList(value) {
  return String(value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

function readCoachScope() {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    return { isCoach: false, orgs: [], teamValues: [] };
  }
  const role = sessionStorage.getItem('mo_role') || '';
  if (role !== 'pelatih') {
    return { isCoach: false, orgs: [], teamValues: [] };
  }
  const orgs = [
    ...new Set([
      ...splitList(sessionStorage.getItem('mo_sekolah')),
      ...splitList(sessionStorage.getItem('mo_club')),
    ]),
  ];
  const rawTims = splitList(sessionStorage.getItem('mo_tim'));
  const teamValues = [];
  rawTims.forEach(code => {
    const mapped = TIM_CODE_TO_TEAMGENDERS[code.toLowerCase()];
    if (mapped) {
      mapped.forEach(v => {
        if (!teamValues.includes(v)) teamValues.push(v);
      });
    }
  });
  return { isCoach: true, orgs, teamValues };
}

const INITIAL_FORM = {
  nama: '',
  kelas: '',
  group_label: '',
  ltad_stage: 'fundamentals',
  school_name: '',
  birth_date: '',
  height_cm: '',
  weight_kg: '',
  teamgender: 'SMA|Putra'
};

export default function QuickAddModal() {
  const [target, setTarget] = useState(null);
  const [bridge, setBridge] = useState(null);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const lastNonceRef = useRef(-1);

  useEffect(() => {
    let raf;
    let tries = 0;
    const tick = () => {
      const el = document.getElementById('modal-bg');
      const b = window.__mapQuickAddBridge;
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
    window.__mapQuickAddRefresh = refresh;
    return () => {
      if (window.__mapQuickAddRefresh === refresh) delete window.__mapQuickAddRefresh;
    };
  }, []);

  const state = bridge ? bridge.getState() : null;
  const open = Boolean(state?.open);
  const nonce = state?.nonce ?? 0;

  useEffect(() => {
    if (!target) return;
    target.classList.toggle('open', open);
  }, [target, open, version]);

  const coachScope = useMemo(() => readCoachScope(), [open, nonce]);
  const isCoach = coachScope.isCoach;

  useEffect(() => {
    if (!open) return;
    if (lastNonceRef.current !== nonce) {
      lastNonceRef.current = nonce;
      const scope = readCoachScope();
      setForm({
        ...INITIAL_FORM,
        school_name: scope.isCoach && scope.orgs.length > 0 ? scope.orgs[0] : '',
        teamgender: scope.isCoach && scope.teamValues.length > 0 ? scope.teamValues[0] : INITIAL_FORM.teamgender,
      });
    }
  }, [open, nonce]);

  const duplicateMatch = useMemo(() => {
    const cleanName = form.nama.trim().toLowerCase();
    if (cleanName.length < 3 || typeof window === 'undefined' || !Array.isArray(window.players)) return null;
    const cleanOrg = form.school_name.trim().toLowerCase();
    return window.players.find(p => {
      const pName = String(p?.nama || '').trim().toLowerCase();
      if (!pName) return false;
      const nameHit = pName === cleanName || (cleanName.length >= 4 && (pName.includes(cleanName) || cleanName.includes(pName)));
      if (!nameHit) return false;
      if (!cleanOrg) return true;
      return String(p?.school_name || '').trim().toLowerCase() === cleanOrg;
    }) || null;
  }, [form.nama, form.school_name]);

  if (!target || !bridge) return null;

  const updateField = (key, value) => {
    setForm(prev => {
      const next = { ...prev, [key]: value };
      if (key === 'ltad_stage') {
        const st = ACADEMY_LTAD_STAGES.find(s => s.id === value);
        if (st && !st.allowMix && next.teamgender === 'ACADEMY|Mix') {
          next.teamgender = 'ACADEMY|Putra';
        }
      }
      return next;
    });
  };

  const isAcademy = form.teamgender.startsWith('ACADEMY|');
  const activeLtad = ACADEMY_LTAD_STAGES.find(s => s.id === form.ltad_stage);
  const canMixAcademy = Boolean(activeLtad?.allowMix);
  const availableTeamOptions = TEAM_OPTIONS.filter(opt => {
    if (isCoach && coachScope.teamValues.length > 0 && !coachScope.teamValues.includes(opt.value)) {
      return false;
    }
    if (opt.value === 'ACADEMY|Mix' && isAcademy && !canMixAcademy) {
      return false;
    }
    return true;
  });

  return createPortal(
    <div id="modal-box">
      <div className="modal-ttl">Add New Player</div>
      <label className="fl">Full Name</label>
      <input
        className="fi"
        id="m-name"
        type="text"
        placeholder="e.g. Jordan Smith"
        value={form.nama}
        onChange={e => updateField('nama', e.target.value)}
      />
      {duplicateMatch && (
        <div style={{ fontSize: '.72rem', color: '#F5C518', marginTop: -6, marginBottom: 8 }}>
          ⚠ Nama mirip sudah ada: <strong>{duplicateMatch.nama}</strong> ({duplicateMatch.school_name || duplicateMatch.team})
        </div>
      )}
      <label className="fl">{isAcademy ? 'Custom Group Label (Academy)' : 'Grade / KU / Sem'}</label>
      {isAcademy ? (
        <>
          <input
            className="fi"
            id="m-group-label"
            type="text"
            placeholder="e.g. Batch A / Junior Elite"
            value={form.group_label}
            onChange={e => updateField('group_label', e.target.value)}
          />
          <label className="fl">Tahap LTAD (FIBA)</label>
          <select
            className="fi"
            id="m-ltad-stage"
            value={form.ltad_stage}
            onChange={e => updateField('ltad_stage', e.target.value)}
          >
            {ACADEMY_LTAD_STAGES.map(st => (
              <option key={st.id} value={st.id}>{st.label}</option>
            ))}
          </select>
        </>
      ) : (
        <input
          className="fi"
          id="m-class"
          type="text"
          placeholder="e.g. XI / Sem 3 / U14"
          value={form.kelas}
          onChange={e => updateField('kelas', e.target.value)}
        />
      )}
      <label className="fl">Tim (School / University / Club / Academy)</label>
      {isCoach && coachScope.orgs.length > 0 ? (
        coachScope.orgs.length === 1 ? (
          <input
            className="fi"
            id="m-school"
            type="text"
            value={coachScope.orgs[0]}
            disabled
            style={{ opacity: 0.75, cursor: 'not-allowed' }}
          />
        ) : (
          <select
            className="fi"
            id="m-school"
            value={form.school_name}
            onChange={e => updateField('school_name', e.target.value)}
          >
            {coachScope.orgs.map(org => (
              <option key={org} value={org}>{org}</option>
            ))}
          </select>
        )
      ) : (
        <input
          className="fi"
          id="m-school"
          type="text"
          placeholder="e.g. SMA Olifant"
          value={form.school_name}
          onChange={e => updateField('school_name', e.target.value)}
        />
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div>
          <label className="fl">Date of Birth</label>
          <input
            className="fi"
            id="m-dob"
            type="date"
            value={form.birth_date}
            onChange={e => updateField('birth_date', e.target.value)}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <div>
            <label className="fl">Height</label>
            <input
              className="fi"
              id="m-height"
              type="number"
              placeholder="cm"
              value={form.height_cm}
              onChange={e => updateField('height_cm', e.target.value)}
            />
          </div>
          <div>
            <label className="fl">Weight</label>
            <input
              className="fi"
              id="m-weight"
              type="number"
              placeholder="kg"
              value={form.weight_kg}
              onChange={e => updateField('weight_kg', e.target.value)}
            />
          </div>
        </div>
      </div>
      <label className="fl">Team &amp; Division</label>
      <select
        className="fi"
        id="m-teamgender"
        value={form.teamgender}
        disabled={isCoach && availableTeamOptions.length === 1}
        onChange={e => updateField('teamgender', e.target.value)}
        style={isCoach && availableTeamOptions.length === 1 ? { opacity: 0.75, cursor: 'not-allowed' } : undefined}
      >
        {availableTeamOptions.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button
          type="button"
          className="btn-save"
          style={{ flex: 1 }}
          onClick={() => bridge.confirmAdd(
            isAcademy
              ? { ...form, kelas: (form.group_label || form.kelas || '').trim() }
              : { ...form, group_label: '', ltad_stage: '' }
          )}
        >
          Add Player
        </button>
        <button type="button" className="btn-ghost" onClick={() => bridge.close()}>
          Cancel
        </button>
      </div>
    </div>,
    target
  );
}
