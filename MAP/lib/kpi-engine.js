/**
 * MAP KPI Engine — Single Source of Truth for Assessment Test Catalog,
 * International Youth/Collegiate Presets (Ages 8–18 & University), and Score Evaluation.
 */

export const KPI_CATEGORIES = [
  { id: 'endurance', label: 'Endurance', icon: '🫀' },
  { id: 'agility',   label: 'Agility',   icon: '⚡' },
  { id: 'speed',     label: 'Speed',     icon: '💨' },
  { id: 'explosive', label: 'Explosive Power', icon: '🦘' },
  { id: 'shooting',  label: 'Shooting',  icon: '🎯' },
];

export const KPI_TEST_CATALOG = [
  // 1. Endurance
  {
    id: 'beep_test',
    category: 'endurance',
    label: 'Beep Test (20m MSFT)',
    unit: 'Level',
    direction: 'higher_better',
    defaultWeight: 10,
    description: '20m Multi-Stage Fitness Test (level maksimal yang dicapai).',
  },
  {
    id: 'yoyo_test',
    category: 'endurance',
    label: 'Yo-Yo Test (IR1)',
    unit: 'Level',
    direction: 'higher_better',
    defaultWeight: 10,
    description: 'Yo-Yo Intermittent Recovery Test Level 1 (standar stop-and-go basket).',
  },

  // 2. Agility
  {
    id: 'illinois',
    category: 'agility',
    label: 'Illinois Agility',
    unit: 'Detik',
    direction: 'lower_better',
    defaultWeight: 5,
    description: 'Lari kelincahan pola Illinois (makin cepat/kecil detik makin bagus).',
  },
  {
    id: 't_test',
    category: 'agility',
    label: 'T-Test Agility',
    unit: 'Detik',
    direction: 'lower_better',
    defaultWeight: 5,
    description: 'Sprint depan, side-shuffle kiri-kanan, dan backpedal berbentuk T.',
  },
  {
    id: 'lane_agility',
    category: 'agility',
    label: 'Lane Agility Drill',
    unit: 'Detik',
    direction: 'lower_better',
    defaultWeight: 5,
    description: 'Drill kelincahan resmi NBA/NCAA mengelilingi area paint.',
  },

  // 3. Speed
  {
    id: 'sprint_10m',
    category: 'speed',
    label: '10m Sprint',
    unit: 'Detik',
    direction: 'lower_better',
    defaultWeight: 5,
    description: 'Akselerasi awal jarak 10 meter.',
  },
  {
    id: 'sprint_20m',
    category: 'speed',
    label: '20m / 3/4 Court Sprint',
    unit: 'Detik',
    direction: 'lower_better',
    defaultWeight: 5,
    description: 'Kecepatan linear jarak 20 meter / 3/4 lapangan basket.',
  },

  // 4. Explosive Power
  {
    id: 'standing_vertical',
    category: 'explosive',
    label: 'Standing Vertical Jump',
    unit: 'cm',
    direction: 'higher_better',
    defaultWeight: 5,
    description: 'Tinggi loncatan vertikal dari posisi diam (selisih reach).',
  },
  {
    id: 'standing_broad',
    category: 'explosive',
    label: 'Standing Broad Jump',
    unit: 'cm',
    direction: 'higher_better',
    defaultWeight: 5,
    description: 'Jarak lompatan horizontal ke depan dengan dua kaki dari posisi diam.',
  },

  // 5. Shooting
  {
    id: 'shoot_2pt',
    category: 'shooting',
    label: '2-Point Shooting',
    unit: '%',
    direction: 'higher_better',
    defaultWeight: 5,
    hasAttempts: true,
    defaultAttempts: 25,
    description: 'Persentase tembakan 2 angka (Made / Attempt).',
  },
  {
    id: 'shoot_3pt',
    category: 'shooting',
    label: '3-Point Shooting',
    unit: '%',
    direction: 'higher_better',
    defaultWeight: 5,
    hasAttempts: true,
    defaultAttempts: 25,
    description: 'Persentase tembakan 3 angka (Made / Attempt).',
  },
  {
    id: 'shoot_ft',
    category: 'shooting',
    label: 'Free Throw Shooting',
    unit: '%',
    direction: 'higher_better',
    defaultWeight: 5,
    hasAttempts: true,
    defaultAttempts: 10,
    description: 'Persentase tembakan bebas (Made / Attempt).',
  },
];

