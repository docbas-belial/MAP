// Admin "preview role" support.
// A preview token carries the target account's role and scope, plus preview:true.
// Write routes must reject it so an admin cannot accidentally change data while
// looking at the app as a coach or teacher.

export const PREVIEW_TTL_MS = 30 * 60 * 1000;

export const PREVIEW_WRITE_MESSAGE = 'Mode preview hanya baca. Keluar dari preview untuk mengubah data.';

export function isPreviewSession(session) {
  return Boolean(session && session.preview === true);
}
