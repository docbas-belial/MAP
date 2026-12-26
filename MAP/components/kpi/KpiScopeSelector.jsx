'use client';

import {
  ACADEMY_LTAD_STAGES,
  CLUB_AGE_GROUPS,
  KPI_LEVELS,
  isMixGenderAllowed,
} from '@/lib/kpi-engine';

export default function KpiScopeSelector({
  level,
  setLevel,
  ageGroup,
  setAgeGroup,
  gender,
  setGender,
  genderOptions,
  hasSubStage,
  organization,
  setOrganization,
  customOrgMode,
  setCustomOrgMode,
  isCoach,
  coachScope,
  savedProfiles,
}) {
  return (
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
  );
}
