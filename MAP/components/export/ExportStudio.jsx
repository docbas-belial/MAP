"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { KPI_TEST_CATALOG, getDefaultKpiPreset } from "@/lib/kpi-engine";
import "./artboard.css";

const TEMPLATES = {
  attendance: { label: "Attendance", ratio: "16:9", width: 1440, height: 810 },
  assessment: { label: "Assessment", ratio: "16:9", width: 1440, height: 810 },
  summary: { label: "Team Summary", ratio: "4:5", width: 1080, height: 1350 },
};

const TEAM_LABELS = {
  SMA: "Senior High School",
  SMP: "Junior High School",
  UNIV: "University",
  KU: "Club / Age Group",
  ACADEMY: "Academy (LTAD)",
};

const GENDER_LABELS = {
  Putra: "Boys",
  Putri: "Girls",
  Mix: "Mix",
};

const KU_AGES = ["U12", "U13", "U14", "U15", "U16", "U17", "U18"];

function matchAgeGrade(kelas, age) {
  if (!age || age === "ALL") return true;
  const k = String(kelas || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const num = age.replace(/[^0-9]/g, "");
  return k === age || k === "KU" + num || k.includes("U" + num) || k === num;
}

const MONTH_ORDER = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function teamKeyOf(p) {
  const t = String(p?.team || "").toUpperCase();
  const g = String(p?.gender || "");
  if (t === "SMP" && g === "Putra") return "SMP";
  if (t && g) return `${t}-${g}`;
  return t || "SMP";
}

function safePct(num, den) {
  const n = Number(num);
  const d = Number(den);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d <= 0) return 0;
  return Math.round((n / d) * 100);
}

