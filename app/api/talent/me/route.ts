import { NextRequest, NextResponse } from 'next/server';
import { talentGet, talentPost } from '@/lib/talent/service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const result = await talentGet();
  if (!result.ok) return NextResponse.json(result.body, { status: result.status });
  return NextResponse.json(result.body);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const result = await talentPost(body as Record<string, unknown>);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result.body);
}
