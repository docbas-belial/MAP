// Public self-registration policy.
//   closed (default): only players can register; staff accounts are created by an admin.
//   code:             staff can register with the shared STAFF_REGISTER_CODE.
//   open:             legacy behaviour, not recommended for production.

const VALID_MODES = ['closed', 'code', 'open'];

export function staffRegistrationMode() {
  const raw = String(process.env.STAFF_REGISTRATION_MODE || 'closed').trim().toLowerCase();
  return VALID_MODES.includes(raw) ? raw : 'closed';
}

export function staffRegistrationCodeConfigured() {
  return Boolean(String(process.env.STAFF_REGISTER_CODE || '').trim());
}
