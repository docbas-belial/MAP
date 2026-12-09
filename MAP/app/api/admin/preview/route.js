import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken, createToken } from '@/lib/supabase';
import { PREVIEW_TTL_MS } from '@/lib/preview';

// Admin-only endpoint: mint a short read-only token that renders the app with
// another account's role and scope. The admin token is never replaced on the
// server; the client keeps it while the preview token is active.
export async function POST(request) {
  try {
    const data = await request.json();
    const admin = verifyToken(data.token);

    if (!admin || admin.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin.' }, { status: 403 });
    }

    const accountId = String(data.accountId || '').trim();
    if (!accountId) {
      return NextResponse.json({ success: false, message: 'Akun target wajib dipilih.' }, { status: 400 });
    }

    const { data: target, error } = await supabaseAdmin
      .from('users')
      .select('id, username, name, role, team, player_id, school_name, club_name, ku_age, players(name)')
      .eq('id', accountId)
      .single();

    if (error || !target) {
      return NextResponse.json({ success: false, message: 'Akun tidak ditemukan.' }, { status: 404 });
    }
    if (target.role === 'admin') {
      return NextResponse.json({ success: false, message: 'Akun Admin tidak bisa dipreview.' }, { status: 400 });
    }
    if (target.role !== 'pelatih' && target.role !== 'guru' && target.role !== 'pemain') {
      return NextResponse.json(
        { success: false, message: 'Preview hanya tersedia untuk akun Player, Coach, dan Teacher.' },
        { status: 400 }
      );
    }
    if (target.role === 'pemain' && !target.player_id) {
      return NextResponse.json(
        { success: false, message: 'Akun player ini belum terhubung ke Player Card. Hubungkan dulu lewat Edit akun.' },
        { status: 400 }
      );
    }

    const playerName = target.players?.name || '';

    const token = createToken(
      {
        userId: target.id,
        username: target.username,
        name: target.name,
        role: target.role,
        team: target.team || '',
        playerId: target.player_id || null,
        playerName,
        schoolName: target.school_name || '',
        clubName: target.club_name || '',
        kuAge: target.ku_age || '',
        preview: true,
        previewAdminId: admin.userId,
        previewAccountId: target.id,
        previewAccountName: target.name
      },
      PREVIEW_TTL_MS
    );

    return NextResponse.json({
      success: true,
      token,
      role: target.role,
      name: target.name,
      tim: target.team || '',
      pemain: playerName,
      schoolName: target.school_name || '',
      clubName: target.club_name || '',
      kuAge: target.ku_age || '',
      expiresInMs: PREVIEW_TTL_MS
    });
  } catch (err) {
    console.error('POST /api/admin/preview error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
