export const TEMPLATES = {
  attendance: { label: "Attendance", ratio: "16:9", width: 1440, height: 810 },
  assessment: { label: "Assessment", ratio: "16:9", width: 1440, height: 810 },
  summary: { label: "Team Summary", ratio: "4:5", width: 1080, height: 1350 },
};

export const TEAM_LABELS = {
  SMA: "Senior High School",
  SMP: "Junior High School",
  UNIV: "University",
  KU: "Club / Age Group",
  ACADEMY: "Academy (LTAD)",
};

export const GENDER_LABELS = {
  Putra: "Boys",
  Putri: "Girls",
  Mix: "Mix",
};

export const KU_AGES = ["U12", "U13", "U14", "U15", "U16", "U17", "U18"];

export const MONTH_ORDER = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function matchAgeGrade(kelas, age) {
  if (!age || age === "ALL") return true;
  const k = String(kelas || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const num = age.replace(/[^0-9]/g, "");
  return k === age || k === "KU" + num || k.includes("U" + num) || k === num;
}

export function teamKeyOf(p) {
  const t = String(p?.team || "").toUpperCase();
  const g = String(p?.gender || "");
  if (t === "SMP" && g === "Putra") return "SMP";
  if (t && g) return `${t}-${g}`;
  return t || "SMP";
}

export function safePct(num, den) {
  const n = Number(num);
  const d = Number(den);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d <= 0) return 0;
  return Math.round((n / d) * 100);
}

export function safeAvg(values) {
  const valid = values.map(Number).filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return 0;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

export function normStatus(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (s === "H" || s === "HADIR") return "H";
  if (s === "S" || s === "SAKIT") return "S";
  if (s === "I" || s === "IZIN") return "I";
  if (s === "A" || s === "ALPA" || s === "TIDAK HADIR") return "A";
  return "";
}
