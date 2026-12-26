import { supabaseAdmin } from '@/lib/supabase';
import { splitScopeList } from '@/lib/scoping';
import { UUID_RE } from './playersHelpers';

const MONTH_NUM = {
  January: '01', February: '02', March: '03', April: '04',
  May: '05', June: '06', July: '07', August: '08',
  September: '09', October: '10', November: '11', December: '12',
  Januari: '01', Februari: '02', Maret: '03', Mei: '05',
  Juni: '06', Juli: '07', Agustus: '08', Oktober: '10', Desember: '12',
};

export async function syncAttendanceSessions(sentinel, seasonId, isAdminUser, coachTeamKey) {
  const allowedTeams = splitScopeList(coachTeamKey);
  const allowedLower = new Set();
  allowedTeams.forEach((t) => {
    const k = t.toLowerCase();
    allowedLower.add(k);
    if (k === 'smp-putra') allowedLower.add('smp');
    if (k === 'smp') allowedLower.add('smp-putra');
  });

  const canWriteSessionTeam = (teamValue) => {
    if (isAdminUser) return true;
    const value = String(teamValue || '').trim().toLowerCase();
    return !value || allowedLower.has(value);
  };

  if (!sentinel || !sentinel.__absSessions) {
    return { writableSessionIds: null, error: null };
  }

  const incomingIds = new Set(sentinel.__absSessions.map((s) => s.id).filter(Boolean));
  const { data: existingSessions } = await supabaseAdmin
    .from('attendance_sessions')
    .select('id, team')
    .eq('season_id', seasonId);

  const existingById = new Map((existingSessions || []).map((s) => [s.id, s]));
  const existingIds = new Set(existingById.keys());
  const writableSessionIds = new Set([...existingIds].filter((id) => canWriteSessionTeam(existingById.get(id)?.team)));

  const toDeleteIds = [...writableSessionIds].filter((id) => !incomingIds.has(id));
  if (toDeleteIds.length > 0) {
    await supabaseAdmin.from('attendance_sessions').delete().in('id', toDeleteIds);
  }

  const toInsertSessions = [];
  for (const s of sentinel.__absSessions) {
    if (existingIds.has(s.id)) continue;
    if (!canWriteSessionTeam(s.team)) {
      return {
        writableSessionIds: null,
        error: `Anda tidak berhak menambah sesi untuk tim ${s.team}.`,
      };
    }
    const yr = s.year || new Date().getFullYear();
    const mo = MONTH_NUM[s.month] || '07';
    const day = String(s.date || 1).padStart(2, '0');
    toInsertSessions.push({
      id: UUID_RE.test(s.id) ? s.id : undefined,
      season_id: seasonId,
      date: `${yr}-${mo}-${day}`,
      day_name: s.day || '',
      month: s.month || 'July',
      year: yr,
      team: s.team || allowedTeams[0] || coachTeamKey,
    });
  }
  if (toInsertSessions.length > 0) {
    await supabaseAdmin.from('attendance_sessions').insert(toInsertSessions);
  }

  return { writableSessionIds, error: null };
}

export async function collectPlayerWrites(cleanPlayers, {
  seasonId,
  seasonStatus,
  isAdminUser,
  writableSessionIds,
  hasGradeCol,
  hasCustomTestsCol,
  hasAcademyCols,
}) {
  const playerUpdates = [];
  const monthRowsMap = new Map();
  const attRows = [];
  const attDeletes = [];

  for (const p of cleanPlayers) {
    let playerId = p.id;
    if (!UUID_RE.test(playerId)) {
      const insertPayload = {
        name: p.nama,
        gender: p.gender || 'Putra',
        team: p.team || 'SMA',
        grade: p.kelas || '',
        school_name: p.school_name || '',
        birth_date: p.birth_date || '',
        height_cm: Number(p.height_cm) || 0,
        weight_kg: Number(p.weight_kg) || 0,
        coach_note: p.coach_note || '',
        status: 'active',
      };
      if (hasAcademyCols) {
        insertPayload.group_label = p.group_label || null;
        insertPayload.ltad_stage = p.ltad_stage || null;
      }
      const { data: newP } = await supabaseAdmin
        .from('players')
        .insert(insertPayload)
        .select('id')
        .single();
      if (newP) playerId = newP.id;
    } else {
      const upd = {
        id: playerId,
        name: p.nama,
        gender: p.gender || 'Putra',
        team: p.team || 'SMA',
      };
      if (seasonStatus === 'active') upd.grade = p.kelas || '';
      if (hasAcademyCols) {
        if (p.group_label !== undefined) upd.group_label = p.group_label || null;
        if (p.ltad_stage !== undefined) upd.ltad_stage = p.ltad_stage || null;
      }
      if (p.school_name !== undefined) upd.school_name = p.school_name || '';
      if (p.birth_date !== undefined) upd.birth_date = p.birth_date || '';
      if (p.height_cm !== undefined) upd.height_cm = Number(p.height_cm) || 0;
      if (p.weight_kg !== undefined) upd.weight_kg = Number(p.weight_kg) || 0;
      if (p.coach_note !== undefined) upd.coach_note = p.coach_note || '';
      playerUpdates.push(upd);
    }

    if (p.months && p.months.length > 0) {
      for (const m of p.months) {
        const monthLabel = m.label || 'July';
        const key = `${playerId}|${monthLabel}`;
        const monthRow = {
          player_id: playerId,
          season_id: seasonId,
          month: monthLabel,
          in_roster: !!p.inRoster,
          att: String(m.att || ''),
          shoot2_made: Number(m.shoot2Made) || 0,
          shoot2_att: Number(m.shoot2Att) || 0,
          shoot3_made: Number(m.shoot3Made) || 0,
          shoot3_att: Number(m.shoot3Att) || 0,
          shoot_ft_made: Number(m.ftMade) || 0,
          shoot_ft_att: Number(m.ftAtt) || 0,
          beep: Number(m.beep) || 0,
          illinois: Number(m.illinois) || 0,
          vo2: Number(m.vo2) || 0,
          t_test: Number(m.tTest) || 0,
          shuttle: Number(m.shuttle) || 0,
          coach: Number(m.coach) || 0,
          hustle: Number(m.hustle) || 0,
          iq: Number(m.iq) || 0,
          leadership: Number(m.leadership) || 0,
        };
        if (hasGradeCol) monthRow.grade = m.grade || p.kelas || '';
        if (hasCustomTestsCol) {
          monthRow.custom_tests = (m.customTests && typeof m.customTests === 'object' && !Array.isArray(m.customTests))
            ? m.customTests
            : {};
        }
        monthRowsMap.set(key, monthRow);
      }
    }

    if (p.attendance) {
      for (const [sessId, status] of Object.entries(p.attendance)) {
        if (!UUID_RE.test(sessId)) continue;
        if (!isAdminUser && !(writableSessionIds && writableSessionIds.has(sessId))) continue;
        if (['H', 'S', 'I', 'A'].includes(status)) {
          attRows.push({ session_id: sessId, player_id: playerId, status });
        } else if (status === '') {
          attDeletes.push({ session_id: sessId, player_id: playerId });
        }
      }
    }
  }

  return { playerUpdates, monthRowsMap, attRows, attDeletes };
}
