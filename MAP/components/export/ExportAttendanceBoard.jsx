export function ArtboardHeader({ title, subtitle, teamName, divisionName, dateLabel }) {
  return (
    <div className="artboard-header flex items-center justify-between px-8 py-5">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#e5b54f]/40 bg-[#180608]/70">
          <img src="/assets/logo.png" alt="MAP" className="h-8 w-8 object-contain" />
        </div>
        <div>
          <h1 className="font-display text-[32px] font-extrabold leading-none tracking-wide text-[#fbf5ec]">
            {title}
          </h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#e5b54f]">
            {subtitle}
          </p>
        </div>
      </div>
      <div className="text-right">
        <div className="font-display text-2xl font-bold tracking-wide text-[#fbf5ec]">
          {teamName || "MAP Basketball"}
        </div>
        <div className="text-xs font-medium text-[#e5b54f]">{divisionName}</div>
        <div className="mt-0.5 text-[11px] text-[#c8b2a6]">Exported: {dateLabel}</div>
      </div>
    </div>
  );
}

export function ArtboardFooter({ legend, exportedBy, dateLabel }) {
  return (
    <div className="ab-footer mt-auto flex items-center justify-between px-8 py-3 text-[11px]">
      <div className="flex items-center gap-3 text-[var(--ab-muted)]">{legend}</div>
      <div className="text-[var(--ab-muted)]">
        My Assessment Performance • Exported by{" "}
        <span className="font-semibold text-[var(--ab-text)]">{exportedBy}</span> • {dateLabel}
      </div>
    </div>
  );
}

