import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  try {
    const { data } = await supabaseAdmin.from('users').select('id').eq('role', 'admin').limit(1);
    return NextResponse.json({ exists: data && data.length > 0 });
  } catch {
    return NextResponse.json({ exists: false });
  }
}
