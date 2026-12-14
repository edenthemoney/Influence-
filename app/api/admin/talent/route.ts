import { NextRequest, NextResponse } from 'next/server';
import { adminGet, adminPost } from '@/lib/talent/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function token(req: NextRequest) {
  return req.headers.get('authorization') || req.headers.get('x-admin-token');
}

export async function GET(req: NextRequest) {
  const result = await adminGet(token(req));
  if (!result.ok) return NextResponse.json(result.body, { status: result.status });
  return NextResponse.json(result.body);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const result = await adminPost(token(req), body as Record<string, unknown>);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.body);
}
