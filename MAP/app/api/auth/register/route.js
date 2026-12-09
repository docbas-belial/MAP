import { NextResponse } from 'next/server';
import { supabaseAdmin, hashPassword } from '@/lib/supabase';
import { staffRegistrationMode, staffRegistrationCodeConfigured } from '@/lib/registration';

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

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function cleanOrNull(value) {
  const v = clean(value);
  return v || null;
}

export async function POST(request) {
  try {
    const data = await request.json();
    const username = clean(data.username);
    const password = String(data.password || '');
    const nama = clean(data.nama);
    const role = clean(data.role).toLowerCase();

    if (!username || !password || !nama) {
      return NextResponse.json({ success: false, message: 'Username, Nama, dan Password wajib diisi.' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ success: false, message: 'Password minimal 6 karakter.' }, { status: 400 });
    }
    if (role === 'admin') {
      return NextResponse.json({ success: false, message: 'Akun admin tidak bisa didaftarkan dari sini.' }, { status: 403 });
    }

    const validRoles = ['pelatih', 'guru', 'pemain'];
    if (!validRoles.includes(role)) {
      return NextResponse.json({ success: false, message: 'Role tidak valid.' }, { status: 400 });
    }

    if (role === 'pelatih' || role === 'guru') {
      const mode = staffRegistrationMode();
      if (mode === 'closed') {
        return NextResponse.json(
          { success: false, message: 'Akun Coach/Teacher dibuat oleh admin. Hubungi admin MAP.' },
          { status: 403 }
        );
      }
      if (mode === 'code') {
        if (!staffRegistrationCodeConfigured()) {
          return NextResponse.json(
            { success: false, message: 'Pendaftaran staff sedang ditutup.' },
            { status: 403 }
          );
        }
        const expected = String(process.env.STAFF_REGISTER_CODE || '').trim();
        if (clean(data.staffCode) !== expected) {
          return NextResponse.json({ success: false, message: 'Kode staff tidak valid.' }, { status: 403 });
        }
      }
    }

    const tim = clean(data.tim);
    const pemain = clean(data.pemain);
    const asalClub = clean(data.asalClub);
    const asalSekolah = clean(data.asalSekolah);
    const kuAge = clean(data.kuAge);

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
    if (role === 'pemain' && /[_%\\]/.test(pemain)) {
      return NextResponse.json({ success: false, message: 'Nama pemain tidak boleh mengandung karakter _, % atau \\.' }, { status: 400 });
    }

    const { data: existingUser } = await supabaseAdmin.from('users').select('id').eq('username', username);
    if (existingUser && existingUser.length > 0) {
      return NextResponse.json({ success: false, message: 'Username sudah dipakai, coba username lain.' });
    }

    let playerId = null;
    if (role === 'pemain') {
      // Link to an existing record by exact nickname, but never overwrite its
      // profile fields. A record can only be claimed once.
      const { data: matchedPlayer } = await supabaseAdmin
        .from('players')
        .select('id')
        .ilike('name', pemain)
        .limit(1)
        .maybeSingle();

      if (matchedPlayer) {
        const { data: linkedUser } = await supabaseAdmin
          .from('users')
          .select('id')
          .eq('player_id', matchedPlayer.id)
          .limit(1);

        if (linkedUser && linkedUser.length > 0) {
          return NextResponse.json(
            { success: false, message: 'Nama pemain ini sudah terhubung ke akun lain. Hubungi admin untuk menautkan akun.' },
            { status: 409 }
          );
        }
        playerId = matchedPlayer.id;
      } else {
        // No record yet: create one from the registration data.
        const pTim = clean(data.pemainTim) || 'SMA-Putra';
        const mapped = TEAM_MAP[pTim] || { team: 'SMA', gender: 'Putra' };
        const grade = clean(data.pemainKelas) || 'X';

        const { data: createdPlayer, error: cpErr } = await supabaseAdmin
          .from('players')
          .insert({
            name: pemain,
            full_name: nama || pemain,
            team: mapped.team,
            gender: mapped.gender,
            grade,
            school_name: clean(data.asalSekolah),
            birth_date: clean(data.tanggalLahir),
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
      school_name: cleanOrNull(asalSekolah),
      club_name: cleanOrNull(asalClub),
      ku_age: role === 'pelatih' ? cleanOrNull(kuAge) : null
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
