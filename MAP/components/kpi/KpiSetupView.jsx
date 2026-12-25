'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ACADEMY_LTAD_STAGES,
  CLUB_AGE_GROUPS,
  KPI_CATEGORIES,
  KPI_LEVELS,
  KPI_TEST_CATALOG,
  evaluateKpiProfile,
  getDefaultKpiPreset,
  getGenderOptionsForScope,
  isMixGenderAllowed,
} from '@/lib/kpi-engine';

function getToken() {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('mo_token') || '';
}

export default function KpiSetupView() {
  const [target, setTarget] = useState(null);
  const [level, setLevel] = useState('SMA');
  const [ageGroup, setAgeGroup] = useState('U8-10');
  const [gender, setGender] = useState('Putra');
  const [organization, setOrganization] = useState('');
  const [customOrgMode, setCustomOrgMode] = useState(false);
  const [tests, setTests] = useState(() => getDefaultKpiPreset('SMA', 'ALL', 'Putra').tests);

  const [savedProfiles, setSavedProfiles] = useState([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [simValues, setSimValues] = useState({});
  const [coachScope, setCoachScope] = useState(null);
  const [, setRefreshTick] = useState(0);
  const role = typeof window !== 'undefined' ? (sessionStorage.getItem('mo_role') || 'admin') : 'admin';
  const isCoach = role === 'pelatih';

  useEffect(() => {
    const el = document.getElementById('view-kpi');
    if (el) setTarget(el);
  }, []);

  const fetchProfiles = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/kpi?token=${encodeURIComponent(token)}`);
      const json = await res.json();
      if (json.success) {
        setSavedProfiles(json.profiles || []);
        setTableMissing(Boolean(json.tableMissing));
        if (json.coachScope) {
          setCoachScope(json.coachScope);
          if (json.coachScope.level) setLevel(json.coachScope.level);
          if (json.coachScope.gender) setGender(json.coachScope.gender);
          if (Array.isArray(json.coachScope.organizations) && json.coachScope.organizations.length) {
            setOrganization(json.coachScope.organizations[0]);
            setCustomOrgMode(false);
          }
        } else {
          setCoachScope(null);
        }
      }
    } catch (err) {
      console.error('Failed to fetch KPI profiles:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onOpen = () => {
      setRefreshTick((t) => t + 1);
      fetchProfiles();
    };
    window.addEventListener('map:kpi-open', onOpen);
    return () => window.removeEventListener('map:kpi-open', onOpen);
  }, [fetchProfiles]);

  // Keep ageGroup valid when switching between CLUB and ACADEMY
  useEffect(() => {
    if (level === 'CLUB' && !CLUB_AGE_GROUPS.some((ag) => ag.id === ageGroup)) {
      setAgeGroup('U8-10');
    } else if (level === 'ACADEMY' && !ACADEMY_LTAD_STAGES.some((st) => st.id === ageGroup)) {
      setAgeGroup('fundamentals');
    }
  }, [level, ageGroup]);

  // Keep gender valid when switching level / ageGroup (Mix only allowed for Club 8-12 & young LTAD stages)
  useEffect(() => {
    if (gender === 'Mix' && !isMixGenderAllowed(level, ageGroup)) {
      setGender('Putra');
    }
  }, [level, ageGroup, gender]);

  const hasSubStage = level === 'CLUB' || level === 'ACADEMY';

  const genderOptions = useMemo(
    () => getGenderOptionsForScope(level, ageGroup),
    [level, ageGroup]
  );

  const currentProfile = useMemo(
    () => ({
      level,
      ageGroup: hasSubStage ? ageGroup : 'ALL',
      gender,
      organization: organization.trim(),
      tests,
    }),
    [level, hasSubStage, ageGroup, gender, organization, tests]
  );

  const simResult = useMemo(
    () => evaluateKpiProfile(currentProfile, simValues),
    [currentProfile, simValues]
  );

  const activeCount = useMemo(() => tests.filter((t) => t.enabled).length, [tests]);

  const handleLoadPreset = () => {
    const preset = getDefaultKpiPreset(level, hasSubStage ? ageGroup : 'ALL', gender);
    setTests(preset.tests);
    setFeedback({ type: 'info', text: 'Preset standar internasional dimuat sesuai scope terpilih.' });
  };

  const toggleTest = (testId) => {
    setTests((prev) =>
      prev.map((t) => (t.id === testId ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const updateTestField = (testId, field, value) => {
    setTests((prev) =>
      prev.map((t) => (t.id === testId ? { ...t, [field]: value } : t))
    );
  };

  const updateTier = (testId, tierIdx, field, rawVal) => {
    const num = rawVal === '' ? '' : Number(rawVal);
    setTests((prev) =>
      prev.map((t) => {
        if (t.id !== testId) return t;
        const nextTiers = t.tiers.map((tier, idx) =>
          idx === tierIdx ? { ...tier, [field]: num } : tier
        );
        return { ...t, tiers: nextTiers };
      })
    );
  };

  const handleSave = async () => {
    const token = getToken();
    if (!token) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/kpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          level,
          ageGroup: hasSubStage ? ageGroup : 'ALL',
          gender,
          organization: organization.trim(),
          tests,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setFeedback({ type: 'error', text: json.message || 'Gagal menyimpan KPI.' });
        if (json.tableMissing) setTableMissing(true);
        return;
      }
      setFeedback({ type: 'success', text: 'Konfigurasi KPI berhasil disimpan ke Supabase!' });
      fetchProfiles();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('map:kpi-updated'));
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSelectSaved = (p) => {
    setLevel(p.level);
    if ((p.level === 'CLUB' || p.level === 'ACADEMY') && p.age_group && p.age_group !== 'ALL') {
      setAgeGroup(p.age_group);
    }
    setGender(p.gender || 'Putra');
    setOrganization(p.organization || '');
    if (Array.isArray(p.config?.tests) && p.config.tests.length) {
      setTests(p.config.tests);
    }
    setFeedback({ type: 'info', text: `Memuat profil ${p.level} (${p.gender})${p.organization ? ' — ' + p.organization : ''}.` });
  };

  const handleDeleteSaved = async (id) => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch('/api/admin/kpi', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, id }),
      });
      const json = await res.json();
      if (json.success) {
        setSavedProfiles((prev) => prev.filter((item) => item.id !== id));
        setFeedback({ type: 'info', text: 'Profil KPI dihapus.' });
      }
    } catch (err) {
      console.error('Delete KPI error:', err);
    }
  };

  if (!target) return null;

  const content = (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#4a1c24] bg-[#210b0f]/90 p-4">
        <div>
          <h2 className="font-['Barlow_Condensed'] text-xl font-bold tracking-wide text-[#F5C518]">
            🎯 KPI STANDARD BUILDER {isCoach ? '· TEAM SCOPE' : '(ADMIN)'}
          </h2>
          <p className="text-xs text-[#D4B4B9]">
            Atur jenis tes fisik & shooting, jumlah attempt, dan standar nilai per Level, Usia (8–18 thn), dan Gender.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadPreset}
            className="rounded-lg border border-[#6e2b36] bg-[#2f1016] px-3 py-2 text-xs font-semibold text-[#F5E6E8] hover:border-[#F5C518]"
          >
            ↺ Muat Preset Standar
          </button>
          <button
            type="button"
            disabled={saving || (isCoach && !(coachScope?.organizations?.length))}
            onClick={handleSave}
            className="rounded-lg bg-[#F5C518] px-4 py-2 text-xs font-bold text-[#1A080C] hover:bg-[#ffd644] disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : '💾 Simpan KPI'}
          </button>
        </div>
      </div>

      {tableMissing && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200">
          ⚠️ Tabel <code className="font-mono text-amber-300">kpi_profiles</code> belum ada di Supabase. Kamu tetap bisa mencoba preset & simulator di sini, lalu jalankan SQL dari panduan untuk mengaktifkan tombol Simpan.
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs ${
            feedback.type === 'error'
              ? 'border-red-500/40 bg-red-950/40 text-red-200'
              : feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-amber-500/30 bg-[#2b1015] text-[#F5E6E8]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Step 1-4 Scope Selector */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#4a1c24] bg-[#210b0f]/80 p-4 md:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#D4B4B9]">
            1. Pilih Level
          </label>
          <select
            aria-label="Pilih Level KPI"
            disabled={isCoach && Boolean(coachScope?.level)}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8] disabled:opacity-65"
          >
            {KPI_LEVELS.map((lv) => (
              <option key={lv.id} value={lv.id}>
                {lv.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#D4B4B9]">
            2. {level === 'ACADEMY' ? 'Tahap LTAD (FIBA)' : level === 'CLUB' ? 'Usia (8–18 Thn)' : 'Usia / Tahap'}
          </label>
          <select
            aria-label="Pilih Usia atau Tahap LTAD"
            disabled={!hasSubStage}
            value={hasSubStage ? ageGroup : 'ALL'}
            onChange={(e) => setAgeGroup(e.target.value)}
            className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8] disabled:opacity-45"
          >
            {level === 'CLUB' ? (
              CLUB_AGE_GROUPS.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.label}
                </option>
              ))
            ) : level === 'ACADEMY' ? (
              ACADEMY_LTAD_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))
            ) : (
              <option value="ALL">Otomatis sesuai jenjang {level}</option>
            )}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#D4B4B9]">
            3. Gender {isMixGenderAllowed(level, ageGroup) ? '(Mix tersedia)' : ''}
          </label>
          <select
            aria-label="Pilih Gender KPI"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8]"
          >
            {genderOptions.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#D4B4B9]">
            4. Sekolah / Club / Univ {isCoach ? '(Terdaftar)' : '(Opsional)'}
          </label>
          {isCoach ? (
            coachScope?.organizations?.length ? (
              <select
                value={organization}
                disabled={coachScope.organizations.length === 1}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8] disabled:opacity-75"
              >
                {coachScope.organizations.map((org) => (
                  <option key={org} value={org}>{org}</option>
                ))}
              </select>
            ) : (
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200">
                Belum ada Sekolah/Club/Univ terdaftar di akun ini.
              </div>
            )
          ) : (() => {
            const bridge = typeof window !== 'undefined' ? window.__mapCardsBridge : null;
            const bridgeSchools = bridge && typeof bridge.schools === 'function'
              ? bridge.schools(level === 'CLUB' ? 'KU' : level, 'all')
              : [];
            const teamSet = new Set(bridgeSchools);
            savedProfiles.forEach((sp) => {
              if (String(sp.level || '').toUpperCase() === level && sp.organization) {
                teamSet.add(String(sp.organization).trim());
              }
            });
            const teamOptions = [...teamSet].sort((a, b) => a.localeCompare(b));
            const isCustom = customOrgMode || (organization !== '' && !teamOptions.includes(organization));
            return (
              <div className="space-y-1.5">
                <select
                  value={isCustom ? '__custom__' : organization}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') {
                      setCustomOrgMode(true);
                      setOrganization('');
                    } else {
                      setCustomOrgMode(false);
                      setOrganization(val);
                    }
                  }}
                  className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8]"
                >
                  <option value="">Default Level (Semua Tim)</option>
                  {teamOptions.map((tm) => (
                    <option key={tm} value={tm}>
                      {tm}
                    </option>
                  ))}
                  <option value="__custom__">+ Ketik Nama Tim Baru...</option>
                </select>
                {isCustom && (
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Ketik nama sekolah / club..."
                    className="w-full rounded-lg border border-[#5a242e] bg-[#160609] px-3 py-2 text-xs text-[#F5E6E8] placeholder:text-[#8f676e]"
                  />
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#4a1c24] bg-[#19070b] px-4 py-2 text-xs text-[#D4B4B9]">
        <span>
          Tes Aktif: <strong className="text-[#F5C518]">{activeCount}</strong> dari {KPI_TEST_CATALOG.length} jenis tes
        </span>
        <span>
          Total Skor Maksimal Aktif: <strong className="text-[#F5C518]">{simResult.maxTotal} poin</strong>
        </span>
      </div>

      {/* Test Categories Grid */}
      <div className="space-y-4">
        {KPI_CATEGORIES.map((cat) => {
          const catCatalog = KPI_TEST_CATALOG.filter((item) => item.category === cat.id);
          return (
            <div key={cat.id} className="rounded-xl border border-[#4a1c24] bg-[#210b0f]/80 p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[#3d171e] pb-2">
                <h3 className="font-['Barlow_Condensed'] text-base font-bold tracking-wide text-[#F5E6E8]">
                  {cat.icon} {cat.label.toUpperCase()}
                </h3>
                <span className="text-[11px] text-[#D4B4B9]">
                  Skor Simulasi Kategori: <strong className="text-[#F5C518]">{simResult.byCategory[cat.id] || 0}</strong> / {simResult.maxByCategory[cat.id] || 0}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {catCatalog.map((def) => {
                  const tc = tests.find((t) => t.id === def.id) || {
                    id: def.id,
                    enabled: false,
                    weight: def.defaultWeight,
                    attempts: def.defaultAttempts ?? null,
                    tiers: [],
                  };
                  const simScore = simResult.details[def.id]?.score ?? 0;

                  return (
                    <div
                      key={def.id}
                      className={`rounded-lg border p-3 transition ${
                        tc.enabled
                          ? 'border-[#7c303c] bg-[#17060a]'
                          : 'border-[#331319] bg-[#140508]/60 opacity-60'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(tc.enabled)}
                            onChange={() => toggleTest(def.id)}
                            className="h-4 w-4 accent-[#F5C518]"
                          />
                          <div>
                            <div className="text-xs font-bold text-[#F5E6E8]">{def.label}</div>
                            <div className="text-[11px] text-[#B8949A]">
                              Satuan: {def.unit} • {def.direction === 'lower_better' ? 'Makin kecil makin bagus' : 'Makin besar makin bagus'}
                            </div>
                          </div>
                        </label>

                        {tc.enabled && def.hasAttempts && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-[#D4B4B9]">Attempts:</span>
                            <input
                              type="number"
                              min={1}
                              value={tc.attempts ?? 25}
                              onChange={(e) => updateTestField(def.id, 'attempts', Number(e.target.value) || 1)}
                              className="w-16 rounded border border-[#5a242e] bg-[#210b0f] px-2 py-1 text-center text-xs text-[#F5C518]"
                            />
                          </div>
                        )}
                      </div>

                      {tc.enabled && (
                        <>
                          {/* 5 Tiers */}
                          <div className="mt-3">
                            <div className="mb-1 text-[10px] uppercase tracking-wider text-[#B8949A]">
                              Batas Nilai ({def.direction === 'lower_better' ? '≤' : '≥'} {def.unit}) → Poin
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {tc.tiers.map((tier, idx) => (
                                <div key={idx} className="rounded border border-[#3d171e] bg-[#220b10] p-1.5 text-center">
                                  <input
                                    type="number"
                                    step="any"
                                    value={tier.cutoff}
                                    onChange={(e) => updateTier(def.id, idx, 'cutoff', e.target.value)}
                                    className="w-full rounded bg-[#140508] px-1 py-0.5 text-center text-[11px] text-[#F5E6E8]"
                                    title={`Cutoff Tier ${idx + 1}`}
                                  />
                                  <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-[#D4B4B9]">
                                    <span>→</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={tier.points}
                                      onChange={(e) => updateTier(def.id, idx, 'points', e.target.value)}
                                      className="w-9 rounded bg-[#140508] px-1 py-0.5 text-center text-[11px] font-bold text-[#F5C518]"
                                      title={`Poin Tier ${idx + 1}`}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Mini Simulator per test */}
                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#2e1116] pt-2 text-[11px]">
                            <div className="flex items-center gap-2">
                              <span className="text-[#B8949A]">Simulasi ({def.unit}):</span>
                              <input
                                type="number"
                                step="any"
                                placeholder="0"
                                value={simValues[def.id] ?? ''}
                                onChange={(e) =>
                                  setSimValues((prev) => ({ ...prev, [def.id]: e.target.value }))
                                }
                                className="w-20 rounded border border-[#5a242e] bg-[#140508] px-2 py-0.5 text-xs text-[#F5E6E8]"
                              />
                            </div>
                            <span className="text-[#D4B4B9]">
                              Hasil: <strong className="text-[#F5C518]">{simScore}</strong> poin
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Saved Profiles List */}
      <div className="rounded-xl border border-[#4a1c24] bg-[#210b0f]/80 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-['Barlow_Condensed'] text-base font-bold tracking-wide text-[#F5E6E8]">
            📚 PROFIL KPI TERSIMPAN ({savedProfiles.length})
          </h3>
          <button
            type="button"
            onClick={fetchProfiles}
            className="text-xs text-[#F5C518] hover:underline"
          >
            {loading ? 'Memuat...' : '↻ Refresh'}
          </button>
        </div>

        {savedProfiles.length === 0 ? (
          <p className="text-xs text-[#B8949A]">
            Belum ada profil KPI tersimpan di database. Pilih scope di atas lalu klik <strong>Simpan KPI</strong>.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {savedProfiles.map((p) => {
              const enabledTests = Array.isArray(p.config?.tests)
                ? p.config.tests.filter((t) => t.enabled).length
                : 0;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[#4a1c24] bg-[#160609] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#F5E6E8]">
                      {p.level} {p.age_group && p.age_group !== 'ALL' ? `• ${p.age_group}` : ''} • {p.gender}
                    </div>
                    <div className="text-[11px] text-[#B8949A]">
                      {p.organization || 'Default Level'} • {enabledTests} tes aktif
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSelectSaved(p)}
                      className="rounded border border-[#5a242e] px-2 py-1 text-[11px] text-[#F5C518] hover:border-[#F5C518]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(p.id)}
                      className="rounded border border-red-900/60 px-2 py-1 text-[11px] text-red-300 hover:border-red-500"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(content, target);
}
