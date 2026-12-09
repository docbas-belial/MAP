const STATSYOUR_API_BASE = 'https://statsyour.vercel.app/api/player-report';

/**
 * Extract the raw token from a full statsyour.vercel.app URL or a raw token string.
 * @param {string} input
 * @returns {string}
 */
export function extractStatsToken(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';

  if (raw.includes('://') || raw.includes('token=')) {
    try {
      const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
      const tok = parsed.searchParams.get('token');
      if (tok) return tok.trim();
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (segs.length > 0) return segs[segs.length - 1].trim();
    } catch {
      // Fallback regex if URL is malformed
    }
    const match = raw.match(/[?&]token=([^&#\s]+)/i);
    if (match && match[1]) return decodeURIComponent(match[1]).trim();
  }

  return raw;
}

/**
 * Fetch player competition report from statsyour.vercel.app.
 * @param {string} token
 * @returns {Promise<object>}
 */
export async function fetchStatsYourReport(token, options = {}) {
  const clean = extractStatsToken(token);
  if (!clean || !/^[a-zA-Z0-9_-]{4,128}$/.test(clean)) {
    throw new Error('Token statsyour tidak valid.');
  }

  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 15000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${STATSYOUR_API_BASE}?token=${encodeURIComponent(clean)}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson?.error || errJson?.message || '';
      } catch {
        // ignore
      }
      if (res.status === 404) {
        throw new Error('Token statsyour tidak ditemukan. Pastikan link/token benar.');
      }
      throw new Error(`statsyour.vercel.app HTTP ${res.status}${detail ? ': ' + detail : ''}`);
    }

    const data = await res.json();
    if (!data || (!data.summary && !Array.isArray(data.entries))) {
      throw new Error('Format response statsyour.vercel.app tidak valid.');
    }

    return {
      player: data.player || null,
      filters: data.filters || { years: [], competitions: [], teams: [] },
      summary: data.summary || null,
      entries: Array.isArray(data.entries) ? data.entries : [],
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error(`Timeout saat menghubungi statsyour.vercel.app (${Math.round(timeoutMs / 1000)} detik). Coba lagi.`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
