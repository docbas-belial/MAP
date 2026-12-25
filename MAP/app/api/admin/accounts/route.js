import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken, hashPassword } from '@/lib/supabase';
import { extractStatsToken } from '@/lib/stats-token';

function requireAdmin(token) {
  const session = verifyToken(token);
  if (!session || session.role !== 'admin') return null;
  return session;
}

const TEAM_MAP = {
  'SMA-Putra':  { team: 'SMA',  gender: 'Putra' },
  'SMA-Putri':  { team: 'SMA',  gender: 'Putri' },
  'SMP':        { team: 'SMP',  gender: 'Putra' },
  'SMP-Putra':  { team: 'SMP',  gender: 'Putra' },
  'SMP-Putri':  { team: 'SMP',  gender: 'Putri' },
  'UNIV-Putra': { team: 'UNIV', gender: 'Putra' },
  'UNIV-Putri': { team: 'UNIV', gender: 'Putri' },
  'KU-Putra':      { team: 'KU',      gender: 'Putra' },
  'KU-Putri':      { team: 'KU',      gender: 'Putri' },
  'ACADEMY-Putra': { team: 'ACADEMY', gender: 'Putra' },
  'ACADEMY-Putri': { team: 'ACADEMY', gender: 'Putri' },
  'ACADEMY-Mix':   { team: 'ACADEMY', gender: 'Mix' },
};

