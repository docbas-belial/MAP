'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Modal Quick Add Player dipindahkan dari app/body_markup.html + public/js/features/roster.js.
// State & mutasi pemain tetap di roster.js lewat window.__mapQuickAddBridge;
// komponen ini merender #modal-box ke #modal-bg via createPortal.

const INITIAL_FORM = {
  nama: '',
  kelas: '',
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

  useEffect(() => {
    if (!open) return;
    if (lastNonceRef.current !== nonce) {
      lastNonceRef.current = nonce;
      setForm(INITIAL_FORM);
    }
  }, [open, nonce]);

  if (!target || !bridge) return null;

  const updateField = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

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
      <label className="fl">Grade / KU / Sem</label>
      <input
        className="fi"
        id="m-class"
        type="text"
        placeholder="e.g. XI / Sem 3 / U14"
        value={form.kelas}
        onChange={e => updateField('kelas', e.target.value)}
      />
      <label className="fl">Tim (School / University / Club)</label>
      <input
        className="fi"
        id="m-school"
        type="text"
        placeholder="e.g. SMA Olifant"
        value={form.school_name}
        onChange={e => updateField('school_name', e.target.value)}
      />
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
        onChange={e => updateField('teamgender', e.target.value)}
      >
        <option value="SMA|Putra">🔵 Senior Boys (SMA Putra)</option>
        <option value="SMA|Putri">🟠 Senior Girls (SMA Putri)</option>
        <option value="SMP|Putra">🟣 Junior Boys (SMP Putra)</option>
        <option value="SMP|Putri">🩷 Junior Girls (SMP Putri)</option>
        <option value="UNIV|Putra">🔷 Univ Putra</option>
        <option value="UNIV|Putri">🟡 Univ Putri</option>
        <option value="KU|Putra">🟢 KU Putra (12–18 th)</option>
        <option value="KU|Putri">🔴 KU Putri (12–18 th)</option>
      </select>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button type="button" className="btn-save" style={{ flex: 1 }} onClick={() => bridge.confirmAdd(form)}>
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
