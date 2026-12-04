import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(request) {
  try {
    const { username, note } = await request.json();
    const cleanUser = (username || '').trim();
    if (!cleanUser) {
      return NextResponse.json({ success: false, message: 'Username is required.' }, { status: 400 });
    }

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, role')
      .eq('username', cleanUser)
      .single();

    if (error || !user) {
      return NextResponse.json({ success: false, message: 'Username not found.' }, { status: 404 });
    }
    if (user.role === 'admin') {
      return NextResponse.json({ success: false, message: 'Admin accounts cannot use this form.' }, { status: 400 });
    }

    const { error: updErr } = await supabaseAdmin
      .from('users')
      .update({
        reset_requested: true,
        reset_note: String(note || '').trim() || 'Requested password reset',
        reset_requested_at: new Date().toISOString()
      })
      .eq('id', user.id);

    if (updErr) throw updErr;

    return NextResponse.json({ success: true, message: 'Password reset request sent! Please wait for Admin to update your password.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    return NextResponse.json({ success: false, message: 'Failed to submit request.' }, { status: 500 });
  }
}
