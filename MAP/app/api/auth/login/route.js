import { NextResponse } from 'next/server';
import { supabaseAdmin, hashPassword, createToken } from '@/lib/supabase';

export async function POST(request) {
  try {
    const { username, password } = await request.json();
    const cleanUser = (username || '').trim();
    const cleanPass = String(password || '');

    if (!cleanUser || !cleanPass) {
      return NextResponse.json({ success: false, message: 'Username dan password wajib diisi.' }, { status: 400 });
    }

    const { data: users, error } = await supabaseAdmin
      .from('users')
      .select('*, players(name)')
      .eq('username', cleanUser);

    if (error || !users || users.length === 0) {
      return NextResponse.json({ success: false, message: 'Username atau password salah.' });
    }

    const user = users[0];
    const hashed = hashPassword(cleanPass);

    if (user.password !== hashed && user.password !== cleanPass) {
      return NextResponse.json({ success: false, message: 'Username atau password salah.' });
    }

    // Auto upgrade plaintext password to hash if needed
    if (user.password === cleanPass && user.password !== hashed) {
      await supabaseAdmin.from('users').update({ password: hashed }).eq('id', user.id);
    }

    const token = createToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      team: user.team,
      playerId: user.player_id,
      linkedPlayerIds: user.linked_player_ids || '',
      playerName: user.players?.name || '',
      schoolName: user.school_name || '',
      clubName: user.club_name || '',
      kuAge: user.ku_age || ''
    });

    return NextResponse.json({
      success: true,
      token,
      name: user.name,
      role: user.role,
      tim: user.team,
      pemain: user.players?.name || '',
      linkedPlayerIds: user.linked_player_ids || '',
      schoolName: user.school_name || '',
      clubName: user.club_name || '',
      kuAge: user.ku_age || ''
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ success: false, message: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}
