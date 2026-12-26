'use client';

import { useCallback, useEffect, useState } from 'react';
import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';

function getToken() {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_token') || '';
}

function getRole() {
  if (typeof window === 'undefined') return 'pemain';
  return sessionStorage.getItem('mo_role') || 'pemain';
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

function getKpiLabel(kpiKey) {
  const found = KPI_TEST_CATALOG.find((item) => item.id === kpiKey);
  return found ? found.label : kpiKey;
}

const STATUS_STYLES = {
  active: 'border-amber-500/40 bg-amber-950/40 text-amber-200',
  achieved: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200',
  missed: 'border-red-500/40 bg-red-950/40 text-red-200',
  cancelled: 'border-[#5a242e] bg-[#220b10] text-[#B8949A]',
};

const STATUS_LABELS = {
  active: 'Active',
  achieved: 'Achieved',
  missed: 'Missed',
  cancelled: 'Cancelled',
};

export default function PlayerNotesTargetsModal({ player, onClose }) {
  const role = getRole();
  const canWrite = role === 'admin' || role === 'pelatih';

  const [tab, setTab] = useState('notes');
  const [notes, setNotes] = useState([]);
  const [targets, setTargets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [tableMissing, setTableMissing] = useState(false);

  // Note form state
  const [noteText, setNoteText] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  // Target form state
  const [kpiKey, setKpiKey] = useState(KPI_TEST_CATALOG[0]?.id || 'beep_test');
  const [baselineVal, setBaselineVal] = useState('');
  const [targetVal, setTargetVal] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [targetDate, setTargetDate] = useState('');

  // Inline latest_value update drafts keyed by target id
  const [latestDrafts, setLatestDrafts] = useState({});

  const loadData = useCallback(async () => {
    if (!player?.id) return;
    const token = getToken();
    if (!token) return;

    setLoading(true);
    try {
      const qs = `player_id=${encodeURIComponent(player.id)}&token=${encodeURIComponent(token)}`;
      const [nRes, tRes] = await Promise.all([
        fetch(`/api/player-notes?${qs}`).then((r) => r.json()),
        fetch(`/api/player-targets?${qs}`).then((r) => r.json()),
      ]);

      if (nRes?.success) {
        setNotes(Array.isArray(nRes.notes) ? nRes.notes : []);
        if (nRes.tableMissing) setTableMissing(true);
      }
      if (tRes?.success) {
        const list = Array.isArray(tRes.targets) ? tRes.targets : [];
        setTargets(list);
        if (tRes.tableMissing) setTableMissing(true);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load data.' });
    } finally {
      setLoading(false);
    }
  }, [player?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    const token = getToken();
    if (!token || !noteText.trim()) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/player-notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          player_id: player.id,
          note_text: noteText.trim(),
          is_private: isPrivate,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setFeedback({ type: 'error', text: json.message || 'Failed to save note.' });
        return;
      }
      setNotes((prev) => [json.note, ...prev]);
      setNoteText('');
      setIsPrivate(false);
      setFeedback({ type: 'success', text: 'Note added.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddTarget = async (e) => {
    e.preventDefault();
    const token = getToken();
    if (!token || targetVal === '') return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/player-targets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          player_id: player.id,
          kpi_key: kpiKey,
          baseline_value: baselineVal === '' ? null : Number(baselineVal),
          target_value: Number(targetVal),
          target_label: targetLabel.trim() || null,
          target_date: targetDate || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setFeedback({ type: 'error', text: json.message || 'Failed to add target.' });
        return;
      }
      setTargets((prev) => [json.target, ...prev]);
      setBaselineVal('');
      setTargetVal('');
      setTargetLabel('');
      setTargetDate('');
      setFeedback({ type: 'success', text: 'KPI target created.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTarget = async (targetId, payload) => {
    const token = getToken();
    if (!token) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/player-targets', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: targetId, ...payload }),
      });
      const json = await res.json();
      if (!json.success) {
        setFeedback({ type: 'error', text: json.message || 'Failed to update target.' });
        return;
      }
      setTargets((prev) => prev.map((t) => (t.id === targetId ? json.target : t)));
      setLatestDrafts((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setFeedback({ type: 'success', text: 'Target updated.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!player) return null;

  const selectedKpi = KPI_TEST_CATALOG.find((item) => item.id === kpiKey);

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center bg-[#0c0306]/85 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#6e2b36] bg-[#210b0f] text-[#FAF0E6] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#3d171e] px-5 py-4">
          <div>
            <h3 className="font-['Barlow_Condensed'] text-xl font-bold tracking-wide text-[#F5C518]">
              {player.nama || 'Player'} — Notes & Targets
            </h3>
            <p className="text-xs text-[#D4B4B9]">
              {player.school_name || player.team || '—'}
              {player.group_label ? ` • ${player.group_label}` : player.kelas ? ` • ${player.kelas}` : ''}
              {player.ltad_stage ? ` • ${player.ltad_stage.replace(/_/g, ' ')}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#5a242e] px-2.5 py-1 text-xs text-[#D4B4B9] hover:border-[#F5C518] hover:text-[#F5C518]"
          >
            Close
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-[#3d171e] bg-[#19070b] px-5 py-2.5">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'notes'
                ? 'bg-[#F5C518] text-[#1A080C]'
                : 'border border-[#4a1c24] bg-[#210b0f] text-[#D4B4B9] hover:border-[#F5C518]'
            }`}
          >
            Coach Notes ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('targets')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === 'targets'
                ? 'bg-[#F5C518] text-[#1A080C]'
                : 'border border-[#4a1c24] bg-[#210b0f] text-[#D4B4B9] hover:border-[#F5C518]'
            }`}
          >
            KPI Targets ({targets.length})
          </button>
          <button
            type="button"
            onClick={loadData}
            className="ml-auto text-[11px] text-[#F5C518] hover:underline"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {tableMissing && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200">
              Notes/targets table not found in Supabase yet. Make sure the SQL migration has been run.
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                feedback.type === 'error'
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {tab === 'notes' && (
            <div className="space-y-4">
              {canWrite && (
                <form onSubmit={handleAddNote} className="space-y-2.5 rounded-xl border border-[#4a1c24] bg-[#160609] p-3.5">
                  <textarea
                    rows={3}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write evaluation notes, progress updates, or next training focus..."
                    className="w-full rounded-lg border border-[#5a242e] bg-[#210b0f] px-3 py-2 text-xs text-[#FAF0E6] placeholder:text-[#8f676e]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#D4B4B9]">
                      <input
                        type="checkbox"
                        checked={isPrivate}
                        onChange={(e) => setIsPrivate(e.target.checked)}
                        className="accent-[#F5C518]"
                      />
                      Private (visible only to coaches/admins)
                    </label>
                    <button
                      type="submit"
                      disabled={saving || !noteText.trim()}
                      className="rounded-lg bg-[#F5C518] px-3.5 py-1.5 text-xs font-bold text-[#1A080C] hover:bg-[#ffd644] disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : '+ Add Note'}
                    </button>
                  </div>
                </form>
              )}

              {notes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#4a1c24] py-8 text-center text-xs text-[#B8949A]">
                  {canWrite
                    ? 'No coach notes yet. Use the form above to add one.'
                    : 'No coach notes recorded for this player yet.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-xl border border-[#4a1c24] bg-[#160609] p-3.5">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#F5C518]">
                          {n.author_name || n.author_username || 'Coach'}
                          {n.is_private && (
                            <span className="ml-2 rounded border border-[#6e2b36] bg-[#2b1015] px-1.5 py-0.5 text-[10px] text-[#D4B4B9]">
                              Private
                            </span>
                          )}
                        </span>
                        <span className="text-[#B8949A]">{formatDateTime(n.created_at)}</span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#FAF0E6]">
                        {n.note_text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'targets' && (
            <div className="space-y-4">
              {canWrite && (
                <form onSubmit={handleAddTarget} className="space-y-3 rounded-xl border border-[#4a1c24] bg-[#160609] p-3.5">
                  <div className="text-xs font-bold text-[#F5C518]">+ New KPI Target</div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#D4B4B9]">
                        KPI Test
                      </label>
                      <select
                        value={kpiKey}
                        onChange={(e) => setKpiKey(e.target.value)}
                        className="w-full rounded-lg border border-[#5a242e] bg-[#210b0f] px-2.5 py-1.5 text-xs text-[#FAF0E6]"
                      >
                        {KPI_TEST_CATALOG.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label} ({item.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#D4B4B9]">
                        Target Date (Optional)
                      </label>
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setTargetDate(e.target.value)}
                        className="w-full rounded-lg border border-[#5a242e] bg-[#210b0f] px-2.5 py-1.5 text-xs text-[#FAF0E6]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#D4B4B9]">
                        Baseline Value ({selectedKpi?.unit || ''})
                      </label>
                      <input
                        type="number"
                        step="any"
                        placeholder="Optional"
                        value={baselineVal}
                        onChange={(e) => setBaselineVal(e.target.value)}
                        className="w-full rounded-lg border border-[#5a242e] bg-[#210b0f] px-2.5 py-1.5 text-xs text-[#FAF0E6]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-[#D4B4B9]">
                        Target ({selectedKpi?.unit || ''}) *
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        placeholder={selectedKpi?.direction === 'lower_better' ? 'Lower is better' : 'Higher is better'}
                        value={targetVal}
                        onChange={(e) => setTargetVal(e.target.value)}
                        className="w-full rounded-lg border border-[#5a242e] bg-[#210b0f] px-2.5 py-1.5 text-xs text-[#FAF0E6]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={targetLabel}
                      onChange={(e) => setTargetLabel(e.target.value)}
                      placeholder="Short target note (optional)"
                      className="min-w-[180px] flex-1 rounded-lg border border-[#5a242e] bg-[#210b0f] px-2.5 py-1.5 text-xs text-[#FAF0E6] placeholder:text-[#8f676e]"
                    />
                    <button
                      type="submit"
                      disabled={saving || targetVal === ''}
                      className="rounded-lg bg-[#F5C518] px-3.5 py-1.5 text-xs font-bold text-[#1A080C] hover:bg-[#ffd644] disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : '+ Save Target'}
                    </button>
                  </div>
                </form>
              )}

              {targets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#4a1c24] py-8 text-center text-xs text-[#B8949A]">
                  {canWrite
                    ? 'No KPI targets yet. Use the form above to set one.'
                    : 'No KPI targets set for this player yet.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {targets.map((t) => {
                    const pct = Number.isFinite(t.progress_pct) ? Math.max(0, Math.min(100, t.progress_pct)) : null;
                    const badgeClass = STATUS_STYLES[t.status] || STATUS_STYLES.active;
                    const draftVal = latestDrafts[t.id] ?? '';
                    return (
                      <div key={t.id} className="rounded-xl border border-[#4a1c24] bg-[#160609] p-3.5">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-[#FAF0E6]">
                            {getKpiLabel(t.kpi_key)}
                          </div>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeClass}`}>
                            {STATUS_LABELS[t.status] || t.status}
                          </span>
                        </div>

                        <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] text-[#D4B4B9]">
                          <span>Baseline: <strong className="text-[#FAF0E6]">{t.baseline_value ?? '-'}</strong></span>
                          <span>→</span>
                          <span>Latest: <strong className="text-[#F5C518]">{t.latest_value ?? '-'}</strong></span>
                          <span>→</span>
                          <span>Target: <strong className="text-emerald-300">{t.target_value} {t.unit || ''}</strong></span>
                          {t.target_date && (
                            <span className="ml-auto text-[10px] text-[#B8949A]">Due: {t.target_date}</span>
                          )}
                        </div>

                        {t.target_label && (
                          <p className="mb-2 text-[11px] text-[#D4B4B9]">{t.target_label}</p>
                        )}

                        {pct !== null && (
                          <div className="mb-2.5">
                            <div className="mb-1 flex justify-between text-[10px] text-[#B8949A]">
                              <span>Progress</span>
                              <span className="font-bold text-[#F5C518]">{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2f1016]">
                              <div
                                className="h-full rounded-full bg-[#F5C518] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {canWrite && t.status !== 'cancelled' && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#2e1116] pt-2">
                            <input
                              type="number"
                              step="any"
                              placeholder={`Latest value (${t.unit || ''})`}
                              value={draftVal}
                              onChange={(e) =>
                                setLatestDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                              }
                              className="w-40 rounded border border-[#5a242e] bg-[#210b0f] px-2 py-1 text-[11px] text-[#FAF0E6]"
                            />
                            <button
                              type="button"
                              disabled={saving || draftVal === ''}
                              onClick={() => handleUpdateTarget(t.id, { latest_value: Number(draftVal) })}
                              className="rounded border border-[#F5C518]/50 bg-[#2f1016] px-2.5 py-1 text-[11px] font-semibold text-[#F5C518] hover:border-[#F5C518] disabled:opacity-45"
                            >
                              Update Value
                            </button>
                            {t.status === 'active' && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleUpdateTarget(t.id, { status: 'cancelled' })}
                                className="ml-auto rounded border border-red-900/60 px-2 py-1 text-[11px] text-red-300 hover:border-red-500"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
