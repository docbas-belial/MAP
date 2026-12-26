'use client';

import { KPI_CATEGORIES, KPI_TEST_CATALOG } from '@/lib/kpi-engine';

export default function KpiTestCategories({
  tests,
  simResult,
  simValues,
  setSimValues,
  toggleTest,
  updateTestField,
  updateTier,
}) {
  return (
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
  );
}
