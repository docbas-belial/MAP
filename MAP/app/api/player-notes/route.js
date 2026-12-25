import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';
import { pelatihCanAccess, splitScopeList } from '@/lib/scoping';
import { isPreviewSession, PREVIEW_WRITE_MESSAGE } from '@/lib/preview';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NOTE_LENGTH = 2000;

function extractToken(request) {
  const auth = request.headers?.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const { searchParams } = new URL(request.url);
  return searchParams.get('token') || '';
}

function isMissingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('player_notes');
}

function getPemainPlayerIds(session) {
  if (!session || session.role !== 'pemain') return [];
  return [...new Set([session.playerId, ...splitScopeList(session.linkedPlayerIds)].filter(Boolean))];
}

function canReadPlayerNotes(playerRow, session) {
  if (!session || !playerRow) return false;
  if (session.role === 'admin') return true;
  if (session.role === 'pelatih') return pelatihCanAccess(playerRow, session);
  if (session.role === 'pemain') {
    return getPemainPlayerIds(session).includes(playerRow.id);
  }
  return false;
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
    const seasonId = (searchParams.get('season_id') || '').trim();

    if (!UUID_RE.test(playerId)) {
      return NextResponse.json({ success: false, message: 'player_id tidak valid.' }, { status: 400 });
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
    if (!canReadPlayerNotes(playerRow, session)) {
      return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
    }

    let query = supabaseAdmin
      .from('player_notes')
      .select('id, player_id, season_id, org_name, author_username, author_name, note_text, is_private, created_at')
      .eq('player_id', playerId)
      .order('created_at', { ascending: false });

    if (seasonId && UUID_RE.test(seasonId)) {
      query = query.eq('season_id', seasonId);
    }
    if (session.role === 'pemain') {
      query = query.eq('is_private', false);
    }

    const { data, error } = await query;
    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ success: true, notes: [], tableMissing: true });
      }
      throw error;
    }

    return NextResponse.json({ success: true, notes: data || [], tableMissing: false });
  } catch (err) {
    console.error('GET /api/player-notes error:', err);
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
      return NextResponse.json({ success: false, message: 'Hanya coach/admin yang dapat menambahkan catatan.' }, { status: 403 });
    }

    const body = await request.json();
    const playerId = String(body?.player_id || '').trim();
    const seasonId = body?.season_id ? String(body.season_id).trim() : null;
    const noteText = String(body?.note_text || '').trim();
    const isPrivate = Boolean(body?.is_private);

    if (!UUID_RE.test(playerId)) {
      return NextResponse.json({ success: false, message: 'player_id tidak valid.' }, { status: 400 });
    }
    if (!noteText) {
      return NextResponse.json({ success: false, message: 'Catatan tidak boleh kosong.' }, { status: 400 });
    }
    if (noteText.length > MAX_NOTE_LENGTH) {
      return NextResponse.json(
        { success: false, message: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.` },
        { status: 400 }
      );
    }
    if (seasonId && !UUID_RE.test(seasonId)) {
      return NextResponse.json({ success: false, message: 'season_id tidak valid.' }, { status: 400 });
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

    const payload = {
      player_id: playerId,
      season_id: seasonId,
      org_name: String(playerRow.school_name || '').trim(),
      author_username: String(session.username || session.email || '').trim(),
      author_name: String(session.name || session.fullName || session.username || 'Coach').trim(),
      note_text: noteText,
      is_private: isPrivate,
    };

    const { data, error } = await supabaseAdmin
      .from('player_notes')
      .insert(payload)
      .select('id, player_id, season_id, org_name, author_username, author_name, note_text, is_private, created_at')
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          { success: false, message: 'Tabel player_notes belum dimigrasi di Supabase.', tableMissing: true },
          { status: 503 }
        );
      }
      throw error;
    }

    return NextResponse.json({ success: true, note: data }, { status: 201 });
  } catch (err) {
    console.error('POST /api/player-notes error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
