import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedServerUser } from '@/lib/supabase/server';

const patchSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  summary: z.string().trim().max(600).optional(),
  sem: z.coerce.number().int().min(1).max(7).optional(),
  domain: z.string().trim().min(2).max(64).optional(),
  status: z.enum(['draft', 'published']).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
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
  return { ok: true as const, supabase };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid payload.' }, { status: 400 });
  }

  const { data, error } = await auth.supabase
    .from('concepts')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, source, status, sem, domain, title, summary, updated_at')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ concept: data });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  const { error } = await auth.supabase.from('concepts').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true, id });
}
