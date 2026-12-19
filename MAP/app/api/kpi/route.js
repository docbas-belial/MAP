import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('kpi_profiles');
}

function extractToken(request) {
  const qToken = request.nextUrl?.searchParams?.get('token') || '';
  if (qToken) return qToken;
  const auth = request.headers?.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return '';
}

export async function GET(request) {
  try {
    const token = extractToken(request);
    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
      .from('kpi_profiles')
      .select('id, level, age_group, gender, organization, config, updated_at')
      .order('level', { ascending: true })
      .order('age_group', { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ success: true, profiles: [], tableMissing: true });
      }
      throw error;
    }

    return NextResponse.json({ success: true, profiles: data || [], tableMissing: false });
  } catch (err) {
    console.error('GET /api/kpi error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
