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

export async function POST(request) {
  try {
    const { name, year, startDate, endDate, carryOverPlayers, playerTransitions, token } = await request.json();
    const session = verifyToken(token);

    if (!session || session.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Hanya Admin yang dapat membuat Season baru.' }, { status: 403 });
    }

    if (!name || !year) {
      return NextResponse.json({ success: false, message: 'Nama Season dan Tahun wajib diisi.' }, { status: 400 });
    }

    // 1. Archive current active season(s)
    await supabaseAdmin
      .from('seasons')
      .update({ status: 'archived', end_date: new Date().toISOString().split('T')[0] })
      .eq('status', 'active');

    // 2. Insert new season
    const { data: newSeason, error: seasonErr } = await supabaseAdmin
      .from('seasons')
      .insert({
        name,
        year: Number(year),
        status: 'active',
        start_date: startDate || new Date().toISOString().split('T')[0],
        end_date: endDate || null
      })
      .select()
      .single();

    if (seasonErr) throw seasonErr;

    // 3. Carry over active players if selected
    if (carryOverPlayers) {
      if (Array.isArray(playerTransitions) && playerTransitions.length > 0) {
        for (const t of playerTransitions) {
          if (t.action === 'graduated') {
            await supabaseAdmin.from('players').update({ status: 'graduated' }).eq('id', t.id);
          } else if (t.action === 'promote' && t.newGrade) {
            await supabaseAdmin.from('players').update({ grade: t.newGrade }).eq('id', t.id);
          }
        }
      } else {
        const { data: activePlayers } = await supabaseAdmin
          .from('players')
          .select('*')
          .eq('status', 'active');

        if (activePlayers && activePlayers.length > 0) {
          // Grade progression map
          const nextGrade = {
            'VII': 'VIII', 'VIII': 'IX', 'IX': 'X',
            'X': 'XI', 'XI': 'XII', 'XII': 'graduated'
          };

          for (const p of activePlayers) {
            const newG = nextGrade[p.grade] || p.grade;
            if (newG === 'graduated') {
              await supabaseAdmin.from('players').update({ status: 'graduated' }).eq('id', p.id);
            } else if (newG !== p.grade) {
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
