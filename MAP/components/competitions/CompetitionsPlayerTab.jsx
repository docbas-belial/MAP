'use client';

import { useEffect, useRef } from 'react';

const clampPct = (val) => {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, 100);
};

export function PlayerDetailSection({ bridge, state, pool, isPlayer }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  const active = pool.length
    ? pool.find((p) => p.id === state.selectedPlayerId) || pool[0]
    : null;

  const metrics = active
    ? bridge.computeCompMetrics(
        active,
        state.detailYear,
        state.detailTeam,
        state.detailComp
      )
    : null;

  // Gambar ulang Chart.js radar dan selalu destroy instance sebelumnya.
  useEffect(() => {
    if (chartRef.current) {
      try {
        chartRef.current.destroy();
      } catch {}
      chartRef.current = null;
    }

    if (!active || !active.stats_cache || !metrics) return undefined;
    const cvs = canvasRef.current;
    if (!cvs || typeof window === 'undefined' || typeof window.Chart === 'undefined') {
      return undefined;
    }

    const rawDisplay = [
      `${bridge.fmtNum(metrics.fgPct)}%`,
      `${bridge.fmtNum(metrics.p2Pct)}%`,
      `${bridge.fmtNum(metrics.p3Pct)}%`,
      `${bridge.fmtNum(metrics.ftPct)}%`,
      `${bridge.fmtNum(metrics.rpg)} /g`,
      `${bridge.fmtNum(metrics.apg)} /g`,
      `${bridge.fmtNum(metrics.tovPerGame)} /g`,
    ];

    const dataVals = [
      clampPct(metrics.fgPct),
      clampPct(metrics.p2Pct),
      clampPct(metrics.p3Pct),
      clampPct(metrics.ftPct),
      clampPct((metrics.rpg / 12) * 100),
      clampPct((metrics.apg / 8) * 100),
      clampPct((metrics.tovPerGame / 6) * 100),
    ];

    chartRef.current = new window.Chart(cvs.getContext('2d'), {
      type: 'radar',
      data: {
        labels: [
          `FG% (${rawDisplay[0]})`,
          `2PT% (${rawDisplay[1]})`,
          `3PT% (${rawDisplay[2]})`,
          `FT% (${rawDisplay[3]})`,
          `REB (${rawDisplay[4]})`,
          `AST (${rawDisplay[5]})`,
          `TO (${rawDisplay[6]})`,
        ],
        datasets: [
          {
            label: 'Per Game Profile',
            data: dataVals,
            backgroundColor: 'rgba(255, 107, 26, 0.24)',
            borderColor: '#FF6B1A',
            borderWidth: 2.2,
            pointBackgroundColor: '#FF8A3D',
            pointBorderColor: '#141013',
            pointBorderWidth: 1.5,
            pointRadius: 3.8,
            pointHoverRadius: 5.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${rawDisplay[ctx.dataIndex]}`,
            },
          },
        },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: {
              display: false,
              stepSize: 25,
            },
            grid: {
              color: 'rgba(255, 255, 255, 0.08)',
            },
            angleLines: {
              color: 'rgba(255, 255, 255, 0.08)',
            },
            pointLabels: {
              color: '#FAF0E6',
              font: {
                family: "'Barlow Condensed', sans-serif",
                size: 11,
                weight: '700',
              },
            },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        try {
          chartRef.current.destroy();
        } catch {}
        chartRef.current = null;
      }
    };
  }, [
    active?.id,
    active?.stats_synced_at,
    state.detailYear,
    state.detailTeam,
    state.detailComp,
    metrics?.gp,
    metrics?.pts,
    metrics?.fgPct,
    metrics?.p2Pct,
    metrics?.p3Pct,
    metrics?.ftPct,
    metrics?.rpg,
    metrics?.apg,
    metrics?.tovPerGame,
    bridge,
  ]);

  if (!pool.length || !active || !metrics) {
    return (
      <div className="comp-card" id="comp-detail-section">
        <div className="comp-empty">
          {isPlayer
            ? 'Token statistik kompetisi Anda belum diatur oleh Admin.'
            : 'Belum ada pemain yang memiliki link/token statsyour.vercel.app.'}
        </div>
      </div>
    );
  }

  const entries = active.stats_cache?.entries || [];
  const years = [...new Set(entries.map((e) => String(e.year || '')).filter(Boolean))]
    .sort()
    .reverse();
  const teams = [...new Set(entries.map((e) => String(e.team || '')).filter(Boolean))].sort();
  const comps = [
    ...new Set(entries.map((e) => String(e.competition || '')).filter(Boolean)),
  ].sort();

  const extInfo = active.stats_cache?.player || {};
  const syncedTxt = active.stats_synced_at
    ? `Last sync: ${new Date(active.stats_synced_at).toLocaleString('id-ID')}`
    : 'Belum pernah di-sync';
  const isSyncingThis = state.syncingId === active.id;

  return (
    <div className="comp-card" id="comp-detail-section">
      <div className="comp-player-header">
        <div className="comp-player-ident">
          <div className="comp-player-num">#{extInfo.number || '—'}</div>
          <div>
            <div className="comp-player-name">{active.full_name || active.name}</div>
            <div className="comp-player-sub">
              {active.team} {active.gender}
              {extInfo.position ? ` · ${extInfo.position}` : ''} · {syncedTxt}
            </div>
          </div>
        </div>
        <div className="comp-filter-row">
          <select
            className="comp-select"
            value={state.detailYear}
            onChange={(e) => bridge.setDetailYear(e.target.value)}
          >
            <option value="all">All Years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            className="comp-select"
            value={state.detailTeam}
            onChange={(e) => bridge.setDetailTeam(e.target.value)}
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            className="comp-select"
            value={state.detailComp}
            onChange={(e) => bridge.setDetailComp(e.target.value)}
          >
            <option value="all">All Competitions</option>
            {comps.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {active.has_stats_token && (
            <button
              type="button"
              className="comp-btn-dark"
              disabled={isSyncingThis}
              onClick={() => bridge.syncCompetitionPlayer(active.id)}
            >
              {isSyncingThis ? 'Syncing...' : '↻ Sync'}
            </button>
          )}
        </div>
      </div>

      {!active.stats_cache ? (
        <div className="comp-empty">
          Data statistik belum disinkronkan.{' '}
          {active.has_stats_token ? (
            <>
              Klik tombol <b>↻ Sync</b> di atas untuk mengambil data dari statsyour.vercel.app.
            </>
          ) : (
            'Admin perlu mengisi token statsyour.vercel.app terlebih dahulu.'
          )}
        </div>
      ) : (
        <>
          {/* Ringkasan (GP, Minutes Play, Efficiency) + Per Game Radar */}
          <div className="comp-overview-grid">
            <div className="comp-summary-stack">
              <div className="comp-sum-box">
                <div className="comp-sum-lbl">Games Played (GP)</div>
                <div className="comp-sum-big">{metrics.gp}</div>
                <div className="comp-comp-pills">
                  {metrics.competitions.length ? (
                    metrics.competitions.map((c) => (
                      <span key={c} className="comp-pill">
                        {c}
                      </span>
                    ))
                  ) : (
                    <span className="comp-sum-sub">Belum ada kompetisi</span>
                  )}
                </div>
              </div>
              <div className="comp-sum-box">
                <div className="comp-sum-lbl">Minutes Play</div>
                <div className="comp-sum-big">{bridge.fmtMinutes(metrics.minTotal)}</div>
                <div className="comp-sum-sub">
                  {bridge.fmtNum(metrics.minPerGame, 1)} min / game
                </div>
              </div>
              <div className="comp-sum-box">
                <div className="comp-sum-lbl">Efficiency</div>
                <div className="comp-sum-big">{Math.round(metrics.effTotal)}</div>
                <div className="comp-sum-sub">{bridge.fmtNum(metrics.effAvg, 1)} eff / game</div>
              </div>
            </div>
            <div className="comp-radar-card">
              <div className="comp-radar-head">
                <div className="comp-radar-title">Per Game</div>
                <div className="comp-radar-sub">
                  {state.detailComp === 'all' ? 'Semua Kompetisi' : state.detailComp}
                </div>
              </div>
              <div className="comp-radar-canvas-wrap">
                <canvas ref={canvasRef} id="comp-radar-canvas"></canvas>
              </div>
            </div>
          </div>

          {/* Per Game Averages */}
          <div className="comp-block-title">Per Game Averages</div>
          <div className="comp-stat-grid">
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">PPG</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.ppg)}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FG / Game</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.fgPerGame)}</div>
              <div className="comp-stat-sub">{bridge.fmtNum(metrics.fgaPerGame)} FGA/g</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FT / Game</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.ftPerGame)}</div>
              <div className="comp-stat-sub">{bridge.fmtNum(metrics.ftaPerGame)} FTA/g</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">REB / Game</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.rpg)}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">AST / Game</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.apg)}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">TO / Game</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.tovPerGame)}</div>
            </div>
          </div>

          {/* Shooting Percentages */}
          <div className="comp-block-title">Shooting Percentages</div>
          <div className="comp-stat-grid">
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FG%</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.fgPct)}%</div>
              <div className="comp-stat-sub">
                {metrics.fgm}/{metrics.fga}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">2PT%</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.p2Pct)}%</div>
              <div className="comp-stat-sub">
                {metrics.pm2}/{metrics.pa2}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">3PT%</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.p3Pct)}%</div>
              <div className="comp-stat-sub">
                {metrics.pm3}/{metrics.pa3}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FT%</div>
              <div className="comp-stat-val">{bridge.fmtNum(metrics.ftPct)}%</div>
              <div className="comp-stat-sub">
                {metrics.ftm}/{metrics.fta}
              </div>
            </div>
          </div>

          {/* Total Semua Game */}
          <div className="comp-block-title">Total Semua Game</div>
          <div className="comp-stat-grid">
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">PTS</div>
              <div className="comp-stat-val">{metrics.pts}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FG (FGM/FGA)</div>
              <div className="comp-stat-val">
                {metrics.fgm}/{metrics.fga}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">2PT (2PM/2PA)</div>
              <div className="comp-stat-val">
                {metrics.pm2}/{metrics.pa2}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">3PT (3PM/3PA)</div>
              <div className="comp-stat-val">
                {metrics.pm3}/{metrics.pa3}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">FT (FTM/FTA)</div>
              <div className="comp-stat-val">
                {metrics.ftm}/{metrics.fta}
              </div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">Offensive Rebound (ORB)</div>
              <div className="comp-stat-val">{metrics.orb}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">Defensive Rebound (DRB)</div>
              <div className="comp-stat-val">{metrics.drb}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">Rebound (TRB)</div>
              <div className="comp-stat-val">{metrics.trb}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">AST</div>
              <div className="comp-stat-val">{metrics.ast}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">STL</div>
              <div className="comp-stat-val">{metrics.stl}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">TO</div>
              <div className="comp-stat-val">{metrics.tov}</div>
            </div>
            <div className="comp-stat-box">
              <div className="comp-stat-lbl">BLK</div>
              <div className="comp-stat-val">{metrics.blk}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function CompetitionsPlayerTab({ bridge, state, withStats }) {
  const { playerCat, playerGender, playerSchool, selectedPlayerId } = state;

  const levelOpts = ['SMP', 'SMA', 'UNIV', 'KU'].filter((lvl) =>
    withStats.some((p) => p.team === lvl)
  );
  const availLevels = levelOpts.length ? levelOpts : ['SMP', 'SMA', 'UNIV', 'KU'];
  const activeCat = playerCat && availLevels.includes(playerCat) ? playerCat : '';

  const genderOpts = activeCat
    ? ['Putra', 'Putri'].filter((g) =>
        withStats.some((p) => p.team === activeCat && p.gender === g)
      )
    : [];
  const activeGender = playerGender && genderOpts.includes(playerGender) ? playerGender : '';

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
  const activeSchool = playerSchool && schoolOpts.includes(playerSchool) ? playerSchool : '';

  const playerOpts =
    activeCat && activeGender && activeSchool
      ? withStats.filter(
          (p) =>
            p.team === activeCat &&
            p.gender === activeGender &&
            String(p.school_name || '').trim() === activeSchool
        )
      : [];
  const activePlayerId =
    selectedPlayerId && playerOpts.some((p) => p.id === selectedPlayerId) ? selectedPlayerId : '';

  return (
    <>
      <div className="comp-filter-bar">
        <span className="comp-filter-label">Filter Player:</span>
        <select
          className="comp-select"
          aria-label="Level Pemain"
          value={activeCat}
          onChange={(e) => bridge.setPlayerCat(e.target.value)}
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
          aria-label="Gender Pemain"
          disabled={!activeCat}
          value={activeGender}
          onChange={(e) => bridge.setPlayerGender(e.target.value)}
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
          aria-label="Nama Tim Pemain"
          disabled={!activeGender}
          value={activeSchool}
          onChange={(e) => bridge.setPlayerSchool(e.target.value)}
        >
          <option value="">-- Pilih Nama Tim --</option>
          {schoolOpts.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="comp-select"
          aria-label="Nama Pemain"
          disabled={!activeSchool}
          value={activePlayerId}
          onChange={(e) => bridge.setSelectedPlayerId(e.target.value)}
        >
          <option value="">-- Pilih Nama Pemain --</option>
          {playerOpts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name || p.name}
            </option>
          ))}
        </select>
      </div>

      {!activeCat || !activeGender || !activeSchool || !activePlayerId ? (
        <div className="comp-empty" id="comp-detail-section">
          <div className="comp-empty-title">Pilih Pemain Terlebih Dahulu</div>
          <div className="comp-empty-sub">
            Silakan pilih Level, Gender, Nama Tim, dan Nama Pemain pada filter di atas untuk
            menampilkan statistik detail pemain.
          </div>
        </div>
      ) : (
        <PlayerDetailSection
          bridge={bridge}
          state={{ ...state, selectedPlayerId: activePlayerId }}
          pool={playerOpts}
          isPlayer={false}
        />
      )}
    </>
  );
}