export default function ExportAttendanceBoard({
  periodMeta,
  attendanceData,
  teamName,
  divisionName,
  todayLabel,
  selectedMonth,
  currentSeasonYear,
  showKpi,
  showBest,
  showFooter,
  showLegend,
  exportedBy,
}) {
  return (
    <>
      <ArtboardHeader
        title="TRAINING ATTENDANCE REPORT"
        subtitle={`${periodMeta.kindLabel} RECAP · ${periodMeta.rangeLabel.toUpperCase()} · ${attendanceData.sessions.length} SESSIONS`}
        teamName={teamName}
        divisionName={divisionName}
        dateLabel={todayLabel}
      />
      <div className="flex flex-1 flex-col gap-4 px-8 py-5">
        {showKpi && (
          <div className="grid grid-cols-5 gap-3">
            {[
              [
                "AVG ATTENDANCE",
                `${attendanceData.avgRate}%`,
                `${attendanceData.totalH}/${attendanceData.totalEntries} present`,
                "var(--ab-good)",
              ],
              [
                "TOTAL SESSIONS",
                String(attendanceData.sessions.length),
                `${periodMeta.rangeLabel} · ${attendanceData.totalPlayers} players`,
                "var(--ab-gold)",
              ],
              [
                "100% PRESENT",
                String(attendanceData.perfectPlayers.length),
                attendanceData.perfectPlayers.slice(0, 3).join(", ") || "-",
                "var(--ab-teal)",
              ],
              [
                "% EXCUSED",
                `${attendanceData.izinRate}%`,
                `${attendanceData.totalI} excused`,
                "var(--ab-mid)",
              ],
              [
                "SICK & ABSENT",
                `${attendanceData.absentRate}%`,
                `${attendanceData.totalS} Sick · ${attendanceData.totalA} Absent`,
                "var(--ab-low)",
              ],
            ].map(([lbl, val, sub, color]) => (
              <div key={lbl} className="ab-card rounded-xl px-4 py-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ab-muted)]">
                  {lbl}
                </div>
                <div style={{ color }} className="mt-1 font-display text-3xl font-extrabold leading-none">
                  {val}
                </div>
                <div className="mt-1 truncate text-[11px] text-[var(--ab-muted)]">{sub}</div>
              </div>
            ))}
          </div>
        )}

        <div className="ab-card overflow-hidden rounded-xl">
          {attendanceData.rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--ab-muted)]">
              No player data for this filter.
            </div>
          ) : (
            <table className="ab-table text-xs">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left" rowSpan={2}>PLAYER</th>
                  {!attendanceData.isMultiMonth && attendanceData.sessions.length > 0 && (
                    <th className="py-1.5 text-center" colSpan={attendanceData.sessions.length}>
                      TRAINING SESSIONS — {selectedMonth.toUpperCase()} {currentSeasonYear}
                    </th>
                  )}
                  {attendanceData.isMultiMonth && attendanceData.monthCols.length > 0 && (
                    <th className="py-1.5 text-center" colSpan={attendanceData.monthCols.length}>
                      MONTHLY SUMMARY — {periodMeta.rangeLabel.toUpperCase()}
                    </th>
                  )}
                  <th className="px-3 py-2 text-center" rowSpan={2}>SUMMARY</th>
                  <th className="py-1.5 text-center" colSpan={4}>DETAIL</th>
                </tr>
                <tr>
                  {!attendanceData.isMultiMonth &&
                    attendanceData.sessions.map((s) => (
                      <th key={s.id} className="px-1 py-1 text-center text-[10px]">
                        <div>{s.date}</div>
                        <div className="text-[9px] opacity-75">{String(s.day || "").slice(0, 3).toUpperCase()}</div>
                      </th>
                    ))}
                  {attendanceData.isMultiMonth &&
                    attendanceData.monthCols.map((m) => (
                      <th key={m} className="px-2 py-1 text-center text-[10px]">
                        {m.slice(0, 3).toUpperCase()}
                      </th>
                    ))}
                  {["H", "S", "I", "A"].map((k) => (
                    <th key={k} className="w-8 py-1 text-center text-[10px]">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {attendanceData.rows.map((p) => (
                  <tr key={p.id}>
                    <td className="px-3 py-2">
                      <div className="font-bold text-[var(--ab-text)]">{p.name}</div>
                      <div className="text-[10px] text-[var(--ab-muted)]">{p.grade}</div>
                    </td>
                    {!attendanceData.isMultiMonth &&
                      p.cells.map((c, idx) => (
                        <td key={idx} className="px-1 py-1.5 text-center">
                          {c ? (
                            <span
                              style={{
                                background: `var(--ab-${c.toLowerCase()}-bg)`,
                                color: `var(--ab-${c.toLowerCase()}-fg)`,
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-extrabold"
                            >
                              {c}
                            </span>
                          ) : (
                            <span className="detail-zero">-</span>
                          )}
                        </td>
                      ))}
                    {attendanceData.isMultiMonth &&
                      p.monthCells.map((mc) => (
                        <td key={mc.month} className="px-2 py-1.5 text-center">
                          {mc.filled > 0 ? (
                            <div>
                              <div
                                style={{
                                  color:
                                    mc.rate >= 90
                                      ? "var(--ab-good)"
                                      : mc.rate >= 80
                                      ? "var(--ab-mid)"
                                      : "var(--ab-low)",
                                }}
                                className="font-bold"
                              >
                                {mc.rate}%
                              </div>
                              <div className="text-[10px] text-[var(--ab-muted)]">
                                {mc.h}/{mc.filled}
                              </div>
                            </div>
                          ) : (
                            <span className="detail-zero">-</span>
                          )}
                        </td>
                      ))}
                    <td className="px-3 py-1.5 text-center font-bold">
                      <span
                        style={{
                          color:
                            p.rate >= 90
                              ? "var(--ab-good)"
                              : p.rate >= 80
                              ? "var(--ab-mid)"
                              : "var(--ab-low)",
                        }}
                      >
                        {p.rate}%{showBest && p.rate === 100 && p.h > 0 ? " ★" : ""}
                      </span>
                    </td>
                    <td className="text-center font-bold text-[var(--ab-good)]">{p.h}</td>
                    <td className="text-center">
                      {p.s > 0 ? (
                        <span className="detail-pill" style={{ background: "var(--ab-pill-s-bg)", color: "var(--ab-pill-s-fg)" }}>
                          {p.s}
                        </span>
                      ) : (
                        <span className="detail-zero">0</span>
                      )}
                    </td>
                    <td className="text-center">
                      {p.i > 0 ? (
                        <span className="detail-pill" style={{ background: "var(--ab-pill-i-bg)", color: "var(--ab-pill-i-fg)" }}>
                          {p.i}
                        </span>
                      ) : (
                        <span className="detail-zero">0</span>
                      )}
                    </td>
                    <td className="text-center">
                      {p.a > 0 ? (
                        <span className="detail-pill" style={{ background: "var(--ab-pill-a-bg)", color: "var(--ab-pill-a-fg)" }}>
                          {p.a}
                        </span>
                      ) : (
                        <span className="detail-zero">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {showFooter && (
        <ArtboardFooter
          legend={
            showLegend ? (
              <span>Legend: H Present · S Sick · I Excused · A Absent · ★ 100% Present</span>
            ) : (
              <span />
            )
          }
          exportedBy={exportedBy}
          dateLabel={todayLabel}
        />
      )}
    </>
  );
}
