import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { extractStatsToken, fetchStatsYourReport } from '@/lib/stats-token';

export const maxDuration = 60;

function timCocok(player, timKode) {
  const kode = (timKode || '').trim().toLowerCase();
  if (kode === 'smp' || kode === 'smp-putra') return player.team === 'SMP' && player.gender === 'Putra';
  if (kode === 'smp-putri') return player.team === 'SMP' && player.gender === 'Putri';
  if (kode === 'sma-putra') return player.team === 'SMA' && player.gender === 'Putra';
  if (kode === 'sma-putri') return player.team === 'SMA' && player.gender === 'Putri';
  if (kode === 'univ-putra') return player.team === 'UNIV' && player.gender === 'Putra';
  if (kode === 'univ-putri') return player.team === 'UNIV' && player.gender === 'Putri';
  if (kode === 'ku-putra') return player.team === 'KU' && player.gender === 'Putra';
  if (kode === 'ku-putri') return player.team === 'KU' && player.gender === 'Putri';
  return false;
}

function matchOrg(playerSchool, targetOrg) {
  const ps = (playerSchool || '').toLowerCase().trim();
  const tg = (targetOrg || '').toLowerCase().trim();
  if (!ps || !tg) return false;
  return ps === tg || ps.includes(tg) || tg.includes(ps);
}

function filterPlayersBySession(list, session) {
  if (session.role === 'admin') return list;

  if (session.role === 'pelatih') {
    let out = list;
    if (session.team) {
      out = out.filter(p => timCocok(p, session.team));
    }
    if (session.kuAge && session.kuAge !== 'all') {
      const targetKu = session.kuAge.toUpperCase().replace(/^KU-?/, 'U');
      out = out.filter(p => {
        const pk = String(p.grade || '').toUpperCase().trim().replace(/^KU-?/, 'U');
        return pk === targetKu || pk === targetKu.replace(/^U/, '');
      });
    }
    if (session.schoolName || session.clubName) {
      out = out.filter(p =>
        (session.schoolName && matchOrg(p.school_name, session.schoolName)) ||
        (session.clubName && matchOrg(p.school_name, session.clubName))
      );
    }
    return out;
  }

  if (session.role === 'pemain') {
    if (session.playerId) {
      return list.filter(p => p.id === session.playerId);
    }
    if (session.playerName) {
      const target = session.playerName.toLowerCase().trim();
      return list.filter(p => (p.name || '').toLowerCase().trim() === target);
    }
    return [];
  }

  return [];
}

function serializePlayer(p, isAdmin) {
  const base = {
    id: p.id,
    name: p.name,
    full_name: p.full_name || '',
    team: p.team,
    gender: p.gender,
    grade: p.grade || '',
    school_name: p.school_name || '',
    status: p.status || 'active',
    has_stats_token: Boolean(p.stats_token),
    stats_cache: p.stats_cache || null,
    stats_synced_at: p.stats_synced_at || null,
  };
  if (isAdmin) {
    base.stats_token = p.stats_token || '';
  }
  return base;
}

