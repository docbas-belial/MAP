const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load env vars from .env.local if present
const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  });
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

const backupDir = path.join(__dirname, '..', '..', 'migration_backup');
const players = JSON.parse(fs.readFileSync(path.join(backupDir, 'players.json'), 'utf-8'));
const sessions = JSON.parse(fs.readFileSync(path.join(backupDir, 'sessions.json'), 'utf-8'));
const users = JSON.parse(fs.readFileSync(path.join(backupDir, 'users.json'), 'utf-8'));

const MONTH_NUM = {
  'January': '01', 'February': '02', 'March': '03', 'April': '04',
  'May': '05', 'June': '06', 'July': '07', 'August': '08',
  'September': '09', 'October': '10', 'November': '11', 'December': '12',
  'Januari': '01', 'Februari': '02', 'Maret': '03', 'Mei': '05',
  'Juni': '06', 'Juli': '07', 'Agustus': '08', 'Oktober': '10', 'Desember': '12'
};

function parseNum(val, defaultVal = 0) {
  if (val === null || val === undefined || val === '') return defaultVal;
  const n = Number(val);
  return isNaN(n) ? defaultVal : n;
}

async function migrate() {
  console.log('🚀 Starting migration to Supabase...');

  // 1. Get Season 2024-2025 ID
  const { data: seasonsList, error: seasonErr } = await supabase
    .from('seasons')
    .select('*')
    .eq('name', 'Season 2024-2025')
    .single();

  if (seasonErr || !seasonsList) {
    console.error('Failed to get Season 2024-2025:', seasonErr);
    return;
  }
  const seasonId = seasonsList.id;
  console.log('✅ Found Season 2024-2025 ID:', seasonId);

  // 2. Migrate Players
  console.log(`\n⏳ Migrating ${players.length} players...`);
  const oldIdToPlayerMap = new Map();

  for (const p of players) {
    // Normalisasi gender & team
    let gender = p.gender || 'Putra';
    let team = p.team || 'SMA';
    let grade = p.kelas || '';

    const { data: insertedPlayer, error: pErr } = await supabase
      .from('players')
      .insert({
        name: p.nama,
        gender: gender,
        team: team,
        grade: grade,
        status: 'active'
      })
      .select()
      .single();

    if (pErr) {
      console.error(`Error inserting player ${p.nama}:`, pErr.message);
      continue;
    }

    oldIdToPlayerMap.set(p.id, insertedPlayer);
    oldIdToPlayerMap.set(p.nama.toLowerCase().trim(), insertedPlayer);

    // Insert Player Months
    if (p.months && p.months.length > 0) {
      const monthRows = [];
      const seenMonths = new Set();

      for (const m of p.months) {
        const monthLabel = m.label || 'July';
        if (seenMonths.has(monthLabel)) continue; // unique per season+month
        seenMonths.add(monthLabel);

        monthRows.push({
          player_id: insertedPlayer.id,
          season_id: seasonId,
          month: monthLabel,
          in_roster: !!p.inRoster,
          att: String(m.att || ''),
          shoot2_made: parseNum(m.shoot2Made),
          shoot2_att: parseNum(m.shoot2Att),
          shoot3_made: parseNum(m.shoot3Made),
          shoot3_att: parseNum(m.shoot3Att),
          shoot_ft_made: parseNum(m.ftMade),
          shoot_ft_att: parseNum(m.ftAtt),
          beep: parseNum(m.beep),
          illinois: parseNum(m.illinois),
          vo2: parseNum(m.vo2),
          t_test: parseNum(m.tTest),
          shuttle: parseNum(m.shuttle),
          coach: parseNum(m.coach),
          hustle: parseNum(m.hustle),
          iq: parseNum(m.iq),
          leadership: parseNum(m.leadership)
        });
      }

      if (monthRows.length > 0) {
        const { error: mErr } = await supabase.from('player_months').insert(monthRows);
        if (mErr) {
          console.error(`Error inserting months for ${p.nama}:`, mErr.message);
        }
      }
    }
  }
  console.log('✅ Players and Monthly Scores migrated successfully!');

  // 3. Migrate Attendance Sessions
  console.log(`\n⏳ Migrating ${sessions.length} attendance sessions...`);
  const oldSessionIdToNew = new Map();

  for (const s of sessions) {
    const yr = s.year || 2024;
    const mo = MONTH_NUM[s.month] || '07';
    const day = String(s.date || 1).padStart(2, '0');
    const dateStr = `${yr}-${mo}-${day}`;

    const { data: insertedSession, error: sErr } = await supabase
      .from('attendance_sessions')
      .insert({
        season_id: seasonId,
        date: dateStr,
        day_name: s.day || '',
        month: s.month || '',
        year: yr
      })
      .select()
      .single();

    if (sErr) {
      console.error(`Error inserting session ${s.id}:`, sErr.message);
      continue;
    }
    oldSessionIdToNew.set(s.id, insertedSession.id);
  }
  console.log(`✅ ${oldSessionIdToNew.size} attendance sessions migrated!`);

  // 4. Migrate Attendance records
  console.log('\n⏳ Migrating individual attendance records...');
  let totalAttInserted = 0;

  for (const p of players) {
    const newPlayer = oldIdToPlayerMap.get(p.id);
    if (!newPlayer || !p.attendance) continue;

    const attRows = [];
    for (const [oldSessionId, status] of Object.entries(p.attendance)) {
      const newSessionId = oldSessionIdToNew.get(oldSessionId);
      if (!newSessionId) continue;

      const cleanStatus = ['H', 'S', 'I', 'A'].includes(status) ? status : 'A';
      attRows.push({
        session_id: newSessionId,
        player_id: newPlayer.id,
        status: cleanStatus
      });
    }

    if (attRows.length > 0) {
      const { error: attErr } = await supabase.from('attendance').insert(attRows);
      if (attErr) {
        console.error(`Error inserting attendance for ${p.nama}:`, attErr.message);
      } else {
        totalAttInserted += attRows.length;
      }
    }
  }
  console.log(`✅ ${totalAttInserted} attendance records migrated!`);

  // 5. Migrate Users
  console.log(`\n⏳ Migrating ${users.length} users...`);
  let userCount = 0;

  for (const u of users) {
    let playerId = null;
    if (u.role === 'pemain' && u.pemain) {
      const matched = oldIdToPlayerMap.get(u.pemain.toLowerCase().trim());
      if (matched) playerId = matched.id;
    }

    const { error: uErr } = await supabase.from('users').insert({
      username: u.username,
      password: u.password,
      name: u.nama || u.username,
      role: u.role,
      team: u.tim || '',
      player_id: playerId
    });

    if (uErr) {
      console.error(`Error inserting user ${u.username}:`, uErr.message);
    } else {
      userCount++;
    }
  }
  console.log(`✅ ${userCount} users migrated successfully!`);

  console.log('\n🎉 ALL MIGRATION COMPLETED SUCCESSFULLY!');
}

migrate().catch(console.error);