export async function GET(request) {
  try {
    const token = request.nextUrl?.searchParams?.get('token') || '';
    if (!requireAdmin(token)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin.' }, { status: 403 });
    }

    let { data: users, error } = await supabaseAdmin
      .from('users')
      .select('id, username, name, role, team, player_id, linked_player_ids, school_name, club_name, ku_age, reset_requested, reset_note, reset_requested_at, created_at, players(id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_synced_at)')
      .order('created_at', { ascending: false });

    if (error && String(error.message || '').includes('linked_player_ids')) {
      const fallback = await supabaseAdmin
        .from('users')
        .select('id, username, name, role, team, player_id, school_name, club_name, ku_age, reset_requested, reset_note, reset_requested_at, created_at, players(id, name, full_name, team, gender, grade, school_name, status, stats_token, stats_synced_at)')
        .order('created_at', { ascending: false });
      users = fallback.data;
      error = fallback.error;
    }

    if (error) throw error;
    return NextResponse.json({ success: true, accounts: users || [] });
  } catch (err) {
    console.error('GET /api/admin/accounts error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const data = await request.json();
    if (!requireAdmin(data.token)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin.' }, { status: 403 });
    }

    const username = (data.username || '').trim();
    const password = String(data.password || '');
    const nama = (data.nama || '').trim();
    const role = (data.role || '').trim().toLowerCase();
    const tim = (data.tim || '').trim();
    const pemain = (data.pemain || '').trim();
    const asalClub = (data.asalClub || '').trim();
    const asalSekolah = (data.asalSekolah || '').trim();
    const kuAge = (data.kuAge || '').trim();

    if (!username || !password || !nama) {
      return NextResponse.json({ success: false, message: 'Nama, Username, dan Password wajib diisi.' }, { status: 400 });
    }
    if (!['pemain', 'pelatih', 'guru'].includes(role)) {
      return NextResponse.json({ success: false, message: 'Role harus Player, Coach, atau Teacher.' }, { status: 400 });
    }
    if (role === 'pelatih' && !tim) {
      return NextResponse.json({ success: false, message: 'Coach wajib memilih Tim.' }, { status: 400 });
    }
    if (role === 'pelatih' && !asalClub && !asalSekolah) {
      return NextResponse.json({ success: false, message: 'Coach wajib mengisi Asal Club atau Asal Sekolah.' }, { status: 400 });
    }
    if (role === 'guru' && !asalSekolah) {
      return NextResponse.json({ success: false, message: 'Teacher wajib mengisi Asal Sekolah.' }, { status: 400 });
    }
    if (role === 'pemain' && !pemain) {
      return NextResponse.json({ success: false, message: 'Player wajib mengisi Nama Pemain (Nickname/Card Name).' }, { status: 400 });
    }

    const { data: existingUser } = await supabaseAdmin.from('users').select('id').eq('username', username);
    if (existingUser && existingUser.length > 0) {
      return NextResponse.json({ success: false, message: 'Username sudah dipakai.' }, { status: 400 });
    }

    let playerId = null;
    if (role === 'pemain' && pemain) {
      const { data: matchedPlayer } = await supabaseAdmin
        .from('players')
        .select('id')
        .ilike('name', pemain)
        .limit(1)
        .single();

      if (matchedPlayer) {
        playerId = matchedPlayer.id;
        const patch = {};
        if (nama) patch.full_name = nama;
        if (asalSekolah) patch.school_name = asalSekolah;
        if (data.tanggalLahir) patch.birth_date = String(data.tanggalLahir).trim();
        if (data.tinggiBadan) patch.height_cm = Number(data.tinggiBadan) || 0;
        if (data.beratBadan) patch.weight_kg = Number(data.beratBadan) || 0;
        if (data.statsToken !== undefined) {
          const tok = extractStatsToken(data.statsToken);
          patch.stats_token = tok || null;
        }
        if (Object.keys(patch).length > 0) {
          await supabaseAdmin.from('players').update(patch).eq('id', playerId);
        }
      } else {
        const pTim = (data.pemainTim || 'SMA-Putra').trim();
        const mapped = TEAM_MAP[pTim] || { team: 'SMA', gender: 'Putra' };
        const grade = (data.pemainKelas || 'X').trim();
        const { data: createdPlayer, error: cpErr } = await supabaseAdmin
          .from('players')
          .insert({
            name: pemain,
            full_name: nama || pemain,
            team: mapped.team,
            gender: mapped.gender,
            grade,
            school_name: asalSekolah,
            birth_date: String(data.tanggalLahir || '').trim(),
            height_cm: Number(data.tinggiBadan) || 0,
            weight_kg: Number(data.beratBadan) || 0,
            stats_token: extractStatsToken(data.statsToken) || null,
            status: 'active'
          })
          .select('id')
          .single();

        if (cpErr) {
          return NextResponse.json({ success: false, message: 'Gagal membuat data pemain: ' + cpErr.message }, { status: 500 });
        }
        playerId = createdPlayer.id;
      }
    }

    let linkedPlayerIds = role === 'pemain' && data.linkedPlayerIds ? String(data.linkedPlayerIds).trim() : '';
    if (role === 'pemain' && playerId && data.createLinkedProfile && data.createLinkedProfile.org) {
      const lp = data.createLinkedProfile;
      const mappedLp = TEAM_MAP[(lp.tim || '').trim()] || { team: 'KU', gender: 'Putra' };
      const { data: baseP } = await supabaseAdmin
        .from('players')
        .select('name, full_name, birth_date, height_cm, weight_kg, stats_token')
        .eq('id', playerId)
        .single();
      const { data: createdLp, error: lpErr } = await supabaseAdmin
        .from('players')
        .insert({
          name: baseP?.name || pemain || nama,
          full_name: baseP?.full_name || nama || pemain,
          team: mappedLp.team,
          gender: mappedLp.gender,
          grade: String(lp.kelas || 'U16').trim(),
          school_name: String(lp.org || '').trim(),
          birth_date: baseP?.birth_date || '',
          height_cm: Number(baseP?.height_cm) || 0,
          weight_kg: Number(baseP?.weight_kg) || 0,
          stats_token: baseP?.stats_token || null,
          status: 'active'
        })
        .select('id')
        .single();
      if (lpErr) {
        return NextResponse.json({ success: false, message: 'Gagal membuat profil ke-2: ' + lpErr.message }, { status: 500 });
      }
      if (createdLp?.id) linkedPlayerIds = createdLp.id;
    }

    const insertPayload = {
      username,
      password: hashPassword(password),
      name: nama,
      role,
      team: tim,
      player_id: playerId,
      school_name: asalSekolah || null,
      club_name: asalClub || null,
      ku_age: kuAge || null
    };
    if (role === 'pemain' && linkedPlayerIds) {
      insertPayload.linked_player_ids = linkedPlayerIds;
    }

    const { error: insertErr } = await supabaseAdmin.from('users').insert(insertPayload);

    if (insertErr) throw insertErr;
    return NextResponse.json({ success: true, message: 'Akun berhasil ditambahkan.' });
  } catch (err) {
    console.error('POST /api/admin/accounts error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const data = await request.json();
    if (!requireAdmin(data.token)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin.' }, { status: 403 });
    }

    const id = data.id;
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID akun wajib diisi.' }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from('users')
      .select('id, username, role, player_id')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ success: false, message: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    const newUsername = (data.username || '').trim();
    if (newUsername && newUsername !== existing.username) {
      const { data: dup } = await supabaseAdmin.from('users').select('id').eq('username', newUsername).neq('id', id);
      if (dup && dup.length > 0) {
        return NextResponse.json({ success: false, message: 'Username sudah dipakai akun lain.' }, { status: 400 });
      }
    }

    const patch = {};
    if (data.nama !== undefined && String(data.nama).trim()) patch.name = String(data.nama).trim();
    if (newUsername) patch.username = newUsername;
    if (data.password && String(data.password).trim()) {
      patch.password = hashPassword(String(data.password));
      patch.reset_requested = false;
      patch.reset_note = null;
      patch.reset_requested_at = null;
    }
    if (data.tim !== undefined) patch.team = String(data.tim).trim();
    if (data.asalSekolah !== undefined) patch.school_name = String(data.asalSekolah).trim() || null;
    if (data.asalClub !== undefined) patch.club_name = String(data.asalClub).trim() || null;
    if (data.kuAge !== undefined) patch.ku_age = String(data.kuAge).trim() || null;
    if (data.linkedPlayerIds !== undefined && existing.role === 'pemain') {
      patch.linked_player_ids = String(data.linkedPlayerIds).trim() || null;
    }
    if (existing.role === 'pemain' && data.createLinkedProfile) {
      const lp = data.createLinkedProfile;
      const lpOrg = String(lp.org || '').trim();
      if (!lpOrg) {
        return NextResponse.json({ success: false, message: 'Nama Sekolah/Club untuk profil ke-2 wajib diisi.' }, { status: 400 });
      }
      const mappedLp = TEAM_MAP[(lp.tim || '').trim()] || { team: 'KU', gender: 'Putra' };
      const baseP = existing.player_id
        ? (await supabaseAdmin
            .from('players')
            .select('name, full_name, birth_date, height_cm, weight_kg, stats_token')
            .eq('id', existing.player_id)
            .single()).data
        : null;
      const { data: createdLp, error: lpErr } = await supabaseAdmin
        .from('players')
        .insert({
          name: baseP?.name || String(data.pemain || data.nama || existing.username).trim(),
          full_name: baseP?.full_name || String(data.nama || baseP?.name || existing.username).trim(),
          team: mappedLp.team,
          gender: mappedLp.gender,
          grade: String(lp.kelas || 'U16').trim(),
          school_name: lpOrg,
          birth_date: baseP?.birth_date || '',
          height_cm: Number(baseP?.height_cm) || 0,
          weight_kg: Number(baseP?.weight_kg) || 0,
          stats_token: baseP?.stats_token || null,
          status: 'active'
        })
        .select('id')
        .single();
      if (lpErr) {
        return NextResponse.json({ success: false, message: 'Gagal membuat profil ke-2: ' + lpErr.message }, { status: 500 });
      }
      if (createdLp?.id) {
        patch.linked_player_ids = createdLp.id;
      }
    }

    if (Object.keys(patch).length > 0) {
      const { error: updErr } = await supabaseAdmin.from('users').update(patch).eq('id', id);
      if (updErr) throw updErr;
    }

    // Sync player name / full_name / school_name if player_id exists
    if (existing.player_id) {
      const pPatch = {};
      if (data.nama !== undefined && String(data.nama).trim()) pPatch.full_name = String(data.nama).trim();
      if (data.pemain !== undefined && String(data.pemain).trim()) pPatch.name = String(data.pemain).trim();
      if (data.asalSekolah !== undefined) pPatch.school_name = String(data.asalSekolah).trim();
      if (data.statsToken !== undefined) {
        const tok = extractStatsToken(data.statsToken);
        pPatch.stats_token = tok || null;
        if (!tok) {
          pPatch.stats_cache = null;
          pPatch.stats_synced_at = null;
        }
      }
      if (Object.keys(pPatch).length > 0) {
        await supabaseAdmin.from('players').update(pPatch).eq('id', existing.player_id);
      }
    }

    return NextResponse.json({ success: true, message: 'Akun berhasil diperbarui.' });
  } catch (err) {
    console.error('PATCH /api/admin/accounts error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const data = await request.json();
    const session = requireAdmin(data.token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin.' }, { status: 403 });
    }

    const id = data.id;
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID akun wajib diisi.' }, { status: 400 });
    }

    const { data: target } = await supabaseAdmin
      .from('users')
      .select('id, role, player_id')
      .eq('id', id)
      .single();

    if (!target) {
      return NextResponse.json({ success: false, message: 'Akun tidak ditemukan.' }, { status: 404 });
    }
    if (target.role === 'admin' || target.id === session.userId) {
      return NextResponse.json({ success: false, message: 'Akun Admin tidak bisa dihapus dari sini.' }, { status: 400 });
    }

    const { error: delErr } = await supabaseAdmin.from('users').delete().eq('id', id);
    if (delErr) throw delErr;

    if (data.deletePlayerRecord && target.player_id) {
      await supabaseAdmin.from('player_months').delete().eq('player_id', target.player_id);
      await supabaseAdmin.from('attendance').delete().eq('player_id', target.player_id);
      await supabaseAdmin.from('players').delete().eq('id', target.player_id);
    }

    return NextResponse.json({ success: true, message: 'Akun berhasil dihapus.' });
  } catch (err) {
    console.error('DELETE /api/admin/accounts error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