export const KPI_LEVELS = [
  { id: 'SMP',     label: 'Sekolah — SMP (12–14 thn)' },
  { id: 'SMA',     label: 'Sekolah — SMA (15–18 thn)' },
  { id: 'UNIV',    label: 'Universitas (18+ thn)' },
  { id: 'CLUB',    label: 'Club (8–18 thn)' },
  { id: 'ACADEMY', label: 'Academy (LTAD)' },
];

export const CLUB_AGE_GROUPS = [
  { id: 'U8-10',  label: 'Usia 8–10 Tahun (Mini / Fundamentals)', allowMix: true },
  { id: 'U11-12', label: 'Usia 11–12 Tahun (Pre-Youth)',          allowMix: true },
  { id: 'U13-14', label: 'Usia 13–14 Tahun (Youth / SMP)',        allowMix: false },
  { id: 'U15-16', label: 'Usia 15–16 Tahun (Junior)',             allowMix: false },
  { id: 'U17-18', label: 'Usia 17–18 Tahun (Elite Youth)',        allowMix: false },
];

export const ACADEMY_LTAD_STAGES = [
  {
    id: 'fundamentals',
    label: 'FUNdamentals (Putra 6–9 / Putri 6–8 thn)',
    shortLabel: 'FUNdamentals',
    mappedAge: 'U8-10',
    allowMix: true,
  },
  {
    id: 'learn_to_train',
    label: 'Learn to Train (Putra 9–12 / Putri 8–11 thn)',
    shortLabel: 'Learn to Train',
    mappedAge: 'U11-12',
    allowMix: true,
  },
  {
    id: 'train_to_train',
    label: 'Train to Train (Putra 12–16 / Putri 11–15 thn)',
    shortLabel: 'Train to Train',
    mappedAge: 'U13-14',
    allowMix: false,
  },
  {
    id: 'train_to_compete',
    label: 'Train to Compete (Putra 16–23 / Putri 15–21 thn)',
    shortLabel: 'Train to Compete',
    mappedAge: 'U17-18',
    allowMix: false,
  },
];

export function isMixGenderAllowed(level, ageGroup) {
  if (level === 'CLUB') {
    const found = CLUB_AGE_GROUPS.find((a) => a.id === ageGroup);
    return Boolean(found?.allowMix);
  }
  if (level === 'ACADEMY') {
    const stage = ACADEMY_LTAD_STAGES.find((s) => s.id === ageGroup);
    return Boolean(stage?.allowMix);
  }
  return false;
}

export function getGenderOptionsForScope(level, ageGroup) {
  const base = [
    { id: 'Putra', label: 'Putra (Boys)' },
    { id: 'Putri', label: 'Putri (Girls)' },
  ];
  if (isMixGenderAllowed(level, ageGroup)) {
    base.push({ id: 'Mix', label: 'Mix (Putra & Putri 8–12 thn)' });
  }
  return base;
}

function makeTiers(thresholds, points) {
  return thresholds.map((cutoff, idx) => ({
    cutoff,
    points: points[idx] ?? 1,
  }));
}

/**
 * Generates an internationally-grounded default KPI configuration
 * for a given (level, ageGroup, gender) scope.
 */
