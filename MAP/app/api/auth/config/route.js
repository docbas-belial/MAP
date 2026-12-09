import { NextResponse, connection } from 'next/server';
import { staffRegistrationMode } from '@/lib/registration';

export async function GET() {
  // Read the env at request time so changing STAFF_REGISTRATION_MODE does not
  // require a rebuild.
  await connection();
  return NextResponse.json({
    success: true,
    staffRegistrationMode: staffRegistrationMode()
  });
}