async function fetchAllPlayersWithStats() {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_cache, stats_synced_at')
      .order('name')
      .range(from, from + 999);
    if (error) throw error;
    if (data && data.length) all.push(...data);
    if (!data || data.length < 1000) break;
  }
  return all;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace('Bearer ', '') || searchParams.get('token');
    const session = verifyToken(token);

    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    if (!['admin', 'pelatih', 'pemain'].includes(session.role)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    const allPlayers = await fetchAllPlayersWithStats();
    const scoped = filterPlayersBySession(allPlayers, session);
    const isAdmin = session.role === 'admin';

    return NextResponse.json({
      success: true,
      players: scoped.map(p => serializePlayer(p, isAdmin)),
    });
  } catch (err) {
    console.error('GET /api/competition-stats error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const authHeader = request.headers.get('authorization') || '';
    const authToken = authHeader.replace('Bearer ', '') || body.token;
    const session = verifyToken(authToken);

    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    if (!['admin', 'pelatih', 'pemain'].includes(session.role)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    const action = body.action || 'sync';
    const isAdmin = session.role === 'admin';

    if (action === 'save_token') {
      if (!isAdmin) {
        return NextResponse.json({ success: false, message: 'Khusus Admin untuk mengubah token.' }, { status: 403 });
      }
      const playerId = body.playerId;
      if (!playerId) {
        return NextResponse.json({ success: false, message: 'playerId wajib diisi.' }, { status: 400 });
      }

      const extracted = extractStatsToken(body.statsTokenInput);
      const syncNow = body.syncNow !== false;

      if (!extracted) {
        const { data: updated, error } = await supabaseAdmin
          .from('players')
          .update({ stats_token: null, stats_cache: null, stats_synced_at: null })
          .eq('id', playerId)
          .select('id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_cache, stats_synced_at')
          .single();
        if (error) throw error;
        return NextResponse.json({
          success: true,
          message: 'Token dihapus.',
          player: serializePlayer(updated, true),
        });
      }

      let cache = undefined;
      let syncedAt = undefined;
      let syncWarning = '';

      if (syncNow) {
        try {
          cache = await fetchStatsYourReport(extracted);
          syncedAt = new Date().toISOString();
        } catch (syncErr) {
          syncWarning = syncErr.message;
        }
      }

      const patch = { stats_token: extracted };
      if (cache !== undefined) {
        patch.stats_cache = cache;
        patch.stats_synced_at = syncedAt;
      }

      const { data: updated, error } = await supabaseAdmin
        .from('players')
        .update(patch)
        .eq('id', playerId)
        .select('id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_cache, stats_synced_at')
        .single();

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: syncWarning
          ? `Token disimpan, namun sync gagal: ${syncWarning}`
          : 'Token disimpan dan data berhasil disinkronkan.',
        player: serializePlayer(updated, true),
      });
    }

    if (action === 'sync') {
      const targetId = body.playerId;
      const allPlayers = await fetchAllPlayersWithStats();
      const scoped = filterPlayersBySession(allPlayers, session);

      if (targetId === 'all') {
        if (session.role === 'pemain') {
          return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
        }
        const toSync = scoped.filter(p => Boolean(p.stats_token));
        const results = [];
        const errors = [];

        // Batch 4 at a time
        for (let i = 0; i < toSync.length; i += 4) {
          const batch = toSync.slice(i, i + 4);
          const settled = await Promise.allSettled(
            batch.map(async p => {
              const report = await fetchStatsYourReport(p.stats_token);
              const syncedAt = new Date().toISOString();
              const { data: updated, error } = await supabaseAdmin
                .from('players')
                .update({ stats_cache: report, stats_synced_at: syncedAt })
                .eq('id', p.id)
                .select('id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_cache, stats_synced_at')
                .single();
              if (error) throw error;
              return serializePlayer(updated, isAdmin);
            })
          );
          settled.forEach((r, idx) => {
            if (r.status === 'fulfilled') results.push(r.value);
            else {
              const failedPlayer = batch[idx];
              errors.push(`${failedPlayer?.name || 'Player'}: ${r.reason?.message || 'Gagal sync'}`);
            }
          });
        }

        const errPreview = errors.length ? ` (${errors[0]})` : '';
        return NextResponse.json({
          success: results.length > 0 || errors.length === 0,
          synced: results.length,
          failed: errors.length,
          errors,
          players: results,
          message: `Sync selesai: ${results.length} berhasil, ${errors.length} gagal.${errPreview}`,
        });
      }

      const targetPlayer = scoped.find(p => p.id === targetId);
      if (!targetPlayer) {
        return NextResponse.json({ success: false, message: 'Pemain tidak ditemukan atau tidak memiliki akses.' }, { status: 404 });
      }
      if (!targetPlayer.stats_token) {
        return NextResponse.json({ success: false, message: 'Pemain belum memiliki token statsyour.' }, { status: 400 });
      }

      const report = await fetchStatsYourReport(targetPlayer.stats_token);
      const syncedAt = new Date().toISOString();
      const { data: updated, error } = await supabaseAdmin
        .from('players')
        .update({ stats_cache: report, stats_synced_at: syncedAt })
        .eq('id', targetPlayer.id)
        .select('id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_cache, stats_synced_at')
        .single();

      if (error) throw error;

      return NextResponse.json({
        success: true,
        message: 'Data statistik kompetisi berhasil diperbarui.',
        player: serializePlayer(updated, isAdmin),
      });
    }

    return NextResponse.json({ success: false, message: 'Action tidak dikenal.' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/competition-stats error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
