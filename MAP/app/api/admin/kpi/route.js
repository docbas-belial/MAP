import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { orgsMatch, splitScopeList } from '@/lib/scoping';

function parseCoachScope(session) {
  if (!session || session.role !== 'pelatih') return null;
  const organizations = [
    ...splitScopeList(session.schoolName),
    ...splitScopeList(session.clubName),
  ];
  const levels = [];
  const genders = [];
  splitScopeList(session.team).forEach((raw) => {
    const [rawLvl, rawGen] = raw.toUpperCase().split('-');
    const lv = rawLvl === 'KU' ? 'CLUB' : ['SMP', 'SMA', 'UNIV', 'CLUB'].includes(rawLvl) ? rawLvl : '';
    const gn = rawGen === 'PUTRI' ? 'Putri' : rawGen === 'PUTRA' ? 'Putra' : '';
    if (lv && !levels.includes(lv)) levels.push(lv);
    if (gn && !genders.includes(gn)) genders.push(gn);
  });
  return {
    organizations,
    levels,
    genders,
    level: levels.length === 1 ? levels[0] : '',
    gender: genders.length === 1 ? genders[0] : '',
  };
}

function requireKpiEditor(token) {
  const session = verifyToken(token);
  if (!session || (session.role !== 'admin' && session.role !== 'pelatih')) return null;
  return session;
}

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('kpi_profiles');
}

export async function GET(request) {
  try {
    const token = request.nextUrl?.searchParams?.get('token') || '';
    const session = requireKpiEditor(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin atau Coach.' }, { status: 403 });
    }

    const { data, error } = await supabaseAdmin
      .from('kpi_profiles')
      .select('id, level, age_group, gender, organization, config, updated_at, created_at')
      .order('level', { ascending: true })
      .order('age_group', { ascending: true });

    const coachScope = parseCoachScope(session);

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ success: true, profiles: [], tableMissing: true, coachScope });
      }
      throw error;
    }

    let profiles = data || [];
    if (coachScope) {
      profiles = profiles.filter((p) =>
        p.organization && coachScope.organizations.some((org) => orgsMatch(p.organization, org))
      );
    }

    return NextResponse.json({ success: true, profiles, tableMissing: false, coachScope });
  } catch (err) {
    console.error('GET /api/admin/kpi error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const token = body?.token || '';
    const session = requireKpiEditor(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin atau Coach.' }, { status: 403 });
    }

    const level = String(body?.level || '').trim().toUpperCase();
    const ageGroup = String(body?.ageGroup || 'ALL').trim();
    const gender = String(body?.gender || 'Putra').trim();
    let organization = String(body?.organization || '').trim();
    const tests = Array.isArray(body?.tests) ? body.tests : [];

    if (!['SMP', 'SMA', 'UNIV', 'CLUB'].includes(level)) {
      return NextResponse.json({ success: false, message: 'Level tidak valid.' }, { status: 400 });
    }
    if (!['Putra', 'Putri', 'Mix'].includes(gender)) {
      return NextResponse.json({ success: false, message: 'Gender tidak valid.' }, { status: 400 });
    }

    const coachScope = parseCoachScope(session);
    if (coachScope) {
      if (!coachScope.organizations.length) {
        return NextResponse.json({ success: false, message: 'Akun Coach belum memiliki Sekolah/Club/Univ terdaftar.' }, { status: 403 });
      }
      const matchedOrg = coachScope.organizations.find((org) => orgsMatch(org, organization));
      if (!organization || !matchedOrg) {
        return NextResponse.json({ success: false, message: 'Coach hanya dapat mengisi KPI untuk Sekolah/Club/Univ yang terdaftar.' }, { status: 403 });
      }
      organization = matchedOrg;
      if (coachScope.levels.length && !coachScope.levels.includes(level)) {
        return NextResponse.json({ success: false, message: `Level KPI harus sesuai tim Anda (${coachScope.levels.join(', ')}).` }, { status: 403 });
      }
      if (coachScope.genders.length && !coachScope.genders.includes(gender) && !((level === 'CLUB' || level === 'ACADEMY') && gender === 'Mix')) {
        return NextResponse.json({ success: false, message: `Gender KPI harus sesuai tim Anda (${coachScope.genders.join(', ')}).` }, { status: 403 });
      }
    }

    const payload = {
      level,
      age_group: level === 'CLUB' ? ageGroup : 'ALL',
      gender,
      organization,
      config: { tests },
      updated_at: new Date().toISOString(),
    };

    const { data: existing, error: findErr } = await supabaseAdmin
      .from('kpi_profiles')
      .select('id')
      .eq('level', payload.level)
      .eq('age_group', payload.age_group)
      .eq('gender', payload.gender)
      .eq('organization', payload.organization)
      .maybeSingle();

    if (findErr) {
      if (isMissingTableError(findErr)) {
        return NextResponse.json(
          { success: false, tableMissing: true, message: 'Tabel kpi_profiles belum dibuat di Supabase.' },
          { status: 400 }
        );
      }
      throw findErr;
    }

    let result;
    if (existing?.id) {
      const { data, error } = await supabaseAdmin
        .from('kpi_profiles')
        .update(payload)
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      result = data;
    } else {
      const { data, error } = await supabaseAdmin
        .from('kpi_profiles')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      result = data;
    }

    return NextResponse.json({ success: true, profile: result });
  } catch (err) {
    console.error('POST /api/admin/kpi error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const body = await request.json();
    const token = body?.token || '';
    const session = requireKpiEditor(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Akses ditolak. Khusus Admin atau Coach.' }, { status: 403 });
    }

    const id = body?.id;
    if (!id) {
      return NextResponse.json({ success: false, message: 'ID profil wajib diisi.' }, { status: 400 });
    }

    const coachScope = parseCoachScope(session);
    if (coachScope) {
      const { data: existing, error: fetchErr } = await supabaseAdmin
        .from('kpi_profiles')
        .select('id, organization')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing || !existing.organization || !coachScope.organizations.some((org) => orgsMatch(existing.organization, org))) {
        return NextResponse.json({ success: false, message: 'Coach hanya dapat menghapus KPI milik Sekolah/Club/Univ terdaftar.' }, { status: 403 });
      }
    }

    const { error } = await supabaseAdmin.from('kpi_profiles').delete().eq('id', id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/admin/kpi error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
