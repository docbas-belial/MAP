import { NextResponse } from 'next/server';
import { supabaseAdmin, verifyToken } from '@/lib/supabase';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function monthIndex(name) {
  const s = String(name || '').trim().toLowerCase();
  return MONTHS.findIndex(m => m.toLowerCase() === s || m.slice(0, 3).toLowerCase() === s.slice(0, 3));
}

export async function POST(request) {
  try {
    const { season_id, level, effectiveMonth, transitions, token } = await request.json();
    const session = verifyToken(token);

    if (!session || session.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Hanya Admin yang dapat menaikkan kelas/semester.' }, { status: 403 });
    }

    if (!['SMP', 'SMA', 'UNIV'].includes(level)) {
      return NextResponse.json({ success: false, message: 'Level harus SMP, SMA, atau UNIV.' }, { status: 400 });
    }

    const effIdx = monthIndex(effectiveMonth);
    if (effIdx < 0) {
      return NextResponse.json({ success: false, message: 'Bulan efektif tidak valid.' }, { status: 400 });
    }

    if (!Array.isArray(transitions) || transitions.length === 0) {
      return NextResponse.json({ success: false, message: 'Tidak ada pemain yang dipilih.' }, { status: 400 });
    }

    let seasonId = season_id;
    let seasonStatus = 'active';
    if (!seasonId) {
      const { data: activeSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('status', 'active')
        .maybeSingle();
      seasonId = activeSeason?.id;
      seasonStatus = activeSeason?.status || 'active';
    } else {
      const { data: targetSeason } = await supabaseAdmin
        .from('seasons')
        .select('id, status')
        .eq('id', seasonId)
        .maybeSingle();
      if (targetSeason) seasonStatus = targetSeason.status || 'active';
    }

    const { error: gradeColErr } = await supabaseAdmin.from('player_months').select('grade').limit(1);
    const hasGradeCol = !gradeColErr;

    const targetIds = transitions.map(t => t.id).filter(Boolean);
    const { data: dbPlayers, error: pErr } = await supabaseAdmin
      .from('players')
      .select('id, team, grade, status')
      .in('id', targetIds);
    if (pErr) throw pErr;

    const playerMap = new Map((dbPlayers || []).map(p => [p.id, p]));

    let monthsByPlayer = new Map();
    if (hasGradeCol && seasonId && targetIds.length > 0) {
      const { data: pMonths } = await supabaseAdmin
        .from('player_months')
        .select('id, player_id, month, grade')
        .eq('season_id', seasonId)
        .in('player_id', targetIds);

      (pMonths || []).forEach(m => {
        if (!monthsByPlayer.has(m.player_id)) monthsByPlayer.set(m.player_id, []);
        monthsByPlayer.get(m.player_id).push(m);
      });
    }

    let promoted = 0;
    let graduated = 0;
    let reactivated = 0;

    for (const t of transitions) {
      const cur = playerMap.get(t.id);
      if (!cur || !['promote', 'graduated', 'reactivate'].includes(t.action)) continue;

      if (hasGradeCol && seasonId) {
        const rows = monthsByPlayer.get(t.id) || [];
        for (const m of rows) {
          const mIdx = monthIndex(m.month);
          if (mIdx < 0) continue;
          if (mIdx < effIdx && !m.grade && cur.grade) {
            await supabaseAdmin.from('player_months').update({ grade: cur.grade }).eq('id', m.id);
          } else if (mIdx >= effIdx && t.action === 'promote' && t.newGrade) {
            await supabaseAdmin.from('player_months').update({ grade: t.newGrade }).eq('id', m.id);
          }
        }
      }

      if (t.action === 'graduated') {
        graduated++;
        if (seasonStatus === 'active') {
          await supabaseAdmin.from('players').update({ status: 'graduated' }).eq('id', t.id);
        }
      } else if (t.action === 'reactivate') {
        reactivated++;
        if (seasonStatus === 'active') {
          const upd = { status: 'active' };
          if (t.newGrade) upd.grade = t.newGrade;
          await supabaseAdmin.from('players').update(upd).eq('id', t.id);
        }
      } else if (t.action === 'promote' && t.newGrade) {
        promoted++;
        if (seasonStatus === 'active') {
          const upd = { grade: t.newGrade };
          if (t.newTeam) upd.team = t.newTeam;
          if (t.newSchool) upd.school_name = String(t.newSchool).trim();
          await supabaseAdmin.from('players').update(upd).eq('id', t.id);
        }
      }
    }

    const parts = [];
    if (promoted) parts.push(`${promoted} pemain naik tingkat`);
    if (reactivated) parts.push(`${reactivated} pemain diaktifkan kembali`);
    if (graduated) parts.push(`${graduated} lulus`);

    return NextResponse.json({
      success: true,
      promoted,
      reactivated,
      graduated,
      message: parts.length ? parts.join(', ') + '.' : 'Perubahan tersimpan.'
    });
  } catch (err) {
    console.error('Promote level error:', err);
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
