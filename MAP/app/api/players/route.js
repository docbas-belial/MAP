import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { pelatihCanAccess, orgsMatch } from '@/lib/scoping';
import { isPreviewSession, PREVIEW_WRITE_MESSAGE } from '@/lib/preview';
import {
  deniedCoachPlayers,
  fetchAll,
  getPemainPlayerIds,
  mapPlayerMonthRow,
  mapSessionRow,
  resolveTargetSeason,
} from './playersHelpers';
import { collectPlayerWrites, syncAttendanceSessions } from './playersSaveHelpers';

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

    const { seasonId, seasonStatus } = await resolveTargetSeason(seasonParam, session);
    if (!seasonId) {
      return NextResponse.json({ success: false, message: 'Season tidak ditemukan.' }, { status: 404 });
    }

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
        : fetchAll(() => supabaseAdmin.from('attendance').select('*, attendance_sessions!inner(season_id)').eq('attendance_sessions.season_id', seasonId).order('id')),
    ]);

    const monthsByPlayer = new Map();
    monthsData.forEach((m) => {
      if (!monthsByPlayer.has(m.player_id)) monthsByPlayer.set(m.player_id, []);
      monthsByPlayer.get(m.player_id).push(mapPlayerMonthRow(m));
    });

    const attendanceByPlayer = new Map();
    attendanceData.forEach((a) => {
      if (!attendanceByPlayer.has(a.player_id)) attendanceByPlayer.set(a.player_id, {});
      attendanceByPlayer.get(a.player_id)[a.session_id] = a.status;
    });

    const filteredRawPlayers = playersData.filter((p) => {
      if (session.role === 'pemain') return true;
      const hasSeasonData = monthsByPlayer.has(p.id) || Object.keys(attendanceByPlayer.get(p.id) || {}).length > 0;
      if (seasonStatus === 'active') {
        if (includeGraduated) return true;
        return p.status !== 'graduated' || hasSeasonData;
      }
      return hasSeasonData;
    });

    let playerList = filteredRawPlayers.map((p) => {
      const pMonths = monthsByPlayer.get(p.id) || [];
      const pAtt = attendanceByPlayer.get(p.id) || {};
      const inRoster = pMonths.some((m) => m.in_roster);
      const historicGrade = [...pMonths].reverse().find((m) => m.grade)?.grade || '';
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
        inRoster,
        months: pMonths.length > 0 ? pMonths : [{
          id: 'm_' + Math.random().toString(36).slice(2, 7),
          label: 'July', att: '', shoot2: '', shoot3: '', shootFT: '', beep: '', illinois: '', vo2: '', tTest: '', eff: '', coach: 0, hustle: 0, iq: 0, leadership: 0,
        }],
        attendance: pAtt,
      };
    });

    if (session.role === 'pelatih') {
      playerList = playerList.filter((p) => pelatihCanAccess(p, session));
    } else if (session.role === 'guru') {
      playerList = session.schoolName
        ? playerList.filter((p) => orgsMatch(p.school_name, session.schoolName))
        : [];
    } else if (session.role === 'pemain') {
      playerList = pemainIds.length > 0 ? playerList.filter((p) => pemainIds.includes(p.id)) : [];
    }

    playerList.push({ __absSessions: sessionsData.map(mapSessionRow) });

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

    const { seasonId, seasonStatus } = await resolveTargetSeason(paramSeason, session);
    if (!seasonId || !rawPlayers) {
      return NextResponse.json({ success: false, message: 'Data atau Season ID tidak valid.' }, { status: 400 });
    }

    const [{ error: gradeColErr }, { error: customTestsColErr }, { error: academyColsErr }] = await Promise.all([
      supabaseAdmin.from('player_months').select('grade').limit(1),
      supabaseAdmin.from('player_months').select('custom_tests').limit(1),
      supabaseAdmin.from('players').select('group_label, ltad_stage').limit(1),
    ]);

    const sentinel = rawPlayers.find((x) => x.__absSessions);
    const cleanPlayers = rawPlayers.filter((x) => !x.__absSessions && x.nama);

    if (session.role === 'pelatih') {
      cleanPlayers.forEach((p) => {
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
    const { writableSessionIds, error: sessionErr } = await syncAttendanceSessions(sentinel, seasonId, isAdminUser, coachTeamKey);
    if (sessionErr) {
      return NextResponse.json({ success: false, message: sessionErr }, { status: 403 });
    }

    const { playerUpdates, monthRowsMap, attRows, attDeletes } = await collectPlayerWrites(cleanPlayers, {
      seasonId,
      seasonStatus,
      isAdminUser,
      writableSessionIds,
      hasGradeCol: !gradeColErr,
      hasCustomTestsCol: !customTestsColErr,
      hasAcademyCols: !academyColsErr,
    });

    const batchOps = [];
    if (playerUpdates.length > 0) {
      batchOps.push(supabaseAdmin.from('players').upsert(playerUpdates, { onConflict: 'id' }));
    }
    const allMonthRows = Array.from(monthRowsMap.values());
    if (allMonthRows.length > 0) {
      batchOps.push(supabaseAdmin.from('player_months').upsert(allMonthRows, { onConflict: 'player_id,season_id,month' }));
    }
    for (let i = 0; i < attRows.length; i += 1000) {
      batchOps.push(supabaseAdmin.from('attendance').upsert(attRows.slice(i, i + 1000), { onConflict: 'session_id,player_id' }));
    }
    for (const del of attDeletes) {
      batchOps.push(supabaseAdmin.from('attendance').delete().eq('session_id', del.session_id).eq('player_id', del.player_id));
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
