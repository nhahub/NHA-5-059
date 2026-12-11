import { NextResponse } from 'next/server';
import { normalizeAuction } from '@/lib/auctions/backend';
import { bearerAuthHeader } from '@/lib/auth/server/bearer';
import { backendBase, backendMessage, callBackend } from '@/lib/backend/client';

const fail = (status, error) => NextResponse.json({ error }, { status });

export async function GET(request) {
  if (!backendBase()) return fail(501, 'Auctions are unavailable right now.');

  const auth = bearerAuthHeader(request);
  if (!auth) return fail(401, 'Sign in required.');

  const { searchParams } = new URL(request.url);
  const archived = searchParams.get('archived') === 'true' || searchParams.get('archived') === '1';

  const result = await callBackend('/auctions/mine', {
    headers: { Authorization: auth },
    query: { limit: 100, ...(archived ? { archived: 'true' } : {}) },
    timeout: 30_000,
  });
  if (!result) return fail(502, 'Auctions are unavailable right now.');
  if (result.status < 200 || result.status >= 300) {
    const status = [400, 401, 403, 404].includes(result.status) ? result.status : 502;
    return fail(status, backendMessage(result.data, 'Could not load auctions.'));
  }

  const payload = result.data?.data ?? result.data;
  const rows = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload) ? payload : [];
  const items = rows.map(normalizeAuction).filter(Boolean);

  return NextResponse.json({ success: true, data: { items } });
}
