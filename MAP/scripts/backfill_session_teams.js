const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  });
}

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const backupSessions = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '_archive_legacy', 'migration_backup', 'sessions.json'), 'utf-8'));

const MONTH_NUM = {
  'January': '01', 'February': '02', 'March': '03', 'April': '04',
  'May': '05', 'June': '06', 'July': '07', 'August': '08',
  'September': '09', 'October': '10', 'November': '11', 'December': '12'
};

async function backfill() {
  const { data: dbSessions, error } = await sb.from('attendance_sessions').select('*');
  if (error) {
    console.error('Error fetching sessions:', error.message);
    process.exit(1);
  }
  if (dbSessions.length && dbSessions[0].team === undefined) {
    console.error('❌ Kolom "team" belum ada di tabel attendance_sessions! Jalankan SQL ini dulu di Supabase:\n   alter table attendance_sessions add column if not exists team text default \'\';');
    process.exit(1);
  }

  // Match backup sessions by date + month + year + day
  const lookup = new Map();
  for (const bs of backupSessions) {
    const yr = bs.year || 2024;
    const mo = MONTH_NUM[bs.month] || '07';
    const day = String(bs.date || 1).padStart(2, '0');
    const key = `${yr}-${mo}-${day}|${bs.month}|${bs.day}`;
    if (!lookup.has(key)) lookup.set(key, []);
    lookup.get(key).push(bs.team || '');
  }

  let updated = 0;
  for (const ds of dbSessions) {
    if (ds.team) continue;
    const key = `${ds.date}|${ds.month}|${ds.day_name}`;
    const teams = lookup.get(key);
    if (teams && teams.length > 0) {
      const team = teams.shift();
      const { error: uErr } = await sb.from('attendance_sessions').update({ team }).eq('id', ds.id);
      if (!uErr) updated++;
    }
  }
  console.log(`✅ Backfilled team for ${updated} attendance sessions!`);
}

backfill().catch(console.error);
