"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { TEMPLATES, TEAM_LABELS, GENDER_LABELS, MONTH_ORDER } from "./exportHelpers";
import {
  computeFilterOptions,
  computeFilteredPlayers,
  computePeriodMeta,
  computeFilteredSessions,
  computeAttendanceData,
  computeOrderedPhysTests,
  computeAssessmentRows,
  computeAssessmentKpi,
} from "./exportData";
import ExportControls from "./ExportControls";
import ExportAttendanceBoard from "./ExportAttendanceBoard";
import { ExportAssessmentBoard, ExportSummaryBoard } from "./ExportOtherBoards";
import "./artboard.css";

export default function ExportStudio() {
  const [template, setTemplate] = useState("attendance");
  const [periodMode, setPeriodMode] = useState("monthly");
  const [theme, setTheme] = useState("dark");
  const [showKpi, setShowKpi] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [showFooter, setShowFooter] = useState(true);

  const [teamName, setTeamName] = useState("MAP Basketball");
  const [divisionName, setDivisionName] = useState("All Divisions");
  const [exportedBy, setExportedBy] = useState("Coach");
  const [todayLabel, setTodayLabel] = useState("");
  const [scale, setScale] = useState(0.7);
  const [boardHeight, setBoardHeight] = useState(810);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState("");

  const [authState, setAuthState] = useState("loading");
  const [seasons, setSeasons] = useState([]);
  const [seasonId, setSeasonId] = useState("");
  const [rawPlayers, setRawPlayers] = useState([]);
  const [rawSessions, setRawSessions] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState("July");
  const [selectedTeam, setSelectedTeam] = useState("ALL");
  const [selectedAge, setSelectedAge] = useState("ALL");
  const [selectedSchool, setSelectedSchool] = useState("ALL");
  const [selectedGender, setSelectedGender] = useState("ALL");
  const [kpiProfiles, setKpiProfiles] = useState([]);

  const stageRef = useRef(null);
  const artboardRef = useRef(null);
  const spec = TEMPLATES[template];

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
    );
  }, []);

  useEffect(() => {
    const token = typeof window !== "undefined" ? sessionStorage.getItem("mo_token") : "";
    if (!token) {
      setAuthState("unauth");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const [sessRes, seasonsRes, kpiRes] = await Promise.all([
          fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          }).then((r) => r.json()),
          fetch(`/api/seasons?token=${encodeURIComponent(token)}`).then((r) => r.json()),
          fetch("/api/kpi", { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => r.json())
            .catch(() => ({ success: false, profiles: [] })),
        ]);
        if (cancelled) return;
        if (!sessRes?.valid) {
          setAuthState("unauth");
          return;
        }
        setAuthState("ok");
        setExportedBy(sessRes.name || sessRes.username || "Coach");
        if (kpiRes?.success && Array.isArray(kpiRes.profiles)) setKpiProfiles(kpiRes.profiles);

        const list = seasonsRes?.seasons || [];
        setSeasons(list);
        const active = list.find((s) => s.status === "active") || list[0];
        if (active) setSeasonId(String(active.id));
      } catch {
        if (!cancelled) setAuthState("unauth");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const token = typeof window !== "undefined" ? sessionStorage.getItem("mo_token") : "";
    if (!token || !seasonId) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/players?season_id=${encodeURIComponent(seasonId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (cancelled || !data?.success) return;

        const all = data.players || [];
        const sentinel = all.find((item) => Array.isArray(item?.__absSessions));
        const playersOnly = all.filter((item) => !item?.__absSessions);
        const sessionsOnly = sentinel?.__absSessions || [];

        setRawPlayers(playersOnly);
        setRawSessions(sessionsOnly);

        const availableMonths = new Set();
        sessionsOnly.forEach((s) => s.month && availableMonths.add(s.month));
        playersOnly.forEach((p) => (p.months || []).forEach((m) => m.label && availableMonths.add(m.label)));
        if (availableMonths.size > 0 && !availableMonths.has(selectedMonth)) {
          const ordered = MONTH_ORDER.find((m) => availableMonths.has(m)) || [...availableMonths][0];
          setSelectedMonth(ordered);
        }
      } catch {
        // Keep current state on transient fetch error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [seasonId]);

  useEffect(() => {
    const updateScale = () => {
      if (!stageRef.current) return;
      const availW = stageRef.current.clientWidth - 48;
      const availH = stageRef.current.clientHeight - 48;
      if (availW <= 0 || availH <= 0) return;
      setScale(Number(Math.min(availW / spec.width, availH / spec.height, 1).toFixed(2)));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [spec.width, spec.height]);

  useEffect(() => {
    if (!artboardRef.current) return;
    const measure = () => {
      if (artboardRef.current) {
        setBoardHeight(Math.max(spec.height, artboardRef.current.scrollHeight));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(artboardRef.current);
    return () => ro.disconnect();
  }, [spec.height, template, showKpi, showFooter, periodMode, selectedMonth]);

  useEffect(() => {
    const parts = [];
    if (selectedTeam !== "ALL") parts.push(TEAM_LABELS[selectedTeam] || selectedTeam);
    if (selectedTeam === "KU" && selectedAge !== "ALL") parts.push(selectedAge);
    if (selectedGender !== "ALL") parts.push(GENDER_LABELS[selectedGender] || selectedGender);
    setDivisionName(parts.length > 0 ? parts.join(" · ") : "All Divisions");
    if (selectedSchool !== "ALL") setTeamName(selectedSchool);
  }, [selectedTeam, selectedAge, selectedGender, selectedSchool]);

  const filterOptions = useMemo(() => computeFilterOptions(rawPlayers, rawSessions), [rawPlayers, rawSessions]);
  const filteredPlayers = useMemo(
    () => computeFilteredPlayers(rawPlayers, { selectedTeam, selectedAge, selectedSchool, selectedGender }),
    [rawPlayers, selectedTeam, selectedAge, selectedSchool, selectedGender]
  );
  const currentSeasonYear = seasons.find((s) => String(s.id) === String(seasonId))?.year || "2026";
  const periodMeta = useMemo(
    () => computePeriodMeta(periodMode, selectedMonth, filterOptions.months, currentSeasonYear),
    [periodMode, selectedMonth, filterOptions.months, currentSeasonYear]
  );
  const filteredSessions = useMemo(
    () => computeFilteredSessions(rawSessions, filteredPlayers, periodMode, periodMeta.monthSet, selectedTeam),
    [rawSessions, filteredPlayers, periodMode, periodMeta.monthSet, selectedTeam]
  );
  const attendanceData = useMemo(
    () => computeAttendanceData(filteredPlayers, filteredSessions, periodMode),
    [filteredPlayers, filteredSessions, periodMode]
  );
  const orderedPhysTests = useMemo(
    () => computeOrderedPhysTests(kpiProfiles, selectedTeam, selectedGender, selectedAge, filteredPlayers),
    [kpiProfiles, selectedTeam, selectedGender, selectedAge, filteredPlayers]
  );
  const assessmentRows = useMemo(
    () => computeAssessmentRows(filteredPlayers, periodMode, selectedMonth, periodMeta.monthSet),
    [filteredPlayers, periodMode, selectedMonth, periodMeta.monthSet]
  );
  const assessmentKpi = useMemo(() => computeAssessmentKpi(assessmentRows), [assessmentRows]);

  const showNotice = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const handleExportImage = async () => {
    if (!artboardRef.current) return;
    setExporting(true);
    try {
      const targetHeight = Math.max(spec.height, artboardRef.current.scrollHeight);
      const dataUrl = await toPng(artboardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: theme === "dark" ? "#180608" : "#ffffff",
        width: spec.width,
        height: targetHeight,
        style: { transform: "none" },
      });
      const link = document.createElement("a");
      const safeTeam = (teamName || "MAP").replace(/[^a-z0-9]/gi, "_").toLowerCase();
      link.download = `map_${template}_${safeTeam}_${periodMeta.tag}.png`;
      link.href = dataUrl;
      link.click();
      showNotice("Downloaded 2× HD PNG.");
    } catch {
      showNotice("Failed to render export image.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0f0708] text-[#f8f4f0] lg:h-screen lg:flex-row lg:overflow-hidden">
      <ExportControls
        authState={authState}
        template={template} setTemplate={setTemplate}
        seasons={seasons} seasonId={seasonId} setSeasonId={setSeasonId}
        filterOptions={filterOptions}
        selectedMonth={selectedMonth} setSelectedMonth={setSelectedMonth}
        selectedTeam={selectedTeam} setSelectedTeam={setSelectedTeam}
        selectedAge={selectedAge} setSelectedAge={setSelectedAge}
        selectedGender={selectedGender} setSelectedGender={setSelectedGender}
        selectedSchool={selectedSchool} setSelectedSchool={setSelectedSchool}
        periodMode={periodMode} setPeriodMode={setPeriodMode}
        currentSeasonYear={currentSeasonYear}
        theme={theme} setTheme={setTheme}
        showKpi={showKpi} setShowKpi={setShowKpi}
        showBest={showBest} setShowBest={setShowBest}
        showLegend={showLegend} setShowLegend={setShowLegend}
        showFooter={showFooter} setShowFooter={setShowFooter}
        teamName={teamName} setTeamName={setTeamName}
        divisionName={divisionName} setDivisionName={setDivisionName}
        exportedBy={exportedBy} setExportedBy={setExportedBy}
        exporting={exporting} onExportImage={handleExportImage}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-map-gold/20 bg-[#140608] px-5 py-2.5">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="rounded border border-map-gold/40 bg-map-gold/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-map-gold">
              Live Preview
            </span>
            <span className="text-map-cream/80">
              {spec.label} · {spec.width} × {spec.height} px ({spec.ratio}) · {filteredPlayers.length} players
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-map-cream/70">
            <span>Scale: {Math.round(scale * 100)}% (Fit Screen)</span>
            <span>Export Quality: 2× HD PNG</span>
          </div>
        </div>

        <div ref={stageRef} className="preview-stage print-stage flex flex-1 items-start justify-center overflow-auto p-6">
          <div style={{ width: Math.round(spec.width * scale), height: Math.round(boardHeight * scale) }} className="relative shrink-0">
            <div
              id="export-artboard"
              ref={artboardRef}
              style={{ width: spec.width, minHeight: spec.height, transform: `scale(${scale})` }}
              className={`artboard artboard-bg flex flex-col ${theme === "dark" ? "theme-dark" : "theme-light"}`}
            >
              {template === "attendance" && (
                <ExportAttendanceBoard
                  periodMeta={periodMeta} attendanceData={attendanceData}
                  teamName={teamName} divisionName={divisionName} todayLabel={todayLabel}
                  selectedMonth={selectedMonth} currentSeasonYear={currentSeasonYear}
                  showKpi={showKpi} showBest={showBest} showFooter={showFooter}
                  showLegend={showLegend} exportedBy={exportedBy}
                />
              )}
              {template === "assessment" && (
                <ExportAssessmentBoard
                  periodMeta={periodMeta} teamName={teamName} divisionName={divisionName}
                  todayLabel={todayLabel} showKpi={showKpi} assessmentKpi={assessmentKpi}
                  orderedPhysTests={orderedPhysTests} assessmentRows={assessmentRows}
                  showFooter={showFooter} showLegend={showLegend} exportedBy={exportedBy}
                />
              )}
              {template === "summary" && (
                <ExportSummaryBoard
                  periodMeta={periodMeta} teamName={teamName} divisionName={divisionName}
                  todayLabel={todayLabel} showKpi={showKpi} attendanceData={attendanceData}
                  assessmentKpi={assessmentKpi} filteredPlayers={filteredPlayers}
                  assessmentRows={assessmentRows} showFooter={showFooter}
                  showLegend={showLegend} exportedBy={exportedBy}
                />
              )}
            </div>
          </div>
        </div>
      </main>

      {toast && (
        <div className="no-print fixed bottom-5 right-5 rounded-lg border border-map-gold/40 bg-[#250b0e] px-4 py-2.5 text-xs font-semibold text-map-cream shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
