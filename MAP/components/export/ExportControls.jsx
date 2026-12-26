import { TEMPLATES, TEAM_LABELS, GENDER_LABELS, KU_AGES } from "./exportHelpers";

function ToggleRow({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-xs text-map-cream/90">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
          checked ? "border-map-gold bg-map-gold" : "border-white/15 bg-[#3a1f23]"
        }`}
      >
        <span
          className={`block h-3.5 w-3.5 rounded-full transition-transform ${
            checked ? "translate-x-4 bg-[#1a0709]" : "translate-x-0.5 bg-[#d8c7c8]"
          }`}
        />
      </button>
    </label>
  );
}

export default function ExportControls({
  authState,
  template,
  setTemplate,
  seasons,
  seasonId,
  setSeasonId,
  filterOptions,
  selectedMonth,
  setSelectedMonth,
  selectedTeam,
  setSelectedTeam,
  selectedAge,
  setSelectedAge,
  selectedGender,
  setSelectedGender,
  selectedSchool,
  setSelectedSchool,
  periodMode,
  setPeriodMode,
  currentSeasonYear,
  theme,
  setTheme,
  showKpi,
  setShowKpi,
  showBest,
  setShowBest,
  showLegend,
  setShowLegend,
  showFooter,
  setShowFooter,
  teamName,
  setTeamName,
  divisionName,
  setDivisionName,
  exportedBy,
  setExportedBy,
  exporting,
  onExportImage,
}) {
  return (
    <aside className="no-print flex w-full shrink-0 flex-col border-b border-map-gold/20 bg-[#190b0d] lg:w-80 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-map-gold/20 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <img src="/assets/logo.png" alt="MAP" className="h-7 w-7 object-contain" />
          <div>
            <div className="font-display text-base font-bold leading-none tracking-wide text-map-cream">
              MAP EXPORT STUDIO
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-map-gold">
              {authState === "ok" ? "Live Data" : "Preview Mode"}
            </div>
          </div>
        </div>
        <a
          href="/"
          className="rounded-md border border-map-gold/30 bg-[#2a0b12] px-2.5 py-1 text-[11px] font-semibold text-map-cream transition hover:border-map-gold hover:text-map-gold"
        >
          ← Back
        </a>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {authState === "unauth" && (
          <div className="rounded-lg border border-amber-400/30 bg-amber-950/40 p-2.5 text-[11px] text-amber-200">
            Login session not found. Please{" "}
            <a href="/" className="font-bold underline">
              sign in on the main page
            </a>{" "}
            to load live data.
          </div>
        )}

        {/* 1. Template */}
        <section>
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-map-gold">
            <span>1. Export Template</span>
            <span className="text-[10px] font-normal text-map-cream/50">3 layouts</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(TEMPLATES).map(([key, item]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTemplate(key)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  template === key
                    ? "border-map-gold bg-[#38101A] text-map-cream"
                    : "border-white/10 bg-[#220a0e] text-map-cream/70 hover:border-map-gold/40"
                }`}
              >
                <div className="text-xs font-semibold">{item.label}</div>
                <div className="mt-0.5 text-[10px] text-map-cream/50">
                  {item.ratio} · {item.width}×{item.height}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 2. Data Filters */}
        <section className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-map-gold">
            2. Data Filters
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={seasonId}
              onChange={(e) => setSeasonId(e.target.value)}
              className="rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  Season {s.year}
                </option>
              ))}
            </select>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              {filterOptions.months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={selectedTeam}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedTeam(val);
                if (val !== "KU") setSelectedAge("ALL");
              }}
              className="rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              <option value="ALL">All Categories</option>
              {filterOptions.teams.map((t) => (
                <option key={t} value={t}>
                  {TEAM_LABELS[t] || t}
                </option>
              ))}
            </select>
            <select
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className="rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              <option value="ALL">Boys &amp; Girls</option>
              {filterOptions.genders.map((g) => (
                <option key={g} value={g}>
                  {GENDER_LABELS[g] || g}
                </option>
              ))}
            </select>
          </div>
          {selectedTeam === "KU" && (
            <select
              value={selectedAge}
              onChange={(e) => setSelectedAge(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              <option value="ALL">All Ages (U12–U18)</option>
              {KU_AGES.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          )}
          {filterOptions.schools.length > 0 && (
            <select
              value={selectedSchool}
              onChange={(e) => setSelectedSchool(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-[#140608] px-2 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
            >
              <option value="ALL">All Schools / Clubs</option>
              {filterOptions.schools.map((sc) => (
                <option key={sc} value={sc}>
                  {sc}
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#140608] p-1">
            {[
              ["monthly", selectedMonth],
              ["3m", "3 Months"],
              ["6m", "6 Months"],
              ["yearly", `Yearly (${currentSeasonYear})`],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPeriodMode(val)}
                className={`rounded-md border-0 py-1.5 text-xs font-semibold transition ${
                  periodMode === val
                    ? "bg-map-gold text-[#1a0709]"
                    : "bg-transparent text-map-cream/70 hover:text-map-cream"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Theme */}
        <section>
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-map-gold">
            3. Export Theme
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/10 bg-[#140608] p-1">
            {[
              ["dark", "Dark Brand"],
              ["light", "Light Print"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTheme(val)}
                className={`rounded-md border-0 py-1.5 text-xs font-semibold transition ${
                  theme === val
                    ? "bg-map-gold text-[#1a0709]"
                    : "bg-transparent text-map-cream/70 hover:text-map-cream"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </section>

        {/* 4. Element Options */}
        <section>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-map-gold">
            4. Element Options
          </div>
          <div className="rounded-lg border border-white/10 bg-[#140608] px-3 py-1.5">
            <ToggleRow label="Summary KPI Strip" checked={showKpi} onChange={setShowKpi} />
            <ToggleRow label="Highlight Best (100%)" checked={showBest} onChange={setShowBest} />
            <ToggleRow label="Legend / Score Thresholds" checked={showLegend} onChange={setShowLegend} />
            <ToggleRow label="Export Metadata Footer" checked={showFooter} onChange={setShowFooter} />
          </div>
        </section>

        {/* 5. Report Identity */}
        <section className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-map-gold">
            5. Report Identity
          </div>
          <input
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Team Name"
            className="w-full rounded-md border border-white/15 bg-[#140608] px-2.5 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
          />
          <input
            value={divisionName}
            onChange={(e) => setDivisionName(e.target.value)}
            placeholder="Division"
            className="w-full rounded-md border border-white/15 bg-[#140608] px-2.5 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
          />
          <input
            value={exportedBy}
            onChange={(e) => setExportedBy(e.target.value)}
            placeholder="Exported by"
            className="w-full rounded-md border border-white/15 bg-[#140608] px-2.5 py-1.5 text-xs text-map-cream outline-none focus:border-map-gold"
          />
        </section>
      </div>

      {/* Action Footer */}
      <div className="grid grid-cols-2 gap-2 border-t border-map-gold/20 p-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border border-white/15 bg-[#2a0b12] py-2 text-xs font-semibold text-map-cream transition hover:border-map-gold"
        >
          Print / PDF
        </button>
        <button
          type="button"
          disabled={exporting}
          onClick={onExportImage}
          className="rounded-lg bg-map-gold py-2 text-xs font-bold text-[#1a0709] transition hover:brightness-110 disabled:opacity-60"
        >
          {exporting ? "Rendering..." : "Export 2× PNG"}
        </button>
      </div>
    </aside>
  );
}
