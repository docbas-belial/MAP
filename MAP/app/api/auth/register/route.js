import { NextResponse } from 'next/server';
import { supabaseAdmin, hashPassword } from '@/lib/supabase';

export async function POST(request) {
  try {
    const data = await request.json();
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
      return NextResponse.json({ success: false, message: 'Username, Nama, dan Password wajib diisi.' }, { status: 400 });
    }

    const validRoles = ['admin', 'pelatih', 'guru', 'pemain'];
    if (!validRoles.includes(role)) {
      return NextResponse.json({ success: false, message: 'Role tidak valid.' }, { status: 400 });
    }

    if (role === 'pelatih' && !tim) {
      return NextResponse.json({ success: false, message: 'Pelatih wajib memilih Tim yang dilatih.' }, { status: 400 });
    }
    if (role === 'pelatih' && !asalClub && !asalSekolah) {
      return NextResponse.json({ success: false, message: 'Coach wajib mengisi Asal Club atau Asal Sekolah.' }, { status: 400 });
    }
    if (role === 'guru' && !asalSekolah) {
      return NextResponse.json({ success: false, message: 'Teacher wajib mengisi Asal Sekolah.' }, { status: 400 });
    }

    if (role === 'pemain' && !pemain) {
      return NextResponse.json({ success: false, message: 'Pemain wajib mengisi Nama Pemain.' }, { status: 400 });
    }

    if (role === 'admin') {
      const { data: existingAdmin } = await supabaseAdmin.from('users').select('id').eq('role', 'admin');
      if (existingAdmin && existingAdmin.length > 0) {
        return NextResponse.json({ success: false, message: 'Sudah ada akun Admin. Pilih Role lain.' });
      }
    }

    const { data: existingUser } = await supabaseAdmin.from('users').select('id').eq('username', username);
    if (existingUser && existingUser.length > 0) {
      return NextResponse.json({ success: false, message: 'Username sudah dipakai, coba username lain.' });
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
        // Update profile fields on matched player if provided
        const patch = {};
        if (nama) patch.full_name = nama;
        if (data.asalSekolah) patch.school_name = String(data.asalSekolah).trim();
        if (data.tanggalLahir) patch.birth_date = String(data.tanggalLahir).trim();
        if (data.tinggiBadan) patch.height_cm = Number(data.tinggiBadan) || 0;
        if (data.beratBadan) patch.weight_kg = Number(data.beratBadan) || 0;
        if (Object.keys(patch).length > 0) {
          await supabaseAdmin.from('players').update(patch).eq('id', playerId);
        }
      } else {
        // Auto-create new player in players table
        const TEAM_MAP = {
          'SMA-Putra':  { team: 'SMA',  gender: 'Putra' },
          'SMA-Putri':  { team: 'SMA',  gender: 'Putri' },
          'SMP':        { team: 'SMP',  gender: 'Putra' },
          'SMP-Putra':  { team: 'SMP',  gender: 'Putra' },
          'SMP-Putri':  { team: 'SMP',  gender: 'Putri' },
          'UNIV-Putra': { team: 'UNIV', gender: 'Putra' },
          'UNIV-Putri': { team: 'UNIV', gender: 'Putri' },
          'KU-Putra':   { team: 'KU',   gender: 'Putra' },
          'KU-Putri':   { team: 'KU',   gender: 'Putri' },
        };
        const pTim = (data.pemainTim || 'SMA-Putra').trim();
        const mapped = TEAM_MAP[pTim] || { team: 'SMA', gender: 'Putra' };
        const team = mapped.team;
        const gender = mapped.gender;
        const grade = (data.pemainKelas || 'X').trim();

        const { data: createdPlayer, error: cpErr } = await supabaseAdmin
          .from('players')
          .insert({
            name: pemain,
            full_name: nama || pemain,
            team,
            gender,
            grade,
            school_name: String(data.asalSekolah || '').trim(),
            birth_date: String(data.tanggalLahir || '').trim(),
            height_cm: Number(data.tinggiBadan) || 0,
            weight_kg: Number(data.beratBadan) || 0,
            status: 'active'
          })
          .select('id')
          .single();

        if (cpErr) {
          return NextResponse.json({ success: false, message: 'Gagal membuat data pemain: ' + cpErr.message });
        }
        playerId = createdPlayer.id;
      }
    }

    const { error: insertErr } = await supabaseAdmin.from('users').insert({
      username,
      password: hashPassword(password),
      name: nama,
      role,
      team: tim,
      player_id: playerId,
      school_name: asalSekolah || null,
      club_name: asalClub || null,
      ku_age: kuAge || null
    });

    if (insertErr) {
      return NextResponse.json({ success: false, message: insertErr.message });
    }

    return NextResponse.json({ success: true, message: 'Akun berhasil dibuat! Silakan login.' });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ success: false, message: 'Gagal membuat akun.' }, { status: 500 });
  }
}
