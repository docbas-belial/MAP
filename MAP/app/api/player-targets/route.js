import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { pelatihCanAccess, splitScopeList } from '@/lib/scoping';
import { isPreviewSession, PREVIEW_WRITE_MESSAGE } from '@/lib/preview';
import { KPI_TEST_CATALOG } from '@/lib/kpi-engine';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_STATUSES = ['active', 'achieved', 'missed', 'cancelled'];
const MAX_LABEL_LENGTH = 300;

function extractToken(request) {
  const auth = request.headers?.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const { searchParams } = new URL(request.url);
  return searchParams.get('token') || '';
}

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('player_targets');
}

function toFiniteOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function getPemainPlayerIds(session) {
  if (!session || session.role !== 'pemain') return [];
  return [...new Set([session.playerId, ...splitScopeList(session.linkedPlayerIds)].filter(Boolean))];
}

function canReadPlayerTargets(playerRow, session) {
  if (!session || !playerRow) return false;
  if (session.role === 'admin') return true;
  if (session.role === 'pelatih') return pelatihCanAccess(playerRow, session);
  if (session.role === 'pemain') {
    return getPemainPlayerIds(session).includes(playerRow.id);
  }
  return false;
}

function evaluateTargetProgress(kpiKey, targetValue, baselineValue, currentValue) {
  const def = KPI_TEST_CATALOG.find((item) => item.id === kpiKey);
  const direction = def?.direction || 'higher_better';
  const unit = def?.unit || '';
  const target = toFiniteOrNull(targetValue);
  const baseline = toFiniteOrNull(baselineValue);
  const current = toFiniteOrNull(currentValue);

  if (target === null || current === null) {
    return { achieved: false, progressPct: null, direction, unit };
  }

  const isLowerBetter = direction === 'lower_better';
  const achieved = isLowerBetter ? current <= target : current >= target;

  let progressPct = null;
  if (achieved) {
    progressPct = 100;
  } else if (baseline !== null) {
    const span = isLowerBetter ? baseline - target : target - baseline;
    if (Number.isFinite(span) && span > 0) {
      const done = isLowerBetter ? baseline - current : current - baseline;
      const pct = Math.round((done / span) * 100);
      progressPct = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : null;
    }
  } else if (!isLowerBetter && target > 0) {
    const pct = Math.round((current / target) * 100);
    progressPct = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : null;
  } else if (isLowerBetter && current > 0 && target > 0) {
    const pct = Math.round((target / current) * 100);
    progressPct = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : null;
  }

  return { achieved, progressPct, direction, unit };
}

function decorateTarget(row) {
  const evalResult = evaluateTargetProgress(
    row.kpi_key,
    row.target_value,
    row.baseline_value,
    row.latest_value
  );
  return {
    ...row,
    direction: evalResult.direction,
    unit: evalResult.unit,
    progress_pct: evalResult.progressPct,
  };
}

