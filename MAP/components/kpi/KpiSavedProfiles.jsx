'use client';

export default function KpiSavedProfiles({
  savedProfiles,
  loading,
  onRefresh,
  onSelect,
  onDelete,
}) {
  return (
    <div className="rounded-xl border border-[#4a1c24] bg-[#210b0f]/80 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-['Barlow_Condensed'] text-base font-bold tracking-wide text-[#F5E6E8]">
          📚 PROFIL KPI TERSIMPAN ({savedProfiles.length})
        </h3>
        <button
          type="button"
          onClick={onRefresh}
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
                    onClick={() => onSelect(p)}
                    className="rounded border border-[#5a242e] px-2 py-1 text-[11px] text-[#F5C518] hover:border-[#F5C518]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(p.id)}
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
  );
}
