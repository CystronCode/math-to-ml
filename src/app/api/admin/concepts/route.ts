import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedServerUser } from '@/lib/supabase/server';
import { slugifyTopic } from '@/lib/curriculum';

const adminCreateSchema = z.object({
  id: z.string().trim().min(2).max(64).optional(),
  title: z.string().trim().min(2).max(140),
  sem: z.coerce.number().int().min(1).max(7).default(1),
  domain: z.string().trim().min(2).max(64),
  summary: z.string().trim().max(600).default(''),
  status: z.enum(['draft', 'published']).default('draft'),
  payload: z.record(z.string(), z.unknown()).default({}),
});

async function requireAdmin() {
  const { supabase, user } = await getVerifiedServerUser();
  if (!supabase || !user) return { ok: false as const, status: 401, error: 'Authentication required.' };
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();
  if (profile?.role !== 'admin') {
    return { ok: false as const, status: 403, error: 'Admin access required.' };
  }
  return { ok: true as const, supabase, user };
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { data, error } = await auth.supabase
    .from('concepts')
    .select('id, source, status, created_by, sem, domain, title, summary, payload, updated_at')
    .order('updated_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ concepts: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = adminCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid payload.' }, { status: 400 });
  }

  const id = slugifyTopic(parsed.data.id || parsed.data.title);
  if (!id) return NextResponse.json({ error: 'Invalid concept slug.' }, { status: 400 });

  const { data, error } = await auth.supabase
    .from('concepts')
    .upsert(
      {
        id,
        source: 'admin',
        status: parsed.data.status,
        created_by: auth.user.id,
        sem: parsed.data.sem,
        domain: parsed.data.domain,
        title: parsed.data.title,
        summary: parsed.data.summary,
        payload: parsed.data.payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('id, source, status, sem, domain, title, summary, updated_at')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ concept: data }, { status: 201 });
}
