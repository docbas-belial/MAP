'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ACADEMY_LTAD_STAGES,
  CLUB_AGE_GROUPS,
  KPI_TEST_CATALOG,
  evaluateKpiProfile,
  getDefaultKpiPreset,
  getGenderOptionsForScope,
  isMixGenderAllowed,
} from '@/lib/kpi-engine';
import KpiScopeSelector from './KpiScopeSelector';
import KpiTestCategories from './KpiTestCategories';
import KpiSavedProfiles from './KpiSavedProfiles';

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

      <KpiScopeSelector
        level={level}
        setLevel={setLevel}
        ageGroup={ageGroup}
        setAgeGroup={setAgeGroup}
        gender={gender}
        setGender={setGender}
        genderOptions={genderOptions}
        hasSubStage={hasSubStage}
        organization={organization}
        setOrganization={setOrganization}
        customOrgMode={customOrgMode}
        setCustomOrgMode={setCustomOrgMode}
        isCoach={isCoach}
        coachScope={coachScope}
        savedProfiles={savedProfiles}
      />

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#4a1c24] bg-[#19070b] px-4 py-2 text-xs text-[#D4B4B9]">
        <span>
          Tes Aktif: <strong className="text-[#F5C518]">{activeCount}</strong> dari {KPI_TEST_CATALOG.length} jenis tes
        </span>
        <span>
          Total Skor Maksimal Aktif: <strong className="text-[#F5C518]">{simResult.maxTotal} poin</strong>
        </span>
      </div>

      <KpiTestCategories
        tests={tests}
        simResult={simResult}
        simValues={simValues}
        setSimValues={setSimValues}
        toggleTest={toggleTest}
        updateTestField={updateTestField}
        updateTier={updateTier}
      />

      <KpiSavedProfiles
        savedProfiles={savedProfiles}
        loading={loading}
        onRefresh={fetchProfiles}
        onSelect={handleSelectSaved}
        onDelete={handleDeleteSaved}
      />
    </div>
  );

  return createPortal(content, target);
}
