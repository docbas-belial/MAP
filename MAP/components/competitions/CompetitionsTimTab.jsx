'use client';

export default function CompetitionsTimTab({ bridge, state, withStats }) {
  const { timCat, timGender, timSchool, top5Comp, top5Mode } = state;

  const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'].filter((lvl) =>
    withStats.some((p) => p.team === lvl)
  );
  const availLevels = levelOpts.length ? levelOpts : ['SMP', 'SMA', 'UNIV', 'KU'];
  const activeCat = timCat && availLevels.includes(timCat) ? timCat : '';

  const genderOpts = activeCat
    ? ['Putra', 'Putri'].filter((g) =>
        withStats.some((p) => p.team === activeCat && p.gender === g)
      )
    : [];
  const activeGender = timGender && genderOpts.includes(timGender) ? timGender : '';

  const schoolOpts =
    activeCat && activeGender
      ? [
          ...new Set(
            withStats
              .filter((p) => p.team === activeCat && p.gender === activeGender)
              .map((p) => String(p.school_name || '').trim())
              .filter(Boolean)
          ),
        ].sort()
      : [];
  const activeSchool = timSchool && schoolOpts.includes(timSchool) ? timSchool : '';

  const teamPlayers =
    activeCat && activeGender && activeSchool
      ? withStats.filter(
          (p) =>
            p.team === activeCat &&
            p.gender === activeGender &&
            String(p.school_name || '').trim() === activeSchool
        )
      : [];

  // Opsi kompetisi untuk Top 5
  const compSet = new Set();
  teamPlayers.forEach((p) => {
    const entries = p.stats_cache?.entries || [];
    entries.forEach((e) => {
      if (e.competition) compSet.add(String(e.competition));
    });
  });
  const compOpts = [...compSet].sort();
  const activeTop5Comp =
    top5Comp !== 'all' && compOpts.includes(top5Comp) ? top5Comp : 'all';

  const isPG = top5Mode === 'per_game';
  const rows = teamPlayers
    .filter((p) => Boolean(p.stats_cache))
    .map((p) => ({
      player: p,
      m: bridge.computeCompMetrics(p, 'all', 'all', activeTop5Comp),
    }))
    .filter((x) => x.m.gp > 0);

  const categories = [
    {
      title: 'PTS',
      rule: isPG ? 'PPG' : 'Total PTS',
      filter: () => true,
      val: (x) => (isPG ? x.m.ppg : x.m.pts),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'Efficiency',
      rule: isPG ? 'EFF / Game' : 'Total EFF',
      filter: () => true,
      val: (x) => (isPG ? x.m.effAvg : x.m.effTotal),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'REB',
      rule: isPG ? 'RPG' : 'Total TRB',
      filter: () => true,
      val: (x) => (isPG ? x.m.rpg : x.m.trb),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'FG%',
      rule: isPG ? 'FIBA: Min. 5.0 FGA/g' : 'FIBA: Min. 15 FGA',
      filter: (x) => (isPG ? x.m.fgaPerGame >= 5 : x.m.fga >= 15),
      val: (x) => x.m.fgPct,
      fmt: (v) => `${bridge.fmtNum(v, 1)}%`,
    },
    {
      title: '2PT%',
      rule: isPG ? 'FIBA: Min. 3.5 2PA/g' : 'FIBA: Min. 10 2PA',
      filter: (x) => (isPG ? x.m.pa2PerGame >= 3.5 : x.m.pa2 >= 10),
      val: (x) => x.m.p2Pct,
      fmt: (v) => `${bridge.fmtNum(v, 1)}%`,
    },
    {
      title: '3PT%',
      rule: isPG ? 'FIBA: Min. 2.5 3PA/g' : 'FIBA: Min. 10 3PA',
      filter: (x) => (isPG ? x.m.pa3PerGame >= 2.5 : x.m.pa3 >= 10),
      val: (x) => x.m.p3Pct,
      fmt: (v) => `${bridge.fmtNum(v, 1)}%`,
    },
    {
      title: 'FT%',
      rule: isPG ? 'FIBA: Min. 2.5 FTA/g' : 'FIBA: Min. 10 FTA',
      filter: (x) => (isPG ? x.m.ftaPerGame >= 2.5 : x.m.fta >= 10),
      val: (x) => x.m.ftPct,
      fmt: (v) => `${bridge.fmtNum(v, 1)}%`,
    },
    {
      title: 'Offensive Rebound (ORB)',
      rule: isPG ? 'ORB / Game' : 'Total ORB',
      filter: () => true,
      val: (x) => (isPG ? x.m.orbPerGame : x.m.orb),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'Defensive Rebound (DRB)',
      rule: isPG ? 'DRB / Game' : 'Total DRB',
      filter: () => true,
      val: (x) => (isPG ? x.m.drbPerGame : x.m.drb),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'AST',
      rule: isPG ? 'APG' : 'Total AST',
      filter: () => true,
      val: (x) => (isPG ? x.m.apg : x.m.ast),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
    {
      title: 'TO (Turnovers)',
      rule: isPG ? 'Terbanyak · Min. 8 min/game' : 'Terbanyak · Min. 10/kompetisi',
      filter: (x) => (isPG ? x.m.minPerGame >= 8 : x.m.maxTovInSingleComp >= 10),
      val: (x) => (isPG ? x.m.tovPerGame : x.m.tov),
      fmt: (v) => (isPG ? bridge.fmtNum(v, 1) : String(Math.round(v))),
    },
  ];

  const rosterFiltered = teamPlayers.filter((p) => {
    if (activeTop5Comp === 'all') return true;
    const m = bridge.computeCompMetrics(p, 'all', 'all', activeTop5Comp);
    return m.gp > 0;
  });

  const missingLabel = !activeCat
    ? 'Level, Gender, dan Nama Tim'
    : !activeGender
      ? 'Gender dan Nama Tim'
      : 'Nama Tim';

  return (
    <>
      <div className="comp-filter-bar">
        <span className="comp-filter-label">Filter Tim:</span>
        <select
          className="comp-select"
          aria-label="Level Tim"
          value={activeCat}
          onChange={(e) => bridge.setTimCat(e.target.value)}
        >
          <option value="">-- Pilih Level --</option>
          {availLevels.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="comp-select"
          aria-label="Gender Tim"
          disabled={!activeCat}
          value={activeGender}
          onChange={(e) => bridge.setTimGender(e.target.value)}
        >
          <option value="">-- Pilih Gender --</option>
          {genderOpts.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <select
          className="comp-select"
          aria-label="Nama Tim"
          disabled={!activeGender}
          value={activeSchool}
          onChange={(e) => bridge.setTimSchool(e.target.value)}
        >
          <option value="">-- Pilih Nama Tim --</option>
          {schoolOpts.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {!activeCat || !activeGender || !activeSchool ? (
        <div className="comp-empty">
          <div className="comp-empty-title">Pilih Tim Terlebih Dahulu</div>
          <div className="comp-empty-sub">
            Silakan pilih {missingLabel} pada filter di atas untuk menampilkan statistik tim dan
            Top 5 Performance.
          </div>
        </div>
      ) : (
        <>
          {/* Top 5 Performance */}
          <div className="comp-card">
            <div className="comp-card-head">
              <div className="comp-card-title">Top 5 Performance</div>
              <div className="comp-filter-row">
                <select
                  className="comp-select"
                  aria-label="Filter Kompetisi Top 5"
                  value={activeTop5Comp}
                  onChange={(e) => bridge.setTop5Comp(e.target.value)}
                >
                  <option value="all">All Competitions</option>
                  {compOpts.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="comp-mode-switch" role="group" aria-label="Mode Perhitungan">
                  <button
                    type="button"
                    className={`comp-mode-btn${top5Mode === 'total' ? ' active' : ''}`}
                    onClick={() => bridge.setTop5Mode('total')}
                  >
                    Total
                  </button>
                  <button
                    type="button"
                    className={`comp-mode-btn${top5Mode === 'per_game' ? ' active' : ''}`}
                    onClick={() => bridge.setTop5Mode('per_game')}
                  >
                    Per Game
                  </button>
                </div>
              </div>
            </div>

            <div className="comp-top5-grid">
              {categories.map((cat) => {
                const top = rows
                  .filter(cat.filter)
                  .map((x) => ({ ...x, score: cat.val(x) }))
                  .sort((a, b) => b.score - a.score)
                  .slice(0, 5);

                return (
                  <div key={cat.title} className="comp-top5-card">
                    <div className="comp-top5-head">
                      <div className="comp-top5-cat">{cat.title}</div>
                      <div className="comp-top5-rule">{cat.rule}</div>
                    </div>
                    {top.length ? (
                      top.map((item, idx) => (
                        <div
                          key={item.player.id}
                          className="comp-top5-row"
                          onClick={() => bridge.selectCompPlayer(item.player.id)}
                        >
                          <div className="comp-top5-left">
                            <div
                              className={`comp-rank-num ${
                                idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : ''
                              }`}
                            >
                              {idx + 1}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="comp-top5-name">{item.player.name}</div>
                              <div className="comp-top5-meta">
                                {item.player.team} {item.player.gender} · {item.m.gp} GP
                              </div>
                            </div>
                          </div>
                          <div className="comp-top5-val">{cat.fmt(item.score)}</div>
                        </div>
                      ))
                    ) : (
                      <div
                        style={{
                          fontSize: '.73rem',
                          color: '#7F6D73',
                          padding: '12px 4px',
                          textAlign: 'center',
                        }}
                      >
                        Belum ada pemain memenuhi syarat
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daftar Pemain Tim */}
          <div className="comp-card">
            <div className="comp-card-head">
              <div className="comp-card-title">Daftar Pemain Tim ({activeSchool})</div>
              <span style={{ fontSize: '.74rem', color: '#C7B3B8' }}>
                {rosterFiltered.length} pemain terdaftar
              </span>
            </div>
            <div className="comp-table-wrap">
              <table className="comp-team-table">
                <thead>
                  <tr>
                    <th>Nama Pemain</th>
                    <th>Level</th>
                    <th>Tim</th>
                    <th>Competitions</th>
                    <th>GP</th>
                    <th>PPG</th>
                    <th>EFF</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rosterFiltered.length ? (
                    rosterFiltered.map((p) => {
                      const m = bridge.computeCompMetrics(p, 'all', 'all', activeTop5Comp);
                      const synced = Boolean(p.stats_cache);
                      return (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 700 }}>{p.full_name || p.name}</td>
                          <td>
                            {p.team} {p.gender}
                            {p.grade ? ` · ${p.grade}` : ''}
                          </td>
                          <td>{p.school_name || '-'}</td>
                          <td>
                            {m.competitions.length
                              ? m.competitions.map((c) => (
                                  <span key={c} className="comp-pill" style={{ marginRight: 4 }}>
                                    {c}
                                  </span>
                                ))
                              : '-'}
                          </td>
                          <td style={{ fontWeight: 700, color: '#FF8A3D' }}>
                            {synced ? m.gp : '-'}
                          </td>
                          <td style={{ fontWeight: 700, color: '#FF8A3D' }}>
                            {synced ? bridge.fmtNum(m.ppg) : '-'}
                          </td>
                          <td style={{ fontWeight: 700, color: '#FF8A3D' }}>
                            {synced ? Math.round(m.effTotal) : '-'}
                          </td>
                          <td>
                            {synced ? (
                              <span className="comp-status-ok">Synced</span>
                            ) : (
                              <span className="comp-status-wait">Belum Sync</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="comp-btn-dark"
                              style={{ padding: '4px 10px', fontSize: '.72rem' }}
                              onClick={() => bridge.selectCompPlayer(p.id)}
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={9}
                        style={{ textAlign: 'center', padding: 24, color: '#A8969B' }}
                      >
                        Belum ada pemain yang masuk pada filter kompetisi ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