function safeAvg(values) {
  const valid = values.map(Number).filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return 0;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function normStatus(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (s === "H" || s === "HADIR") return "H";
  if (s === "S" || s === "SAKIT") return "S";
  if (s === "I" || s === "IZIN") return "I";
  if (s === "A" || s === "ALPA" || s === "TIDAK HADIR") return "A";
  return "";
}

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

function ArtboardHeader({ title, subtitle, teamName, divisionName, dateLabel }) {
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

function ArtboardFooter({ legend, exportedBy, dateLabel }) {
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

  // Live API state
  const [authState, setAuthState] = useState("loading"); // loading | ok | unauth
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
      new Date().toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    );
  }, []);

  // Load session & seasons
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
          fetch("/api/kpi", {
            headers: { Authorization: `Bearer ${token}` },
          })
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
        if (kpiRes?.success && Array.isArray(kpiRes.profiles)) {
          setKpiProfiles(kpiRes.profiles);
        }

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

  // Load players & sessions for selected season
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
      const pad = 48;
      const availW = stageRef.current.clientWidth - pad;
      const availH = stageRef.current.clientHeight - pad;
      if (availW <= 0 || availH <= 0) return;
      const next = Math.min(availW / spec.width, availH / spec.height, 1);
      setScale(Number(next.toFixed(2)));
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

  const filterOptions = useMemo(() => {
    const teams = new Set(["SMA", "SMP", "UNIV", "KU"]);
    const schools = new Set();
    const genders = new Set(["Putra", "Putri"]);
    const months = new Set();
    rawPlayers.forEach((p) => {
      if (p.team) teams.add(p.team);
      if (p.school_name) schools.add(p.school_name);
      if (p.gender) genders.add(p.gender);
      (p.months || []).forEach((m) => m.label && months.add(m.label));
    });
    rawSessions.forEach((s) => s.month && months.add(s.month));
    const sortedMonths = [...months].sort((a, b) => {
      const ia = MONTH_ORDER.indexOf(a);
      const ib = MONTH_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return {
      teams: [...teams],
      schools: [...schools],
      genders: [...genders],
      months: sortedMonths.length > 0 ? sortedMonths : ["July"],
    };
  }, [rawPlayers, rawSessions]);

  // Auto-sync division label with active filter
  useEffect(() => {
    const parts = [];
    if (selectedTeam !== "ALL") parts.push(TEAM_LABELS[selectedTeam] || selectedTeam);
    if (selectedTeam === "KU" && selectedAge !== "ALL") parts.push(selectedAge);
    if (selectedGender !== "ALL") parts.push(GENDER_LABELS[selectedGender] || selectedGender);
    setDivisionName(parts.length > 0 ? parts.join(" · ") : "All Divisions");
    if (selectedSchool !== "ALL") setTeamName(selectedSchool);
  }, [selectedTeam, selectedAge, selectedGender, selectedSchool]);

  const filteredPlayers = useMemo(() => {
    return rawPlayers.filter((p) => {
      if (selectedTeam !== "ALL" && p.team !== selectedTeam) return false;
      if (selectedTeam === "KU" && !matchAgeGrade(p.kelas, selectedAge)) return false;
      if (selectedSchool !== "ALL" && p.school_name !== selectedSchool) return false;
      if (selectedGender !== "ALL" && p.gender !== selectedGender) return false;
      return true;
    });
  }, [rawPlayers, selectedTeam, selectedAge, selectedSchool, selectedGender]);

  const currentSeasonYear = seasons.find((s) => String(s.id) === String(seasonId))?.year || "2026";

  const periodMeta = useMemo(() => {
    const idx = MONTH_ORDER.indexOf(selectedMonth);
    let months = [selectedMonth];
    let tag = selectedMonth.toLowerCase();
    let kindLabel = "MONTHLY";

    if (periodMode === "3m") {
      months = idx >= 0 ? MONTH_ORDER.slice(idx, idx + 3) : [selectedMonth];
      tag = `3m_${months[0].slice(0, 3).toLowerCase()}`;
      kindLabel = "3-MONTH";
    } else if (periodMode === "6m") {
      months = idx >= 0 ? MONTH_ORDER.slice(idx, idx + 6) : [selectedMonth];
      tag = `6m_${months[0].slice(0, 3).toLowerCase()}`;
      kindLabel = "6-MONTH";
    } else if (periodMode === "yearly") {
      months = filterOptions.months;
      tag = `yearly_${currentSeasonYear}`;
      kindLabel = "YEARLY";
    }

    const first = months[0] || selectedMonth;
    const last = months[months.length - 1] || selectedMonth;
    const rangeLabel =
      periodMode === "yearly"
        ? `Season ${currentSeasonYear}`
        : months.length > 1
        ? `${first.slice(0, 3)}–${last.slice(0, 3)} ${currentSeasonYear}`
        : `${first} ${currentSeasonYear}`;

    return {
      months,
      monthSet: new Set(months),
      tag,
      kindLabel,
      rangeLabel,
    };
  }, [periodMode, selectedMonth, filterOptions.months, currentSeasonYear]);

  const filteredSessions = useMemo(() => {
    const activeTeamKeys = new Set(filteredPlayers.map((p) => teamKeyOf(p)));
    return rawSessions.filter((s) => {
      if (periodMode !== "yearly" && !periodMeta.monthSet.has(s.month)) return false;
      if (!s.team) return true; // legacy shared session
      if (activeTeamKeys.size > 0) return activeTeamKeys.has(s.team);
      if (selectedTeam !== "ALL") return s.team === selectedTeam || s.team.startsWith(`${selectedTeam}-`);
      return true;
    });
  }, [rawSessions, filteredPlayers, periodMode, periodMeta.monthSet, selectedTeam]);

  const attendanceData = useMemo(() => {
    const isMultiMonth = periodMode !== "monthly";
    const visibleSessions = isMultiMonth ? filteredSessions : filteredSessions.slice(0, 18);
    const monthCols = isMultiMonth
      ? [...new Set(filteredSessions.map((s) => s.month).filter(Boolean))].sort((a, b) => {
          const ia = MONTH_ORDER.indexOf(a);
          const ib = MONTH_ORDER.indexOf(b);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
      : [];

    let totalH = 0;
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;
    let totalEntries = 0;

    const rows = filteredPlayers.map((p) => {
      const attMap = p.attendance || {};
      const pKey = teamKeyOf(p);
      let h = 0, s = 0, i = 0, a = 0;
      const monthBuckets = {};
      monthCols.forEach((m) => {
        monthBuckets[m] = { h: 0, filled: 0 };
      });

      const cells = visibleSessions.map((ses) => {
        if (ses.team && ses.team !== pKey) return "";
        const st = normStatus(attMap[ses.id]);
        if (st === "H") h++;
        else if (st === "S") s++;
        else if (st === "I") i++;
        else if (st === "A") a++;

        if (isMultiMonth && ses.month && monthBuckets[ses.month] && st) {
          monthBuckets[ses.month].filled++;
          if (st === "H") monthBuckets[ses.month].h++;
        }
        return st;
      });

      const monthCells = monthCols.map((m) => {
        const b = monthBuckets[m] || { h: 0, filled: 0 };
        return {
          month: m,
          h: b.h,
          filled: b.filled,
          rate: safePct(b.h, b.filled),
        };
      });

      const filled = h + s + i + a;
      totalH += h;
      totalS += s;
      totalI += i;
      totalA += a;
      totalEntries += filled;
      return {
        id: p.id,
        name: p.nama,
        grade: p.kelas || p.team || "-",
        cells: isMultiMonth ? [] : cells,
        monthCells,
        h,
        s,
        i,
        a,
        rate: safePct(h, filled),
      };
    });

    const perfectPlayers = rows.filter((r) => r.rate === 100 && r.h > 0).map((r) => r.name);

    return {
      isMultiMonth,
      monthCols,
      sessions: visibleSessions,
      rows,
      totalPlayers: rows.length,
      avgRate: safePct(totalH, totalEntries),
      izinRate: safePct(totalI, totalEntries),
      absentRate: safePct(totalS + totalA, totalEntries),
      totalH,
      totalS,
      totalI,
      totalA,
      totalEntries,
      perfectPlayers,
    };
  }, [filteredPlayers, filteredSessions, periodMode]);

  const orderedPhysTests = useMemo(() => {
    const rawTeam =
      selectedTeam !== "ALL"
        ? selectedTeam
        : filteredPlayers[0]?.team || "SMA";
    const kpiTeam = rawTeam === "KU" ? "CLUB" : rawTeam;
    const kpiGender = selectedGender !== "ALL" ? selectedGender : "Putra";
    const kpiAge =
      kpiTeam === "CLUB"
        ? selectedAge !== "ALL"
          ? Number(selectedAge.replace(/[^0-9]/g, "")) || 14
          : 14
        : null;

    const matched =
      kpiProfiles.find(
        (p) =>
          String(p.level || "").toUpperCase() === kpiTeam &&
          p.gender === kpiGender &&
          (kpiTeam !== "CLUB" || Number(String(p.age_group || "").replace(/[^0-9]/g, "")) === kpiAge)
      ) ||
      kpiProfiles.find(
        (p) => String(p.level || "").toUpperCase() === kpiTeam && p.gender === kpiGender
      ) ||
      getDefaultKpiPreset(kpiTeam, kpiTeam === "CLUB" ? `U${kpiAge}` : "ALL", kpiGender);

    const enabledTests = matched?.config?.tests
      ? matched.config.tests.filter((t) => t.enabled).map((t) => t.id)
      : Array.isArray(matched?.tests)
      ? matched.tests.filter((t) => t.enabled).map((t) => t.id)
      : null;

    const selectedIds = enabledTests && enabledTests.length > 0
      ? enabledTests
      : ["beep_test", "illinois"];

    const physList = KPI_TEST_CATALOG.filter(
      (t) => t.category !== "shooting" && selectedIds.includes(t.id)
    );
    if (physList.length > 0) return physList;
    return KPI_TEST_CATALOG.filter(
      (t) => t.id === "beep_test" || t.id === "illinois"
    );
  }, [kpiProfiles, selectedTeam, selectedGender, selectedAge, filteredPlayers]);

  const assessmentRows = useMemo(() => {
    return filteredPlayers.map((p) => {
      const pMonths = p.months || [];
      const scoped =
        periodMode === "yearly"
          ? pMonths
          : periodMode === "monthly"
          ? pMonths.filter((x) => x.label === selectedMonth)
          : pMonths.filter((x) => periodMeta.monthSet.has(x.label));

      const m2 = scoped.reduce((sum, m) => sum + (Number(m.shoot2Made) || 0), 0);
      const a2 = scoped.reduce((sum, m) => sum + (Number(m.shoot2Att) || 0), 0);
      const m3 = scoped.reduce((sum, m) => sum + (Number(m.shoot3Made) || 0), 0);
      const a3 = scoped.reduce((sum, m) => sum + (Number(m.shoot3Att) || 0), 0);
      const mft = scoped.reduce((sum, m) => sum + (Number(m.ftMade) || 0), 0);
      const aft = scoped.reduce((sum, m) => sum + (Number(m.ftAtt) || 0), 0);

      const beepAvg = safeAvg(scoped.map((m) => m.beep));
      const vo2Avg = safeAvg(scoped.map((m) => m.vo2));
      const illAvg = safeAvg(scoped.map((m) => m.illinois));
      const agiAvg = safeAvg(scoped.map((m) => Number(m.illinois) || Number(m.tTest) || 0));

      const physValues = {
        beep_test: beepAvg,
        yoyo_test: safeAvg(scoped.map((m) => m.customTests?.yoyo_test)),
        illinois: illAvg,
        t_test: safeAvg(scoped.map((m) => m.customTests?.t_test)),
        lane_agility: safeAvg(scoped.map((m) => m.customTests?.lane_agility)),
        sprint_10m: safeAvg(scoped.map((m) => m.customTests?.sprint_10m)),
        sprint_20m: safeAvg(scoped.map((m) => m.customTests?.sprint_20m)),
        standing_vertical: safeAvg(scoped.map((m) => m.customTests?.standing_vertical)),
        standing_broad: safeAvg(scoped.map((m) => m.customTests?.standing_broad)),
      };

      return {
        id: p.id,
        name: p.nama,
        grade: p.kelas || p.team || "-",
        fg2: [m2, a2, a2 > 0 ? safePct(m2, a2) : Math.round(safeAvg(scoped.map((m) => m.shoot2)))],
        fg3: [m3, a3, a3 > 0 ? safePct(m3, a3) : Math.round(safeAvg(scoped.map((m) => m.shoot3)))],
        ft: [mft, aft, aft > 0 ? safePct(mft, aft) : Math.round(safeAvg(scoped.map((m) => m.shootFT)))],
        beep: beepAvg > 0 ? (Number.isInteger(beepAvg) ? beepAvg : Number(beepAvg.toFixed(1))) : "-",
        vo2: vo2Avg,
        agility: agiAvg,
        physValues,
      };
    });
  }, [filteredPlayers, periodMode, selectedMonth, periodMeta.monthSet]);

  const assessmentKpi = useMemo(() => {
    return {
      avg2: Math.round(safeAvg(assessmentRows.map((r) => r.fg2[2]))),
      avg3: Math.round(safeAvg(assessmentRows.map((r) => r.fg3[2]))),
      avgFt: Math.round(safeAvg(assessmentRows.map((r) => r.ft[2]))),
      avgVo2: safeAvg(assessmentRows.map((r) => r.vo2)).toFixed(1),
    };
  }, [assessmentRows]);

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
      {/* Left Control Sidebar */}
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
              <ToggleRow label="Highlight Best (★)" checked={showBest} onChange={setShowBest} />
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
            onClick={handleExportImage}
            className="rounded-lg bg-map-gold py-2 text-xs font-bold text-[#1a0709] transition hover:brightness-110 disabled:opacity-60"
          >
            {exporting ? "Rendering..." : "Export 2× PNG"}
          </button>
        </div>
      </aside>

      {/* Right Preview Area */}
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

        <div
          ref={stageRef}
          className="preview-stage print-stage flex flex-1 items-start justify-center overflow-auto p-6"
        >
          <div
            style={{
              width: Math.round(spec.width * scale),
              height: Math.round(boardHeight * scale),
            }}
            className="relative shrink-0"
          >
            <div
              id="export-artboard"
              ref={artboardRef}
              style={{
                width: spec.width,
                minHeight: spec.height,
                transform: `scale(${scale})`,
              }}
              className={`artboard artboard-bg flex flex-col ${
                theme === "dark" ? "theme-dark" : "theme-light"
              }`}
            >
              {template === "attendance" && (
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
              )}

              {template === "assessment" && (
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
              )}

              {template === "summary" && (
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
