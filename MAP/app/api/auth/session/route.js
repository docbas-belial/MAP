import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/supabase';

export async function POST(request) {
  try {
    const { token } = await request.json();
    const session = verifyToken(token);

    if (!session) {
      return NextResponse.json({ valid: false, message: 'Sesi habis atau tidak valid.' });
    }

    return NextResponse.json({
      valid: true,
      username: session.username,
      name: session.name,
      role: session.role,
      tim: session.team,
      pemain: session.playerName,
      schoolName: session.schoolName || '',
      clubName: session.clubName || '',
      kuAge: session.kuAge || ''
    });
  } catch (err) {
    return NextResponse.json({ valid: false }, { status: 400 });
  }
}
