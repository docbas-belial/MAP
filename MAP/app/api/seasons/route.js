import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';

export async function GET(request) {
  try {
    const token = request.nextUrl?.searchParams?.get('token') || '';
    const session = token ? verifyToken(token) : null;

    const { data: seasons, error } = await supabaseAdmin
      .from('seasons')
      .select('*')
      .order('year', { ascending: false });

    if (error) throw error;

    let visibleSeasons = seasons || [];
    if (session && session.role === 'pemain') {
      const [{ data: userRow }, { data: playerRow }] = await Promise.all([
        supabaseAdmin.from('users').select('created_at, player_id').eq('id', session.userId).single(),
        session.playerId
          ? supabaseAdmin.from('players').select('created_at, status').eq('id', session.playerId).single()
          : Promise.resolve({ data: null })
      ]);

      const pid = session.playerId || userRow?.player_id;
      const regRaw = playerRow?.created_at || userRow?.created_at || '';
      const regDate = regRaw ? String(regRaw).slice(0, 10) : '';
      const isGraduated = playerRow?.status === 'graduated';

      const seasonsWithData = new Set();
      if (pid) {
        const [{ data: pm }, { data: att }] = await Promise.all([
          supabaseAdmin.from('player_months').select('season_id').eq('player_id', pid),
          supabaseAdmin.from('attendance').select('season_id').eq('player_id', pid)
        ]);
        (pm || []).forEach(r => { if (r.season_id) seasonsWithData.add(r.season_id); });
        (att || []).forEach(r => { if (r.season_id) seasonsWithData.add(r.season_id); });
      }

      const filtered = visibleSeasons.filter(s => {
        if (seasonsWithData.has(s.id)) return true;
        if (!isGraduated && s.status === 'active') return true;
        if (regDate) {
          const endDate = s.end_date ? String(s.end_date).slice(0, 10) : '';
          const startDate = s.start_date ? String(s.start_date).slice(0, 10) : '';
          if (endDate && endDate >= regDate) return true;
          if (!endDate && startDate && startDate >= regDate && !isGraduated) return true;
        }
        return false;
      });

      if (filtered.length > 0) {
        visibleSeasons = filtered;
      } else {
        const activeFallback = visibleSeasons.find(s => s.status === 'active');
        visibleSeasons = activeFallback ? [activeFallback] : visibleSeasons.slice(0, 1);
      }
    }

    return NextResponse.json({ success: true, seasons: visibleSeasons });
  } catch (err) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

const NEXT_GRADE_MAP = {
  'VII': 'VIII', 'VIII': 'IX', 'IX': 'X',
  'X': 'XI', 'XI': 'XII', 'XII': 'graduated',
  'SEM 1': 'Sem 2', 'SEM 2': 'Sem 3', 'SEM 3': 'Sem 4', 'SEM 4': 'Sem 5',
  'SEM 5': 'Sem 6', 'SEM 6': 'Sem 7', 'SEM 7': 'Sem 8', 'SEM 8': 'graduated',
  'U8': 'U9', 'U9': 'U10', 'U10': 'U11', 'U11': 'U12',
  'U12': 'U13', 'U13': 'U14', 'U14': 'U15', 'U15': 'U16',
  'U16': 'U17', 'U17': 'U18', 'U18': 'graduated'
};

function computeNextGrade(p, targetYear) {
  const curRaw = String(p.grade || '').trim();
  const curUp = curRaw.toUpperCase().replace(/^KU-?/, 'U');
  if (p.team === 'KU' && p.birth_date && targetYear) {
    const by = parseInt(String(p.birth_date).slice(0, 4), 10);
    const ty = parseInt(String(targetYear), 10);
    if (!Number.isNaN(by) && !Number.isNaN(ty) && by > 1990 && ty >= by) {
      const age = ty - by;
      if (age > 18) return 'graduated';
      if (age >= 8) return 'U' + age;
      return 'U8';
    }
  }
  return NEXT_GRADE_MAP[curUp] || curRaw;
}

export async function POST(request) {
  try {
    const { name, year, startDate, endDate, carryOverPlayers, playerTransitions, token } = await request.json();
    const session = verifyToken(token);

    if (!session || session.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Hanya Admin yang dapat menambah Tahun baru.' }, { status: 403 });
    }

    if (!year) {
      return NextResponse.json({ success: false, message: 'Tahun wajib diisi.' }, { status: 400 });
    }

    const seasonName = (name && String(name).trim()) || `Tahun ${year}`;

    // 0. Snapshot current players.grade into player_months.grade for active season(s) before archiving
    const { error: gradeColErr } = await supabaseAdmin.from('player_months').select('grade').limit(1);
    if (!gradeColErr) {
      const { data: activeSeasons } = await supabaseAdmin
        .from('seasons')
        .select('id')
        .eq('status', 'active');
      const activeIds = (activeSeasons || []).map(s => s.id);
      if (activeIds.length > 0) {
        const { data: allPlayers } = await supabaseAdmin.from('players').select('id, grade');
        const byGrade = new Map();
        (allPlayers || []).forEach(p => {
          const g = String(p.grade || '').trim();
          if (!g) return;
          if (!byGrade.has(g)) byGrade.set(g, []);
          byGrade.get(g).push(p.id);
        });
        for (const [g, pids] of byGrade.entries()) {
          for (let i = 0; i < pids.length; i += 200) {
            await supabaseAdmin
              .from('player_months')
              .update({ grade: g })
              .in('season_id', activeIds)
              .in('player_id', pids.slice(i, i + 200))
              .is('grade', null);
          }
        }
      }
    }

    // 1. Archive current active season(s)
    await supabaseAdmin
      .from('seasons')
      .update({ status: 'archived', end_date: new Date().toISOString().split('T')[0] })
      .eq('status', 'active');

    // 2. Insert new year/season (no old attendance or assessment data carried over)
    const { data: newSeason, error: seasonErr } = await supabaseAdmin
      .from('seasons')
      .insert({
        name: seasonName,
        year: Number(year),
        status: 'active',
        start_date: startDate || new Date().toISOString().split('T')[0],
        end_date: endDate || null
      })
      .select()
      .single();

    if (seasonErr) throw seasonErr;

    // 3. Apply grade/KU/semester promotions for active players
    if (carryOverPlayers) {
      if (Array.isArray(playerTransitions) && playerTransitions.length > 0) {
        for (const t of playerTransitions) {
          if (t.action === 'graduated') {
            await supabaseAdmin.from('players').update({ status: 'graduated' }).eq('id', t.id);
          } else if (t.action === 'promote' && t.newGrade) {
            const upd = { grade: t.newGrade };
            if (t.newTeam) upd.team = t.newTeam;
            await supabaseAdmin.from('players').update(upd).eq('id', t.id);
          }
        }
      } else {
        const { data: activePlayers } = await supabaseAdmin
          .from('players')
          .select('id, team, grade, birth_date')
          .eq('status', 'active');

        if (activePlayers && activePlayers.length > 0) {
          for (const p of activePlayers) {
            if (p.team !== 'KU') continue;
            const newG = computeNextGrade(p, year);
            if (newG === 'graduated') {
              await supabaseAdmin.from('players').update({ status: 'graduated' }).eq('id', p.id);
            } else if (newG && newG !== p.grade) {
              await supabaseAdmin.from('players').update({ grade: newG }).eq('id', p.id);
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, season: newSeason });
  } catch (err) {
    console.error('Create season error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { season_id: seasonId, token } = await request.json();
    const session = verifyToken(token);

    if (!session || session.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Hanya Admin yang dapat menghapus Season.' }, { status: 403 });
    }

    if (!seasonId) {
      return NextResponse.json({ success: false, message: 'Season ID wajib diisi.' }, { status: 400 });
    }

    const { data: allSeasons, error: listErr } = await supabaseAdmin
      .from('seasons')
      .select('id, status, year')
      .order('year', { ascending: false });

    if (listErr) throw listErr;
    if (!allSeasons || allSeasons.length <= 1) {
      return NextResponse.json({ success: false, message: 'Minimal harus ada 1 season yang tersisa.' }, { status: 400 });
    }

    const target = allSeasons.find(s => s.id === seasonId);
    if (!target) {
      return NextResponse.json({ success: false, message: 'Season tidak ditemukan.' }, { status: 404 });
    }

    const { error: delErr } = await supabaseAdmin
      .from('seasons')
      .delete()
      .eq('id', seasonId);

    if (delErr) throw delErr;

    // If deleted season was active, activate the latest remaining season
    if (target.status === 'active') {
      const remaining = allSeasons.filter(s => s.id !== seasonId);
      if (remaining.length > 0) {
        await supabaseAdmin
          .from('seasons')
          .update({ status: 'active', end_date: null })
          .eq('id', remaining[0].id);
      }
    }

    return NextResponse.json({ success: true, message: 'Season berhasil dihapus!' });
  } catch (err) {
    console.error('Delete season error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
