'use client';

import { F, statsFrom, summaryClass } from './absensiHelpers';

export default function AbsensiTable({
  bridge,
  players,
  teams,
  cat,
  teamFilter,
  tableMonth,
  school,
  age,
  isAdmin,
  isPelatih,
  isReadOnly,
  teamKeyOf,
  sessionsForTeam,
}) {
  const matchSchool = (p) => window.matchSchool(p, school);
  const matchGrade = (kelas) => window.matchGradeFilter(kelas, age);

  const sessionsForTeamFiltered = (team) => {
    const all = sessionsForTeam(team);
    if (tableMonth === 'all') return all;
    return all.filter((s) => s.month === tableMonth);
  };

  const getFilteredPlayers = () => players.filter((p) => {
    if (p.__absSessions) return false;
    if (!matchSchool(p)) return false;
    if (cat === 'none' || teamFilter === 'none') {
      return (school !== 'all' || age !== 'all') && matchGrade(p.kelas);
    }
    if (teamFilter === 'all') return matchGrade(p.kelas);
    if (teamKeyOf(p) !== teamFilter) return false;
    if (!matchGrade(p.kelas)) return false;
    return true;
  });

  const renderSessionTh = (s, single) => (
    <th key={s.id} style={{ minWidth: 52, maxWidth: 65, padding: '4px 3px', textAlign: 'center' }}>
      <div style={{ fontSize: single ? '.65rem' : '.63rem', color: '#E8B800', fontWeight: 800 }}>{s.date}</div>
      <div style={{ fontSize: single ? '.55rem' : '.53rem', color: '#EAD7CE' }}>{String(s.month).slice(0, 3)}</div>
      <div style={{ fontSize: single ? '.52rem' : '.5rem', color: '#EAD7CE' }}>{String(s.day).slice(0, 3)}</div>
      {isAdmin ? (
        <button type="button" className="abs-del-btn" aria-label="Delete session" style={{ marginTop: single ? 3 : 2, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => bridge.deleteSession(s.id)}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      ) : null}
    </th>
  );

  const renderPlayerRow = (p, cols, statsSource, single) => {
    const { pct, H, S, I, A } = statsFrom(p, statsSource);
    const cls = summaryClass(pct);
    return (
      <tr className="abs-tr" key={p.id}>
        <td className="abs-td-name">
          <div style={{ fontWeight: 600, fontSize: '.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 130 }}>{p.nama}</div>
          <div style={{ fontSize: '.57rem', color: '#EAD7CE', whiteSpace: single ? 'nowrap' : 'normal' }}>
            {single ? `${p.kelas} · ${p.team} ${p.gender}` : p.kelas}
          </div>
        </td>
        {cols.map((s) => {
          const val = (p.attendance || {})[s.id] || '';
          return (
            <td key={s.id} style={{ padding: '4px 3px', textAlign: 'center' }}>
              {isReadOnly ? (
                val
                  ? <div className={`abs-ro-badge abs-ro-${val}`}>{val}</div>
                  : <span className="abs-ro-empty">—</span>
              ) : (
                <select
                  id={`acell-${p.id}-${s.id}`}
                  className={`abs-sel-cell${val ? ' val-' + val : ''}`}
                  value={val}
                  onChange={(e) => bridge.setCell(p.id, s.id, e.target.value)}
                >
                  <option value="">—</option>
                  <option value="H">{single ? 'H Present' : 'H'}</option>
                  <option value="S">{single ? 'S Sick' : 'S'}</option>
                  <option value="I">{single ? 'I Excused' : 'I'}</option>
                  <option value="A">{single ? 'A Absent' : 'A'}</option>
                </select>
              )}
            </td>
          );
        })}
        <td style={{ textAlign: 'center', padding: single ? '4px 6px' : undefined }}>
          <span className={`abs-summary-col ${cls}`}>{pct}%</span>
          <div style={{ fontSize: single ? '.55rem' : '.53rem', color: '#EAD7CE', marginTop: 1 }}>{H}H·{S}S·{I}I·{A}A</div>
        </td>
      </tr>
    );
  };

  let tableHead = null;
  let tableBody = null;
  const needsSelection = !isPelatih && cat === 'none' && school === 'all' && age === 'all';

  if (needsSelection) {
    tableBody = (
      <tr>
        <td colSpan={100} style={{ padding: 36, textAlign: 'center', color: '#D8B8BD', fontSize: '.85rem' }}>
          Select a Level or Team filter above to view attendance.
        </td>
      </tr>
    );
  } else if (teamFilter === 'all') {
    const groups = teams.map((t) => ({ key: t.key, label: `${t.icon} ${t.label}`, color: t.color }));
    const rows = [];
    groups.forEach((g) => {
      const cols = sessionsForTeamFiltered(g.key);
      const allSessions = sessionsForTeam(g.key);
      const gPlayers = players.filter((p) => !p.__absSessions && teamKeyOf(p) === g.key);
      const monthLabel = tableMonth === 'all' ? '' : ` (${tableMonth})`;
      rows.push(
        <tr key={`gh-${g.key}`}>
          <td colSpan={100} style={{ padding: '10px 12px 6px', background: '#1B070B' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: F, fontWeight: 800, fontSize: '.9rem', letterSpacing: '.12em', textTransform: 'uppercase', color: g.color }}>{g.label}{monthLabel}</span>
              <span style={{ fontSize: '.6rem', color: '#EAD7CE' }}>{cols.length} sessions · {gPlayers.length} players</span>
            </div>
          </td>
        </tr>
      );
      if (cols.length) {
        rows.push(
          <tr key={`sh-${g.key}`} style={{ background: '#120407' }}>
            <th className="abs-th-name" style={{ position: 'sticky', left: 0, background: '#120407', textAlign: 'left', padding: '5px 12px', fontSize: '.59rem', color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.1em' }}>Player</th>
            {cols.map((s) => renderSessionTh(s, false))}
            <th style={{ minWidth: 70, textAlign: 'center', fontSize: '.59rem', color: '#EAD7CE', textTransform: 'uppercase', letterSpacing: '.08em' }}>Summary{tableMonth !== 'all' ? ' (this month)' : ' (total)'}</th>
          </tr>
        );
      } else {
        rows.push(
          <tr key={`none-${g.key}`}>
            <td colSpan={100} style={{ padding: '8px 16px', color: '#D8B8BD', fontSize: '.72rem', fontStyle: 'italic' }}>
              {tableMonth === 'all'
                ? 'No training sessions yet. Click + Session to add one.'
                : `No sessions recorded for ${tableMonth}. Switch the month filter or click + Session to add one.`}
            </td>
          </tr>
        );
      }
      if (!gPlayers.length) {
        rows.push(
          <tr key={`np-${g.key}`}>
            <td colSpan={100} style={{ padding: '12px 16px', color: '#D8B8BD', fontSize: '.75rem' }}>No players in {g.label} yet.</td>
          </tr>
        );
      } else if (cols.length) {
        const statsSource = tableMonth === 'all' ? allSessions : cols;
        gPlayers.forEach((p) => rows.push(renderPlayerRow(p, cols, statsSource, false)));
      }
      rows.push(
        <tr key={`sp-${g.key}`}>
          <td colSpan={100} style={{ height: 10, background: '#1B070B' }}></td>
        </tr>
      );
    });
    tableBody = rows;
  } else {
    const cols = sessionsForTeamFiltered(teamFilter);
    const allSessions = sessionsForTeam(teamFilter);
    const filteredPlayers = getFilteredPlayers();
    const statsSource = tableMonth === 'all' ? allSessions : cols;

    tableHead = (
      <tr>
        <th className="abs-th-name">Player</th>
        {cols.map((s) => renderSessionTh(s, true))}
        <th style={{ minWidth: 70 }}>Summary{tableMonth !== 'all' ? ' (this month)' : ' (total)'}</th>
      </tr>
    );

    if (!filteredPlayers.length) {
      tableBody = (
        <tr>
          <td colSpan={cols.length + 2} style={{ textAlign: 'center', padding: 36, color: '#D8B8BD', fontSize: '.85rem' }}>No players in this team yet. Add players from Roster.</td>
        </tr>
      );
    } else if (!cols.length) {
      tableBody = (
        <tr>
          <td colSpan={3} style={{ textAlign: 'center', padding: 36, color: '#D8B8BD', fontSize: '.85rem' }}>
            {tableMonth === 'all'
              ? 'No training sessions yet. Click + Session to add one.'
              : `No sessions recorded for ${tableMonth}. Switch the month filter or click + Session to add one.`}
          </td>
        </tr>
      );
    } else {
      tableBody = filteredPlayers.map((p) => renderPlayerRow(p, cols, statsSource, true));
    }
  }

  return (
    <div className="kard" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="abs-grid">
        <table className="abs-table" id="abs-main-table">
          {tableHead ? <thead>{tableHead}</thead> : <thead></thead>}
          <tbody>{tableBody}</tbody>
        </table>
      </div>
    </div>
  );
}
