import { supabaseAdmin } from '@/lib/supabase';
import { pelatihCanAccess, splitScopeList } from '@/lib/scoping';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getPemainPlayerIds(session) {
  if (!session || session.role !== 'pemain') return [];
  return [...new Set([session.playerId, ...splitScopeList(session.linkedPlayerIds)].filter(Boolean))];
}

// Fetch all rows beyond Supabase PostgREST 1,000-row cap
export async function fetchAll(buildQuery) {
  let all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await buildQuery().range(from, from + 999);
    if (error) throw error;
    if (data && data.length) all = all.concat(data);
    if (!data || data.length < 1000) break;
  }
  return all;
}

export async function resolveTargetSeason(paramSeason, session) {
  let seasonId = paramSeason;
  let seasonStatus = 'active';
  if (!seasonId) {
    const { data: activeSeason } = await supabaseAdmin
      .from('seasons')
      .select('id, status')
      .eq('status', 'active')
      .single();
    seasonId = activeSeason?.id;
    seasonStatus = activeSeason?.status || 'active';

    // For pemain with no data in the active season (e.g. graduated/alumni),
    // fall back to the latest season where they actually have records.
    const pemainIds = getPemainPlayerIds(session);
    if (session.role === 'pemain' && pemainIds.length > 0 && seasonId) {
      const [{ count: pmCount }, { count: attCount }] = await Promise.all([
        supabaseAdmin.from('player_months').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId),
        supabaseAdmin.from('attendance').select('id', { count: 'exact', head: true }).in('player_id', pemainIds).eq('season_id', seasonId),
      ]);
      if ((pmCount || 0) === 0 && (attCount || 0) === 0) {
        const [{ data: pmSeasons }, { data: attSeasons }] = await Promise.all([
          supabaseAdmin.from('player_months').select('season_id').in('player_id', pemainIds),
          supabaseAdmin.from('attendance').select('season_id').in('player_id', pemainIds),
        ]);
        const dataSeasonIds = new Set([
          ...(pmSeasons || []).map((r) => r.season_id),
          ...(attSeasons || []).map((r) => r.season_id),
        ].filter(Boolean));
        if (dataSeasonIds.size > 0) {
          const { data: latestMatch } = await supabaseAdmin
            .from('seasons')
            .select('id, status')
            .in('id', [...dataSeasonIds])
            .order('year', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (latestMatch) {
            seasonId = latestMatch.id;
            seasonStatus = latestMatch.status || 'archived';
          }
        }
      }
    }
  } else {
    const { data: targetSeason } = await supabaseAdmin
      .from('seasons')
      .select('id, status')
      .eq('id', seasonId)
      .single();
    if (targetSeason) seasonStatus = targetSeason.status;
  }
  return { seasonId, seasonStatus };
}

// Coaches may only write players that match the team/KU/school scope on their
// account. Existing records are checked against the database, not the payload,
// so a request cannot move another team's player into its own scope.
export async function deniedCoachPlayers(cleanPlayers, session) {
  if (session.role !== 'pelatih') return [];

  const ids = [...new Set(cleanPlayers.map((p) => p.id).filter((id) => UUID_RE.test(id)))];
  const existingById = new Map();
  if (ids.length > 0) {
    const { data, error } = await supabaseAdmin
      .from('players')
      .select('id, team, gender, grade, school_name')
      .in('id', ids);
    if (error) throw error;
    (data || []).forEach((row) => existingById.set(row.id, row));
  }

  const denied = [];
  for (const p of cleanPlayers) {
    const isExisting = UUID_RE.test(p.id);
    if (isExisting) {
      const row = existingById.get(p.id);
      if (!row) {
        denied.push(p.nama || p.id);
        continue;
      }
      if (!pelatihCanAccess(row, session)) denied.push(p.nama || p.id);
    } else if (!pelatihCanAccess({ team: p.team, gender: p.gender, kelas: p.kelas, school_name: p.school_name }, session)) {
      denied.push(p.nama || '(tanpa nama)');
    }
  }
  return denied;
}

export function mapPlayerMonthRow(m) {
  return {
    id: m.id,
    label: m.month,
    grade: m.grade || '',
    in_roster: !!m.in_roster,
    att: m.att || '',
    shoot2Made: m.shoot2_made ? String(m.shoot2_made) : '',
    shoot2Att: m.shoot2_att ? String(m.shoot2_att) : '',
    shoot3Made: m.shoot3_made ? String(m.shoot3_made) : '',
    shoot3Att: m.shoot3_att ? String(m.shoot3_att) : '',
    ftMade: m.shoot_ft_made ? String(m.shoot_ft_made) : '',
    ftAtt: m.shoot_ft_att ? String(m.shoot_ft_att) : '',
    shoot2: m.shoot2_att > 0 ? String(Math.round((m.shoot2_made / m.shoot2_att) * 100)) : '',
    shoot3: m.shoot3_att > 0 ? String(Math.round((m.shoot3_made / m.shoot3_att) * 100)) : '',
    shootFT: m.shoot_ft_att > 0 ? String(Math.round((m.shoot_ft_made / m.shoot_ft_att) * 100)) : '',
    beep: m.beep ? String(m.beep) : '',
    illinois: m.illinois ? String(m.illinois) : '',
    vo2: m.vo2 ? String(m.vo2) : '',
    tTest: m.t_test ? String(m.t_test) : '',
    shuttle: m.shuttle ? String(m.shuttle) : '',
    coach: m.coach || 0,
    hustle: m.hustle || 0,
    iq: m.iq || 0,
    leadership: m.leadership || 0,
    customTests: (m.custom_tests && typeof m.custom_tests === 'object' && !Array.isArray(m.custom_tests)) ? m.custom_tests : {},
  };
}

export function mapSessionRow(s) {
  const parts = String(s.date || '').split('-');
  const dayNum = parts.length === 3 ? parseInt(parts[2], 10) : new Date(s.date).getDate();
  return {
    id: s.id,
    date: dayNum,
    month: s.month,
    year: s.year,
    day: s.day_name,
    team: s.team || '',
  };
}