export async function GET(request) {
  try {
    const token = extractToken(request);
    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const playerId = (searchParams.get('player_id') || '').trim();
    const status = (searchParams.get('status') || '').trim();

    if (!UUID_RE.test(playerId)) {
      return NextResponse.json({ success: false, message: 'player_id tidak valid.' }, { status: 400 });
    }
    if (status && !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, message: 'Status target tidak valid.' }, { status: 400 });
    }

    const { data: playerRow, error: playerErr } = await supabaseAdmin
      .from('players')
      .select('id, team, gender, grade, school_name')
      .eq('id', playerId)
      .maybeSingle();

    if (playerErr) throw playerErr;
    if (!playerRow) {
      return NextResponse.json({ success: false, message: 'Pemain tidak ditemukan.' }, { status: 404 });
    }
    if (!canReadPlayerTargets(playerRow, session)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    let query = supabaseAdmin
      .from('player_targets')
      .select(
        'id, player_id, season_id, org_name, created_by, created_by_name, kpi_key, target_value, baseline_value, latest_value, target_label, status, target_date, achieved_at, created_at, updated_at'
      )
      .eq('player_id', playerId)
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ success: true, targets: [], tableMissing: true });
      }
      throw error;
    }

    return NextResponse.json({
      success: true,
      targets: (data || []).map(decorateTarget),
      tableMissing: false,
    });
  } catch (err) {
    console.error('GET /api/player-targets error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const token = extractToken(request);
    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    if (isPreviewSession(session)) {
      return NextResponse.json({ success: false, message: PREVIEW_WRITE_MESSAGE }, { status: 403 });
    }
    if (session.role !== 'admin' && session.role !== 'pelatih') {
      return NextResponse.json({ success: false, message: 'Hanya coach/admin yang dapat membuat target.' }, { status: 403 });
    }

    const body = await request.json();
    const playerId = String(body?.player_id || '').trim();
    const seasonId = body?.season_id ? String(body.season_id).trim() : null;
    const kpiKey = String(body?.kpi_key || '').trim();
    const targetValue = toFiniteOrNull(body?.target_value);
    const baselineValue = toFiniteOrNull(body?.baseline_value);
    const latestValue = toFiniteOrNull(body?.latest_value);
    const targetLabel = body?.target_label ? String(body.target_label).trim() : null;
    const targetDate = body?.target_date ? String(body.target_date).trim() : null;

    if (!UUID_RE.test(playerId)) {
      return NextResponse.json({ success: false, message: 'player_id tidak valid.' }, { status: 400 });
    }
    if (!KPI_TEST_CATALOG.some((item) => item.id === kpiKey)) {
      return NextResponse.json({ success: false, message: 'kpi_key tidak dikenal.' }, { status: 400 });
    }
    if (targetValue === null) {
      return NextResponse.json({ success: false, message: 'target_value harus berupa angka valid.' }, { status: 400 });
    }
    if (seasonId && !UUID_RE.test(seasonId)) {
      return NextResponse.json({ success: false, message: 'season_id tidak valid.' }, { status: 400 });
    }
    if (targetLabel && targetLabel.length > MAX_LABEL_LENGTH) {
      return NextResponse.json(
        { success: false, message: `target_label maksimal ${MAX_LABEL_LENGTH} karakter.` },
        { status: 400 }
      );
    }
    if (targetDate && !DATE_RE.test(targetDate)) {
      return NextResponse.json({ success: false, message: 'target_date harus format YYYY-MM-DD.' }, { status: 400 });
    }

    const { data: playerRow, error: playerErr } = await supabaseAdmin
      .from('players')
      .select('id, team, gender, grade, school_name')
      .eq('id', playerId)
      .maybeSingle();

    if (playerErr) throw playerErr;
    if (!playerRow) {
      return NextResponse.json({ success: false, message: 'Pemain tidak ditemukan.' }, { status: 404 });
    }
    if (session.role === 'pelatih' && !pelatihCanAccess(playerRow, session)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak untuk pemain ini.' }, { status: 403 });
    }

    const evalResult = evaluateTargetProgress(kpiKey, targetValue, baselineValue, latestValue);
    const status = latestValue !== null && evalResult.achieved ? 'achieved' : 'active';
    const achievedAt = status === 'achieved' ? new Date().toISOString() : null;

    const payload = {
      player_id: playerId,
      season_id: seasonId,
      org_name: String(playerRow.school_name || '').trim(),
      created_by: String(session.username || session.email || '').trim(),
      created_by_name: String(session.name || session.fullName || session.username || 'Coach').trim(),
      kpi_key: kpiKey,
      target_value: targetValue,
      baseline_value: baselineValue,
      latest_value: latestValue,
      target_label: targetLabel,
      status,
      target_date: targetDate,
      achieved_at: achievedAt,
    };

    const { data, error } = await supabaseAdmin
      .from('player_targets')
      .insert(payload)
      .select(
        'id, player_id, season_id, org_name, created_by, created_by_name, kpi_key, target_value, baseline_value, latest_value, target_label, status, target_date, achieved_at, created_at, updated_at'
      )
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          { success: false, message: 'Tabel player_targets belum dimigrasi di Supabase.', tableMissing: true },
          { status: 503 }
        );
      }
      throw error;
    }

    return NextResponse.json({ success: true, target: decorateTarget(data) }, { status: 201 });
  } catch (err) {
    console.error('POST /api/player-targets error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const token = extractToken(request);
    const session = verifyToken(token);
    if (!session) {
      return NextResponse.json({ success: false, message: 'Tidak terotentikasi.' }, { status: 401 });
    }
    if (isPreviewSession(session)) {
      return NextResponse.json({ success: false, message: PREVIEW_WRITE_MESSAGE }, { status: 403 });
    }
    if (session.role !== 'admin' && session.role !== 'pelatih') {
      return NextResponse.json({ success: false, message: 'Hanya coach/admin yang dapat memperbarui target.' }, { status: 403 });
    }

    const body = await request.json();
    const id = String(body?.id || '').trim();
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ success: false, message: 'Target id tidak valid.' }, { status: 400 });
    }

    const { data: existing, error: existingErr } = await supabaseAdmin
      .from('player_targets')
      .select('id, player_id, kpi_key, target_value, baseline_value, latest_value, status, achieved_at')
      .eq('id', id)
      .maybeSingle();

    if (existingErr) {
      if (isMissingTableError(existingErr)) {
        return NextResponse.json(
          { success: false, message: 'Tabel player_targets belum dimigrasi di Supabase.', tableMissing: true },
          { status: 503 }
        );
      }
      throw existingErr;
    }
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Target tidak ditemukan.' }, { status: 404 });
    }

    const { data: playerRow, error: playerErr } = await supabaseAdmin
      .from('players')
      .select('id, team, gender, grade, school_name')
      .eq('id', existing.player_id)
      .maybeSingle();

    if (playerErr) throw playerErr;
    if (!playerRow) {
      return NextResponse.json({ success: false, message: 'Pemain tidak ditemukan.' }, { status: 404 });
    }
    if (session.role === 'pelatih' && !pelatihCanAccess(playerRow, session)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak untuk target ini.' }, { status: 403 });
    }

    const updates = { updated_at: new Date().toISOString() };
    const nextTargetValue =
      body?.target_value !== undefined ? toFiniteOrNull(body.target_value) : existing.target_value;
    if (body?.target_value !== undefined) {
      if (nextTargetValue === null) {
        return NextResponse.json({ success: false, message: 'target_value harus berupa angka valid.' }, { status: 400 });
      }
      updates.target_value = nextTargetValue;
    }

    const nextLatestValue =
      body?.latest_value !== undefined ? toFiniteOrNull(body.latest_value) : existing.latest_value;
    if (body?.latest_value !== undefined) {
      updates.latest_value = nextLatestValue;
    }

    if (body?.target_label !== undefined) {
      const label = body.target_label ? String(body.target_label).trim() : null;
      if (label && label.length > MAX_LABEL_LENGTH) {
        return NextResponse.json(
          { success: false, message: `target_label maksimal ${MAX_LABEL_LENGTH} karakter.` },
          { status: 400 }
        );
      }
      updates.target_label = label;
    }

    if (body?.target_date !== undefined) {
      const dateStr = body.target_date ? String(body.target_date).trim() : null;
      if (dateStr && !DATE_RE.test(dateStr)) {
        return NextResponse.json({ success: false, message: 'target_date harus format YYYY-MM-DD.' }, { status: 400 });
      }
      updates.target_date = dateStr;
    }

    if (body?.status !== undefined) {
      const requestedStatus = String(body.status || '').trim();
      if (!ALLOWED_STATUSES.includes(requestedStatus)) {
        return NextResponse.json({ success: false, message: 'Status target tidak valid.' }, { status: 400 });
      }
      updates.status = requestedStatus;
      updates.achieved_at =
        requestedStatus === 'achieved' ? existing.achieved_at || new Date().toISOString() : null;
    } else if (body?.latest_value !== undefined || body?.target_value !== undefined) {
      const evalResult = evaluateTargetProgress(
        existing.kpi_key,
        nextTargetValue,
        existing.baseline_value,
        nextLatestValue
      );
      if (existing.status !== 'cancelled' && existing.status !== 'missed') {
        if (nextLatestValue !== null && evalResult.achieved) {
          updates.status = 'achieved';
          updates.achieved_at = existing.achieved_at || new Date().toISOString();
        } else {
          updates.status = 'active';
          updates.achieved_at = null;
        }
      }
    }

    const { data, error } = await supabaseAdmin
      .from('player_targets')
      .update(updates)
      .eq('id', id)
      .select(
        'id, player_id, season_id, org_name, created_by, created_by_name, kpi_key, target_value, baseline_value, latest_value, target_label, status, target_date, achieved_at, created_at, updated_at'
      )
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, target: decorateTarget(data) });
  } catch (err) {
    console.error('PATCH /api/player-targets error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
