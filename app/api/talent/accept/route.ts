import { NextRequest, NextResponse } from 'next/server';
import { acceptInvite } from '@/lib/talent/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const result = await acceptInvite(String((body as { invite?: string }).invite || ''));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