export function getDefaultKpiPreset(level = 'SMA', ageGroup = 'ALL', gender = 'Putra') {
  const isGirls = gender === 'Putri';
  const ltadStage =
    level === 'ACADEMY'
      ? ACADEMY_LTAD_STAGES.find((s) => s.id === ageGroup) || null
      : null;
  const effectiveAge =
    level === 'ACADEMY'
      ? ltadStage?.mappedAge || 'U13-14'
      : level === 'CLUB'
      ? ageGroup
      : level === 'SMP'
      ? 'U13-14'
      : level === 'UNIV'
      ? 'UNIV'
      : 'U17-18';

  // Active test defaults per age stage
  let activeIds;
  if (effectiveAge === 'U8-10') {
    activeIds = ['sprint_10m', 'illinois', 'standing_broad', 'shoot_2pt', 'shoot_ft'];
  } else if (effectiveAge === 'U11-12') {
    activeIds = ['beep_test', 'sprint_10m', 'illinois', 'standing_vertical', 'standing_broad', 'shoot_2pt', 'shoot_ft'];
  } else if (effectiveAge === 'U13-14') {
    activeIds = ['beep_test', 'illinois', 'sprint_20m', 'standing_vertical', 'shoot_2pt', 'shoot_3pt', 'shoot_ft'];
  } else if (effectiveAge === 'UNIV') {
    activeIds = ['yoyo_test', 'lane_agility', 'sprint_20m', 'standing_vertical', 'shoot_2pt', 'shoot_3pt', 'shoot_ft'];
  } else {
    // U15-16, U17-18, SMA
    activeIds = ['beep_test', 'illinois', 'sprint_20m', 'standing_vertical', 'shoot_2pt', 'shoot_3pt', 'shoot_ft'];
  }

  // Attempt defaults for shooting
  const shootAttempts =
    effectiveAge === 'U8-10'
      ? { shoot_2pt: 10, shoot_3pt: 10, shoot_ft: 10 }
      : effectiveAge === 'U11-12'
      ? { shoot_2pt: 15, shoot_3pt: 15, shoot_ft: 10 }
      : effectiveAge === 'U13-14'
      ? { shoot_2pt: 20, shoot_3pt: 20, shoot_ft: 10 }
      : { shoot_2pt: 25, shoot_3pt: 25, shoot_ft: 10 };

  // Threshold presets (5 tiers, sorted best -> lowest; fallback below last tier = 1 pt)
  const tierPresets = {
    beep_test:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([7, 6, 5, 4, 3], [10, 8, 6, 4, 2])
        : effectiveAge === 'U13-14'
        ? makeTiers(isGirls ? [8, 7, 6, 5, 4] : [9, 8, 7, 6, 5], [10, 8, 6, 4, 2])
        : makeTiers(isGirls ? [9, 8, 7, 6, 5] : [11, 10, 9, 8, 7], [10, 8, 6, 4, 2]),

    yoyo_test:
      effectiveAge === 'UNIV'
        ? makeTiers(isGirls ? [15.5, 14.5, 13.5, 12.5, 11.5] : [17.5, 16.5, 15.5, 14.5, 13.5], [10, 8, 6, 4, 2])
        : makeTiers(isGirls ? [14.0, 13.0, 12.0, 11.0, 10.0] : [16.0, 15.0, 14.0, 13.0, 12.0], [10, 8, 6, 4, 2]),

    illinois:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([17.5, 18.8, 20.2, 21.8, 23.5], [5, 4, 3, 2, 1])
        : effectiveAge === 'U13-14'
        ? makeTiers(isGirls ? [17.8, 18.8, 20.5, 22.0, 23.5] : [16.2, 17.2, 18.6, 20.0, 21.5], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [17.0, 17.9, 21.7, 23.0, 24.5] : [15.2, 16.1, 18.1, 19.3, 21.0], [5, 4, 3, 2, 1]),

    t_test:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([11.5, 12.5, 13.5, 14.5, 15.5], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [10.8, 11.5, 12.3, 13.2, 14.2] : [9.6, 10.3, 11.1, 12.0, 13.0], [5, 4, 3, 2, 1]),

    lane_agility:
      effectiveAge === 'UNIV'
        ? makeTiers(isGirls ? [11.8, 12.4, 13.0, 13.8, 14.6] : [11.0, 11.5, 12.1, 12.8, 13.6], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [12.5, 13.2, 14.0, 14.8, 15.8] : [11.5, 12.2, 13.0, 13.8, 14.8], [5, 4, 3, 2, 1]),

    sprint_10m:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([2.15, 2.30, 2.45, 2.65, 2.85], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [1.95, 2.10, 2.25, 2.40, 2.60] : [1.80, 1.92, 2.05, 2.20, 2.35], [5, 4, 3, 2, 1]),

    sprint_20m:
      effectiveAge === 'UNIV'
        ? makeTiers(isGirls ? [3.40, 3.60, 3.80, 4.00, 4.25] : [3.05, 3.20, 3.35, 3.55, 3.75], [5, 4, 3, 2, 1])
        : effectiveAge === 'U13-14'
        ? makeTiers(isGirls ? [3.75, 3.95, 4.20, 4.45, 4.75] : [3.45, 3.65, 3.90, 4.15, 4.45], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [3.55, 3.75, 3.95, 4.20, 4.45] : [3.20, 3.38, 3.58, 3.80, 4.05], [5, 4, 3, 2, 1]),

    standing_vertical:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([36, 31, 26, 21, 16], [5, 4, 3, 2, 1])
        : effectiveAge === 'U13-14'
        ? makeTiers(isGirls ? [42, 36, 30, 24, 18] : [50, 43, 36, 29, 22], [5, 4, 3, 2, 1])
        : effectiveAge === 'UNIV'
        ? makeTiers(isGirls ? [58, 52, 45, 38, 32] : [75, 67, 59, 51, 43], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [50, 44, 37, 30, 24] : [65, 57, 49, 41, 33], [5, 4, 3, 2, 1]),

    standing_broad:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([165, 148, 132, 116, 100], [5, 4, 3, 2, 1])
        : effectiveAge === 'U13-14'
        ? makeTiers(isGirls ? [185, 168, 150, 132, 115] : [215, 195, 175, 155, 135], [5, 4, 3, 2, 1])
        : makeTiers(isGirls ? [205, 188, 170, 152, 135] : [245, 225, 205, 185, 165], [5, 4, 3, 2, 1]),

    shoot_2pt:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([60, 45, 30, 15, 5], [5, 4, 3, 2, 1])
        : makeTiers([70, 50, 30, 10, 5], [5, 4, 3, 2, 1]),

    shoot_3pt:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([35, 25, 15, 10, 5], [5, 4, 3, 2, 1])
        : effectiveAge === 'UNIV'
        ? makeTiers([55, 45, 35, 25, 15], [5, 4, 3, 2, 1])
        : makeTiers([50, 40, 30, 20, 10], [5, 4, 3, 2, 1]),

    shoot_ft:
      effectiveAge === 'U8-10' || effectiveAge === 'U11-12'
        ? makeTiers([75, 60, 45, 30, 15], [5, 4, 3, 2, 1])
        : makeTiers([90, 70, 50, 30, 15], [5, 4, 3, 2, 1]),
  };

  const tests = KPI_TEST_CATALOG.map((item) => ({
    id: item.id,
    enabled: activeIds.includes(item.id),
    weight: item.defaultWeight,
    attempts: item.hasAttempts ? shootAttempts[item.id] ?? item.defaultAttempts : null,
    tiers: tierPresets[item.id] || makeTiers([80, 60, 40, 20, 10], [5, 4, 3, 2, 1]),
  }));

  return {
    level,
    ageGroup: level === 'CLUB' || level === 'ACADEMY' ? ageGroup : 'ALL',
    gender,
    organization: '',
    tests,
  };
}

