import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { pelatihCanAccess, orgsMatch, splitScopeList } from '@/lib/scoping';
import { isPreviewSession, PREVIEW_WRITE_MESSAGE } from '@/lib/preview';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getPemainPlayerIds(session) {
  if (!session || session.role !== 'pemain') return [];
  return [...new Set([session.playerId, ...splitScopeList(session.linkedPlayerIds)].filter(Boolean))];
}

// Coaches may only write players that match the team/KU/school scope on their
// account. Existing records are checked against the database, not the payload,
// so a request cannot move another team's player into its own scope.
async function deniedCoachPlayers(cleanPlayers, session) {
  if (session.role !== 'pelatih') return [];

  const ids = [...new Set(cleanPlayers.map(p => p.id).filter(id => UUID_RE.test(id)))];
  const existingById = new Map();
  if (ids.length > 0) {
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('id, team, gender, grade, school_name')
      .in('id', ids);
    if (error) throw error;
    (data || []).forEach(row => existingById.set(row.id, row));
  }

  const denied = [];
  for (const p of cleanPlayers) {
    const isExisting = UUID_RE.test(p.id);
    if (isExisting) {
      const row = existingById.get(p.id);
      if (!row) {
        denied.push(p.nama || p.id);
        continue;
      }
      if (!pelatihCanAccess(row, session)) denied.push(p.nama || p.id);
    } else if (!pelatihCanAccess({ team: p.team, gender: p.gender, kelas: p.kelas, school_name: p.school_name }, session)) {
      denied.push(p.nama || '(tanpa nama)');
    }
  }
  return denied;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const seasonParam = searchParams.get('season_id');
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace('Bearer ', '') || searchParams.get('token');

    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    const includeGraduated = searchParams.get('include_graduated') === '1' && session.role === 'admin';

    // 1. Determine target season and its status
    let seasonId = seasonParam;
    let seasonStatus = 'active';
    if (!seasonId) {
      const { data: activeSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('status', 'active')
        .single();
      seasonId = activeSeason?.id;
      seasonStatus = activeSeason?.status || 'active';

      // For pemain with no data in the active season (e.g. graduated/alumni),
      // fall back to the latest season where they actually have records.
      const pemainIds = getPemainPlayerIds(session);
      if (session.role === 'pemain' && pemainIds.length > 0 && seasonId) {
        const [{ count: pmCount }, { count: attCount }] = await Promise.all([
          supabaseAdmin.from('player_months').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId),
          supabaseAdmin.from('attendance').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId)
        ]);
        if ((pmCount || 0) === 0 && (attCount || 0) === 0) {
          const [{ data: pmSeasons }, { data: attSeasons }] = await Promise.all([
            supabaseAdmin.from('player_months').select('season_id').in('player_id', pemainIds),
            supabaseAdmin.from('attendance').select('season_id').in('player_id', pemainIds)
          ]);
          const dataSeasonIds = new Set([
            ...(pmSeasons || []).map(r => r.season_id),
            ...(attSeasons || []).map(r => r.season_id)
          ].filter(Boolean));
          if (dataSeasonIds.size > 0) {
            const { data: latestMatch } = await supabaseAdmin
              .from('seasons')
              .select('id, status')
              .in('id', [...dataSeasonIds])
              .order('year', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (latestMatch) {
              seasonId = latestMatch.id;
              seasonStatus = latestMatch.status || 'archived';
            }
          }
        }
      }
    } else {
      const { data: targetSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('id', seasonId)
        .single();
      if (targetSeason) seasonStatus = targetSeason.status;
    }

    if (!seasonId) {
      return NextResponse.json({ success: false, message: 'Season tidak ditemukan.' }, { status: 404 });
    }

    // Helper to fetch all rows beyond Supabase PostgREST 1,000-row cap
    async function fetchAll(buildQuery) {
      let all = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await buildQuery().range(from, from + 999);
        if (error) throw error;
        if (data && data.length) all = all.concat(data);
        if (!data || data.length < 1000) break;
      }
      return all;
    }

    // 2. Fetch players, months for this season, sessions, and ALL attendance (paginated with deterministic order)
    const pemainIds = getPemainPlayerIds(session);
    const isPemainScoped = session.role === 'pemain' && pemainIds.length > 0;
    const [playersData, monthsData, sessionsData, attendanceData] = await Promise.all([
      isPemainScoped
        ? fetchAll(() => supabaseAdmin.from('players').select('*').in('id', pemainIds).order('id'))
        : fetchAll(() => supabaseAdmin.from('players').select('*').order('name').order('id')),
      isPemainScoped
        ? fetchAll(() => supabaseAdmin.from('player_months').select('*').eq('season_id', seasonId).in('player_id', pemainIds).order('id'))
        : fetchAll(() => supabaseAdmin.from('player_months').select('*').eq('season_id', seasonId).order('id')),
      fetchAll(() => supabaseAdmin.from('attendance_sessions').select('*').eq('season_id', seasonId).order('date').order('id')),
      isPemainScoped
        ? fetchAll(() => supabaseAdmin.from('attendance').select('*, attendance_sessions!inner(season_id)').eq('attendance_sessions.season_id', seasonId).in('player_id', pemainIds).order('id'))
        : fetchAll(() => supabaseAdmin.from('attendance').select('*, attendance_sessions!inner(season_id)').eq('attendance_sessions.season_id', seasonId).order('id'))
    ]);

    const playersRes = { data: playersData };
    const monthsRes = { data: monthsData };
    const sessionsRes = { data: sessionsData };
    const attendanceRes = { data: attendanceData };

    // Group months by player_id
    const monthsByPlayer = new Map();
    (monthsRes.data || []).forEach(m => {
      if (!monthsByPlayer.has(m.player_id)) monthsByPlayer.set(m.player_id, []);
      monthsByPlayer.get(m.player_id).push({
        id: m.id,
        label: m.month,
        grade: m.grade || '',
        in_roster: !!m.in_roster,
        att: m.att || '',
        shoot2Made: m.shoot2_made ? String(m.shoot2_made) : '',
        shoot2Att: m.shoot2_att ? String(m.shoot2_att) : '',
        shoot3Made: m.shoot3_made ? String(m.shoot3_made) : '',
        shoot3Att: m.shoot3_att ? String(m.shoot3_att) : '',
        ftMade: m.shoot_ft_made ? String(m.shoot_ft_made) : '',
        ftAtt: m.shoot_ft_att ? String(m.shoot_ft_att) : '',
        shoot2: m.shoot2_att > 0 ? String(Math.round((m.shoot2_made / m.shoot2_att) * 100)) : '',
        shoot3: m.shoot3_att > 0 ? String(Math.round((m.shoot3_made / m.shoot3_att) * 100)) : '',
        shootFT: m.shoot_ft_att > 0 ? String(Math.round((m.shoot_ft_made / m.shoot_ft_att) * 100)) : '',
        beep: m.beep ? String(m.beep) : '',
        illinois: m.illinois ? String(m.illinois) : '',
        vo2: m.vo2 ? String(m.vo2) : '',
        tTest: m.t_test ? String(m.t_test) : '',
        shuttle: m.shuttle ? String(m.shuttle) : '',
        coach: m.coach || 0,
        hustle: m.hustle || 0,
        iq: m.iq || 0,
        leadership: m.leadership || 0,
        customTests: (m.custom_tests && typeof m.custom_tests === 'object' && !Array.isArray(m.custom_tests)) ? m.custom_tests : {}
      });
    });

    // Group attendance by player_id
    const attendanceByPlayer = new Map();
    (attendanceRes.data || []).forEach(a => {
      if (!attendanceByPlayer.has(a.player_id)) attendanceByPlayer.set(a.player_id, {});
      attendanceByPlayer.get(a.player_id)[a.session_id] = a.status;
    });

    // Reconstruct player objects
    // In active season: hide graduated players (alumni) unless viewing as that player. In archived season: keep players who have records in that season.
    const filteredRawPlayers = (playersRes.data || []).filter(p => {
      if (session.role === 'pemain') return true;
      const hasSeasonData = monthsByPlayer.has(p.id) || Object.keys(attendanceByPlayer.get(p.id) || {}).length > 0;
      if (seasonStatus === 'active') {
        if (includeGraduated) return true;
        return p.status !== 'graduated' || hasSeasonData;
      }
      return hasSeasonData;
    });

    let playerList = filteredRawPlayers.map(p => {
      const pMonths = monthsByPlayer.get(p.id) || [];
      const pAtt = attendanceByPlayer.get(p.id) || {};
      const inRoster = pMonths.some(m => m.in_roster);
      const historicGrade = [...pMonths].reverse().find(m => m.grade)?.grade || '';
      const resolvedGrade = (seasonStatus === 'archived' && historicGrade) ? historicGrade : (p.grade || historicGrade);

      return {
        id: p.id,
        nama: p.name,
        gender: p.gender,
        team: p.team,
        kelas: resolvedGrade,
        group_label: p.group_label || '',
        ltad_stage: p.ltad_stage || '',
        school_name: p.school_name || '',
        birth_date: p.birth_date || '',
        height_cm: p.height_cm || 0,
        weight_kg: p.weight_kg || 0,
        coach_note: p.coach_note || '',
        status: p.status,
        inRoster: inRoster,
        months: pMonths.length > 0 ? pMonths : [{
          id: 'm_' + Math.random().toString(36).slice(2, 7),
          label: 'July', att: '', shoot2: '', shoot3: '', shootFT: '', beep: '', illinois: '', vo2: '', tTest: '', eff: '', coach: 0, hustle: 0, iq: 0, leadership: 0
        }],
        attendance: pAtt
      };
    });

    // Filter by role. Scoping lives in lib/scoping.js so reads and writes agree.
    if (session.role === 'pelatih') {
      playerList = playerList.filter(p => pelatihCanAccess(p, session));
    } else if (session.role === 'guru') {
      playerList = session.schoolName
        ? playerList.filter(p => orgsMatch(p.school_name, session.schoolName))
        : [];
    } else if (session.role === 'pemain') {
      const pemainIds = getPemainPlayerIds(session);
      playerList = pemainIds.length > 0 ? playerList.filter(p => pemainIds.includes(p.id)) : [];
    }

    // Attendance sessions array for sentinel
    const sessionList = (sessionsRes.data || []).map(s => {
      const parts = String(s.date || '').split('-');
      const dayNum = parts.length === 3 ? parseInt(parts[2], 10) : new Date(s.date).getDate();
      return {
        id: s.id,
        date: dayNum,
        month: s.month,
        year: s.year,
        day: s.day_name,
        team: s.team || ''
      };
    });

    // Add attendance sessions sentinel at the end
    playerList.push({ __absSessions: sessionList });

    return NextResponse.json({ success: true, season_id: seasonId, players: playerList });
  } catch (err) {
    console.error('Fetch players error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { players: rawPlayers, season_id: paramSeason, token } = await request.json();
    const session = verifyToken(token);

    if (!session || (session.role !== 'admin' && session.role !== 'pelatih')) {
      return NextResponse.json({ success: false, message: 'Hanya Admin atau Pelatih yang diizinkan menyimpan data.' }, { status: 403 });
    }
    if (isPreviewSession(session)) {
      return NextResponse.json({ success: false, message: PREVIEW_WRITE_MESSAGE }, { status: 403 });
    }

    // Determine target season
    let seasonId = paramSeason;
    let seasonStatus = 'active';
    if (!seasonId) {
      const { data: activeSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('status', 'active')
        .single();
      seasonId = activeSeason?.id;
      seasonStatus = activeSeason?.status || 'active';

      // For pemain with no data in the active season (e.g. graduated/alumni),
      // fall back to the latest season where they actually have records.
      const pemainIds = getPemainPlayerIds(session);
      if (session.role === 'pemain' && pemainIds.length > 0 && seasonId) {
        const [{ count: pmCount }, { count: attCount }] = await Promise.all([
          supabaseAdmin.from('player_months').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId),
          supabaseAdmin.from('attendance').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId)
        ]);
        if ((pmCount || 0) === 0 && (attCount || 0) === 0) {
          const [{ data: pmSeasons }, { data: attSeasons }] = await Promise.all([
            supabaseAdmin.from('player_months').select('season_id').in('player_id', pemainIds),
            supabaseAdmin.from('attendance').select('season_id').in('player_id', pemainIds)
          ]);
          const dataSeasonIds = new Set([
            ...(pmSeasons || []).map(r => r.season_id),
            ...(attSeasons || []).map(r => r.season_id)
          ].filter(Boolean));
          if (dataSeasonIds.size > 0) {
            const { data: latestMatch } = await supabaseAdmin
              .from('seasons')
              .select('id, status')
              .in('id', [...dataSeasonIds])
              .order('year', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (latestMatch) {
              seasonId = latestMatch.id;
              seasonStatus = latestMatch.status || 'archived';
            }
          }
        }
      }
    } else {
      const { data: targetSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('id', seasonId)
        .single();
      if (targetSeason) seasonStatus = targetSeason.status;
    }

    if (!seasonId || !rawPlayers) {
      return NextResponse.json({ success: false, message: 'Data atau Season ID tidak valid.' }, { status: 400 });
    }

    const { error: gradeColErr } = await supabaseAdmin.from('player_months').select('grade').limit(1);
    const hasGradeCol = !gradeColErr;
    const { error: customTestsColErr } = await supabaseAdmin.from('player_months').select('custom_tests').limit(1);
    const hasCustomTestsCol = !customTestsColErr;
    const { error: academyColsErr } = await supabaseAdmin.from('players').select('group_label, ltad_stage').limit(1);
    const hasAcademyCols = !academyColsErr;

    // Extract sessions sentinel
    const sentinel = rawPlayers.find(x => x.__absSessions);
    const cleanPlayers = rawPlayers.filter(x => !x.__absSessions && x.nama);

    // Attach the coach's org to new players so the record stays in scope on
    // later saves.
    if (session.role === 'pelatih') {
      cleanPlayers.forEach(p => {
        if (!p.school_name) p.school_name = session.schoolName || session.clubName || '';
      });
    }

    const deniedPlayers = await deniedCoachPlayers(cleanPlayers, session);
    if (deniedPlayers.length > 0) {
      const preview = deniedPlayers.slice(0, 3).join(', ');
      return NextResponse.json(
        { success: false, message: `Anda tidak berhak menyimpan data di luar tim/sekolah Anda: ${preview}` },
        { status: 403 }
      );
    }

    const isAdminUser = session.role === 'admin';
    const coachTeamKey = String(session.team || '').trim();
    // Legacy sessions without a team stay writable; everything else must match
    // the coach's own team.
    const canWriteSessionTeam = (teamValue) => {
      if (isAdminUser) return true;
      const value = String(teamValue || '').trim().toLowerCase();
      return !value || value === coachTeamKey.toLowerCase();
    };
    let writableSessionIds = null;

    // Save attendance sessions if provided
    if (sentinel && sentinel.__absSessions) {
      const MONTH_NUM = {
        'January': '01', 'February': '02', 'March': '03', 'April': '04',
        'May': '05', 'June': '06', 'July': '07', 'August': '08',
        'September': '09', 'October': '10', 'November': '11', 'December': '12',
        'Januari': '01', 'Februari': '02', 'Maret': '03', 'Mei': '05',
        'Juni': '06', 'Juli': '07', 'Agustus': '08', 'Oktober': '10', 'Desember': '12'
      };

      const incomingIds = new Set(sentinel.__absSessions.map(s => s.id).filter(Boolean));
      const { data: existingSessions } = await supabaseAdmin
        .from('attendance_sessions')
        .select('id, team')
        .eq('season_id', seasonId);

      const existingById = new Map((existingSessions || []).map(s => [s.id, s]));
      const existingIds = new Set(existingById.keys());
      writableSessionIds = new Set([...existingIds].filter(id => canWriteSessionTeam(existingById.get(id)?.team)));

      // Batch delete sessions that were removed on the client
      const toDeleteIds = [...writableSessionIds].filter(id => !incomingIds.has(id));
      if (toDeleteIds.length > 0) {
        await supabaseAdmin.from('attendance_sessions').delete().in('id', toDeleteIds);
      }

      // Batch insert new sessions (coaches cannot add sessions for other teams)
      const toInsertSessions = [];
      for (const s of sentinel.__absSessions) {
        if (existingIds.has(s.id)) continue;
        if (!canWriteSessionTeam(s.team)) {
          return NextResponse.json(
            { success: false, message: `Anda tidak berhak menambah sesi untuk tim ${s.team}.` },
            { status: 403 }
          );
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
          team: s.team || coachTeamKey
        });
      }
      if (toInsertSessions.length > 0) {
        await supabaseAdmin.from('attendance_sessions').insert(toInsertSessions);
      }
    }

    const playerUpdates = [];
    const monthRowsMap = new Map();
    const attRows = [];
    const attDeletes = [];

    // 1. Insert any brand-new (non-UUID) players first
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
          status: 'active'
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

      // Collect player_months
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
            leadership: Number(m.leadership) || 0
          };
          if (hasGradeCol) monthRow.grade = m.grade || p.kelas || '';
          if (hasCustomTestsCol) {
            const ct = (m.customTests && typeof m.customTests === 'object' && !Array.isArray(m.customTests)) ? m.customTests : {};
            monthRow.custom_tests = ct;
          }
          monthRowsMap.set(key, monthRow);
        }
      }

      // Collect attendance
      if (p.attendance) {
        for (const [sessId, status] of Object.entries(p.attendance)) {
          if (!UUID_RE.test(sessId)) continue;
          if (!isAdminUser && !(writableSessionIds && writableSessionIds.has(sessId))) continue;
          if (['H', 'S', 'I', 'A'].includes(status)) {
            attRows.push({
              session_id: sessId,
              player_id: playerId,
              status: status
            });
          } else if (status === '') {
            attDeletes.push({ session_id: sessId, player_id: playerId });
          }
        }
      }
    }

    // 2. Execute batch upserts in parallel (< 0.5s total!)
    const batchOps = [];
    if (playerUpdates.length > 0) {
      batchOps.push(
        supabaseAdmin.from('players').upsert(playerUpdates, { onConflict: 'id' })
      );
    }

    const allMonthRows = Array.from(monthRowsMap.values());
    if (allMonthRows.length > 0) {
      batchOps.push(
        supabaseAdmin.from('player_months').upsert(allMonthRows, { onConflict: 'player_id,season_id,month' })
      );
    }

    for (let i = 0; i < attRows.length; i += 1000) {
      batchOps.push(
        supabaseAdmin.from('attendance').upsert(attRows.slice(i, i + 1000), { onConflict: 'session_id,player_id' })
      );
    }

    for (const del of attDeletes) {
      batchOps.push(
        supabaseAdmin.from('attendance').delete().eq('session_id', del.session_id).eq('player_id', del.player_id)
      );
    }

    const results = await Promise.all(batchOps);
    for (const r of results) {
      if (r.error) throw r.error;
    }

    return NextResponse.json({ success: true, message: 'Data berhasil disimpan ke Supabase!' });
  } catch (err) {
    console.error('Save players error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
