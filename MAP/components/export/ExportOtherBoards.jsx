import { ArtboardHeader, ArtboardFooter } from "./ExportAttendanceBoard";

export function ExportAssessmentBoard({
  periodMeta,
  teamName,
  divisionName,
  todayLabel,
  showKpi,
  assessmentKpi,
  orderedPhysTests,
  assessmentRows,
  showFooter,
  showLegend,
  exportedBy,
}) {
  return (
    <>
      <ArtboardHeader
        title="SHOOTING & PHYSICAL ASSESSMENT"
        subtitle={`EVALUATION REPORT (${periodMeta.kindLabel}) · ${periodMeta.rangeLabel.toUpperCase()}`}
        teamName={teamName}
        divisionName={divisionName}
        dateLabel={todayLabel}
      />
      <div className="flex flex-1 flex-col gap-4 px-8 py-5">
        {showKpi && (
          <div className="grid grid-cols-4 gap-3">
            {[
              ["AVG 2-POINT FG", `${assessmentKpi.avg2}%`, "Team target ≥ 50%", "var(--ab-good)"],
              ["AVG 3-POINT FG", `${assessmentKpi.avg3}%`, "Team target ≥ 35%", "var(--ab-gold)"],
              ["AVG FREE THROW", `${assessmentKpi.avgFt}%`, "Team target ≥ 75%", "var(--ab-teal)"],
              ["AVG VO2MAX", assessmentKpi.avgVo2, "ml/kg/min", "var(--ab-good)"],
            ].map(([lbl, val, sub, color]) => (
              <div key={lbl} className="ab-card rounded-xl px-4 py-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ab-muted)]">
                  {lbl}
                </div>
                <div style={{ color }} className="mt-1 font-display text-3xl font-extrabold leading-none">
                  {val}
                </div>
                <div className="mt-1 text-[11px] text-[var(--ab-muted)]">{sub}</div>
              </div>
            ))}
          </div>
        )}
        <div className="ab-card overflow-hidden rounded-xl">
          <table className="ab-table text-xs">
            <thead>
              <tr>
                <th className="px-4 py-2.5 text-left">PLAYER</th>
                <th className="px-3 py-2.5 text-center">2-POINT</th>
                <th className="px-3 py-2.5 text-center">3-POINT</th>
                <th className="px-3 py-2.5 text-center">FREE THROW</th>
                {orderedPhysTests.map((t) => (
                  <th key={t.id} className="px-3 py-2.5 text-center">
                    <div>{(t.label || t.id).toUpperCase()}</div>
                    <div className="text-[9px] font-normal text-[var(--ab-muted)]">{t.unit}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assessmentRows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-bold">{p.name}</div>
                    <div className="text-[10px] text-[var(--ab-muted)]">{p.grade}</div>
                  </td>
                  {[p.fg2, p.fg3, p.ft].map(([m, a, pctVal], idx) => (
                    <td key={idx} className="px-3 py-2 text-center">
                      <div className="font-bold">{a > 0 ? `${m} / ${a}` : "-"}</div>
                      <div className="text-[11px] text-[var(--ab-gold)]">{pctVal}%</div>
                    </td>
                  ))}
                  {orderedPhysTests.map((t) => {
                    const v = Number(p.physValues?.[t.id] || 0);
                    let display = "-";
                    if (v > 0) {
                      if (t.unit === "detik") display = `${v.toFixed(2)}s`;
                      else if (Number.isInteger(v)) display = String(v);
                      else display = v.toFixed(1);
                    }
                    const tone =
                      t.category === "endurance"
                        ? "text-[var(--ab-good)]"
                        : t.category === "agility" || t.category === "speed"
                        ? "text-[var(--ab-teal)]"
                        : "text-[var(--ab-gold)]";
                    return (
                      <td key={t.id} className={`px-3 py-2 text-center font-bold ${tone}`}>
                        <div>{display}</div>
                        {t.id === "beep_test" && p.vo2 > 0 && (
                          <div className="text-[10px] font-normal text-[var(--ab-muted)]">
                            VO2 {p.vo2.toFixed(1)}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {showFooter && (
        <ArtboardFooter
          legend={showLegend ? <span>Thresholds: 2PT ≥50% · 3PT ≥35% · FT ≥75%</span> : <span />}
          exportedBy={exportedBy}
          dateLabel={todayLabel}
        />
      )}
    </>
  );
}

export function ExportSummaryBoard({
  periodMeta,
  teamName,
  divisionName,
  todayLabel,
  showKpi,
  attendanceData,
  assessmentKpi,
  filteredPlayers,
  assessmentRows,
  showFooter,
  showLegend,
  exportedBy,
}) {
  return (
    <>
      <ArtboardHeader
        title="TEAM PERFORMANCE SUMMARY"
        subtitle={`${periodMeta.kindLabel} EXECUTIVE DIGEST · ${periodMeta.rangeLabel.toUpperCase()}`}
        teamName={teamName}
        divisionName={divisionName}
        dateLabel={todayLabel}
      />
      <div className="flex flex-1 flex-col gap-5 px-8 py-6">
        {showKpi && (
          <div className="grid grid-cols-3 gap-4">
            {[
              ["TEAM ATTENDANCE", `${attendanceData.avgRate}%`, `${attendanceData.sessions.length} Training Sessions`, "var(--ab-good)"],
              ["AVG 3-POINT", `${assessmentKpi.avg3}%`, `2PT ${assessmentKpi.avg2}% · FT ${assessmentKpi.avgFt}%`, "var(--ab-gold)"],
              ["AVG VO2MAX", assessmentKpi.avgVo2, "Team Fitness", "var(--ab-teal)"],
            ].map(([lbl, val, sub, color]) => (
              <div key={lbl} className="ab-card rounded-xl p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ab-muted)]">
                  {lbl}
                </div>
                <div style={{ color }} className="mt-2 font-display text-4xl font-extrabold leading-none">
                  {val}
                </div>
                <div className="mt-1.5 text-xs text-[var(--ab-muted)]">{sub}</div>
              </div>
            ))}
          </div>
        )}
        <div className="ab-card flex-1 rounded-xl p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--ab-gold)]">
            PLAYER SUMMARY ({filteredPlayers.length})
          </div>
          <div className="space-y-2.5">
            {assessmentRows.map((p, idx) => {
              const attRow = attendanceData.rows.find((r) => r.id === p.id);
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--ab-border-soft)] bg-[var(--ab-surface-2)] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display text-xl font-bold text-[var(--ab-gold)]">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="text-sm font-bold">{p.name}</div>
                      <div className="text-[11px] text-[var(--ab-muted)]">{p.grade}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right text-xs">
                    <div>
                      <div className="text-[10px] text-[var(--ab-muted)]">PRESENT</div>
                      <div className="font-bold text-[var(--ab-good)]">{attRow?.rate ?? 0}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--ab-muted)]">3PT</div>
                      <div className="font-bold text-[var(--ab-gold)]">{p.fg3[2]}%</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--ab-muted)]">VO2MAX</div>
                      <div className="font-bold text-[var(--ab-teal)]">
                        {p.vo2 > 0 ? p.vo2.toFixed(1) : "-"}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {showFooter && (
        <ArtboardFooter
          legend={showLegend ? <span>Live data {periodMeta.rangeLabel} ({periodMeta.kindLabel.toLowerCase()})</span> : <span />}
          exportedBy={exportedBy}
          dateLabel={todayLabel}
        />
      )}
    </>
  );
}
