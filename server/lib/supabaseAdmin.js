import { createClient } from '@supabase/supabase-js';

function decodeJwtPayload(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function detectSupabaseAdminKeyProblem(key) {
  const trimmed = String(key || '').trim();
  if (!trimmed) return 'SUPABASE_SERVICE_ROLE_KEY is missing.';

  // Secret keys are never valid for supabase-js server client.
  if (trimmed.startsWith('sb_secret_')) {
    return 'SUPABASE_SERVICE_ROLE_KEY appears to be an sb_secret_* key. For server admin operations, use the Project API "service_role" JWT key (role: service_role), not an sb_secret_* value.';
  }

  const payload = decodeJwtPayload(trimmed);
  const role = payload?.role;
  if (role && role !== 'service_role' && role !== 'supabase_admin') {
    return `SUPABASE_SERVICE_ROLE_KEY does not look like a service role key (role: ${role}). Use the service_role key from Supabase Project Settings → API.`;
  }

  return null;
}

let cached = null;

export function getSupabaseAdminConfigError() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url) return 'SUPABASE_URL is missing.';
  const keyProblem = detectSupabaseAdminKeyProblem(key);
  if (keyProblem) return keyProblem;

  return null;
}

export function getSupabaseAdminClient() {
  if (cached) return cached;

  const configError = getSupabaseAdminConfigError();
  if (configError) return null;

  const url = process.env.SUPABASE_URL.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY.trim();

  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return cached;
}
