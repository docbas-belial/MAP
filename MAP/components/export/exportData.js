import { KPI_TEST_CATALOG, getDefaultKpiPreset } from "@/lib/kpi-engine";
import { MONTH_ORDER, matchAgeGrade, teamKeyOf, safePct, safeAvg, normStatus } from "./exportHelpers";

export function computeFilterOptions(rawPlayers, rawSessions) {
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
}

export function computeFilteredPlayers(rawPlayers, { selectedTeam, selectedAge, selectedSchool, selectedGender }) {
  return rawPlayers.filter((p) => {
    if (selectedTeam !== "ALL" && p.team !== selectedTeam) return false;
    if (selectedTeam === "KU" && !matchAgeGrade(p.kelas, selectedAge)) return false;
    if (selectedSchool !== "ALL" && p.school_name !== selectedSchool) return false;
    if (selectedGender !== "ALL" && p.gender !== selectedGender) return false;
    return true;
  });
}

export function computePeriodMeta(periodMode, selectedMonth, availableMonths, currentSeasonYear) {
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
    months = availableMonths;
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
}

export function computeFilteredSessions(rawSessions, filteredPlayers, periodMode, monthSet, selectedTeam) {
  const activeTeamKeys = new Set(filteredPlayers.map((p) => teamKeyOf(p)));
  return rawSessions.filter((s) => {
    if (periodMode !== "yearly" && !monthSet.has(s.month)) return false;
    if (!s.team) return true; // legacy shared session
    if (activeTeamKeys.size > 0) return activeTeamKeys.has(s.team);
    if (selectedTeam !== "ALL") return s.team === selectedTeam || s.team.startsWith(`${selectedTeam}-`);
    return true;
  });
}

export function computeAttendanceData(filteredPlayers, filteredSessions, periodMode) {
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
}

export function computeOrderedPhysTests(kpiProfiles, selectedTeam, selectedGender, selectedAge, filteredPlayers) {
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
}

export function computeAssessmentRows(filteredPlayers, periodMode, selectedMonth, monthSet) {
  return filteredPlayers.map((p) => {
    const pMonths = p.months || [];
    const scoped =
      periodMode === "yearly"
        ? pMonths
        : periodMode === "monthly"
        ? pMonths.filter((x) => x.label === selectedMonth)
        : pMonths.filter((x) => monthSet.has(x.label));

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
}

export function computeAssessmentKpi(assessmentRows) {
  return {
    avg2: Math.round(safeAvg(assessmentRows.map((r) => r.fg2[2]))),
    avg3: Math.round(safeAvg(assessmentRows.map((r) => r.fg3[2]))),
    avgFt: Math.round(safeAvg(assessmentRows.map((r) => r.ft[2]))),
    avgVo2: safeAvg(assessmentRows.map((r) => r.vo2)).toFixed(1),
  };
}
