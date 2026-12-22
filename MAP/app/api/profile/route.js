import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken, hashPassword } from '@/lib/supabase';
import { isPreviewSession, PREVIEW_WRITE_MESSAGE } from '@/lib/preview';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '') || searchParams.get('token');
    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, username, name, role, team, player_id, email, jobdesk, photo_url')
      .eq('id', session.userId)
      .single();

    if (error || !user) {
      return NextResponse.json({ success: false, message: 'User tidak ditemukan.' }, { status: 404 });
    }

    let player = null;
    if (user.role === 'pemain' && user.player_id) {
      const { data: pData } = await supabaseAdmin
        .from('players')
        .select('id, name, full_name, grade, team, gender, school_name, birth_date, height_cm, weight_kg, photo_url')
        .eq('id', user.player_id)
        .single();
      if (pData) player = pData;
    }

    return NextResponse.json({
      success: true,
      profile: {
        id: user.id,
        username: user.username,
        name: user.name || '',
        role: user.role,
        team: user.team || '',
        email: user.email || '',
        jobdesk: user.jobdesk || '',
        photo_url: user.photo_url || (player?.photo_url || ''),
        player: player ? {
          id: player.id,
          name: player.name || '',
          full_name: player.full_name || player.name || '',
          grade: player.grade || '',
          team: player.team || '',
          gender: player.gender || '',
          school_name: player.school_name || '',
          birth_date: player.birth_date || '',
          height_cm: player.height_cm || '',
          weight_kg: player.weight_kg || ''
        } : null
      }
    });
  } catch (err) {
    console.error('Get profile error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const session = verifyToken(body.token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    if (isPreviewSession(session)) {
      return NextResponse.json({ success: false, message: PREVIEW_WRITE_MESSAGE }, { status: 403 });
    }

    const { data: user } = await supabaseAdmin
      .from('users')
      .select('id, role, player_id, password')
      .eq('id', session.userId)
      .single();

    if (!user) {
      return NextResponse.json({ success: false, message: 'User tidak ditemukan.' }, { status: 404 });
    }

    const userUpdate = {};
    if (body.name !== undefined) userUpdate.name = String(body.name).trim();
    if (body.email !== undefined) userUpdate.email = String(body.email).trim();
    if (body.jobdesk !== undefined) userUpdate.jobdesk = String(body.jobdesk).trim();
    if (body.photo_url !== undefined) userUpdate.photo_url = String(body.photo_url);

    if (body.new_password !== undefined && String(body.new_password) !== '') {
      if (user.role !== 'admin') {
        return NextResponse.json({ success: false, message: 'Hanya Admin yang dapat mengganti password dari sini.' }, { status: 403 });
      }
      const currentPassword = String(body.current_password || '');
      const newPassword = String(body.new_password);
      if (!currentPassword || hashPassword(currentPassword) !== user.password) {
        return NextResponse.json({ success: false, message: 'Password lama tidak sesuai.' }, { status: 400 });
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ success: false, message: 'Password baru minimal 6 karakter.' }, { status: 400 });
      }
      userUpdate.password = hashPassword(newPassword);
    }

    if (Object.keys(userUpdate).length > 0) {
      const { error: uErr } = await supabaseAdmin.from('users').update(userUpdate).eq('id', user.id);
      if (uErr) throw uErr;
    }

    if (user.role === 'pemain' && user.player_id) {
      const playerUpdate = {};
      if (body.full_name !== undefined) {
        playerUpdate.full_name = String(body.full_name).trim();
        userUpdate.name = playerUpdate.full_name;
        await supabaseAdmin.from('users').update({ name: playerUpdate.full_name }).eq('id', user.id);
      }
      if (body.grade !== undefined) playerUpdate.grade = String(body.grade).trim();
      if (body.school_name !== undefined) playerUpdate.school_name = String(body.school_name).trim();
      if (body.birth_date !== undefined) playerUpdate.birth_date = String(body.birth_date).trim();
      if (body.height_cm !== undefined) playerUpdate.height_cm = Number(body.height_cm) || 0;
      if (body.weight_kg !== undefined) playerUpdate.weight_kg = Number(body.weight_kg) || 0;
      if (body.photo_url !== undefined) playerUpdate.photo_url = String(body.photo_url);

      if (Object.keys(playerUpdate).length > 0) {
        const { error: pErr } = await supabaseAdmin.from('players').update(playerUpdate).eq('id', user.player_id);
        if (pErr) throw pErr;
      }
    }

    return NextResponse.json({ success: true, message: 'Profile berhasil disimpan!' });
  } catch (err) {
    console.error('Update profile error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