/**
 * Evaluates a single test metric given its KPI config and raw numeric value.
 * Returns 0 when value is empty/invalid; never returns NaN or Infinity.
 */
export function evaluateMetricScore(testDef, testConfig, rawValue) {
  if (!testConfig?.enabled) return 0;
  if (rawValue === '' || rawValue === null || rawValue === undefined) return 0;
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return 0;

  const tiers = Array.isArray(testConfig.tiers) ? [...testConfig.tiers] : [];
  if (!tiers.length) return 0;

  const isLowerBetter = testDef?.direction === 'lower_better';
  tiers.sort((a, b) =>
    isLowerBetter ? Number(a.cutoff) - Number(b.cutoff) : Number(b.cutoff) - Number(a.cutoff)
  );

  for (const tier of tiers) {
    const cutoff = Number(tier.cutoff);
    if (!Number.isFinite(cutoff)) continue;
    const matched = isLowerBetter ? num <= cutoff : num >= cutoff;
    if (matched) {
      const pts = Number(tier.points);
      return Number.isFinite(pts) ? Math.max(0, pts) : 0;
    }
  }
  return 0;
}

/**
 * Evaluates all enabled tests in a KPI profile against a map of { [testId]: rawValue }.
 * Returns category subtotals, total score, max possible score, and percentage.
 */
export function evaluateKpiProfile(profile, valuesByTestId = {}) {
  const byCategory = { endurance: 0, agility: 0, speed: 0, explosive: 0, shooting: 0 };
  const maxByCategory = { endurance: 0, agility: 0, speed: 0, explosive: 0, shooting: 0 };
  const details = {};

  const tests = Array.isArray(profile?.tests) ? profile.tests : [];
  for (const tc of tests) {
    if (!tc?.enabled) continue;
    const def = KPI_TEST_CATALOG.find((d) => d.id === tc.id);
    if (!def) continue;

    const score = evaluateMetricScore(def, tc, valuesByTestId[tc.id]);
    const maxPts = Math.max(
      0,
      Number(tc.weight) || 0,
      ...(Array.isArray(tc.tiers) ? tc.tiers.map((t) => Number(t.points) || 0) : [0])
    );

    byCategory[def.category] = (byCategory[def.category] || 0) + score;
    maxByCategory[def.category] = (maxByCategory[def.category] || 0) + maxPts;
    details[tc.id] = { score, max: maxPts };
  }

  const total = Object.values(byCategory).reduce((a, b) => a + b, 0);
  const maxTotal = Object.values(maxByCategory).reduce((a, b) => a + b, 0);
  const percentage = maxTotal > 0 ? Math.round((total / maxTotal) * 100) : 0;

  return { byCategory, maxByCategory, details, total, maxTotal, percentage };
}
