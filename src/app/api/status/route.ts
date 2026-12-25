import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function GET() {
  const requestId = crypto.randomUUID();
  const supabaseConfigured = isSupabaseConfigured();
  const aiConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
  const googleOAuthEnabled =
    supabaseConfigured && process.env.NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH === 'true';
  const contactUrl = process.env.NEXT_PUBLIC_CONTACT_URL?.trim() || null;

  return NextResponse.json(
    {
      supabaseConfigured,
      aiConfigured,
      googleOAuthEnabled,
      contactUrl,
      schemaVersion: 'v3',
      defaultModel: 'llama-3.3-70b-versatile',
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'x-request-id': requestId,
      },
    }
  );
}
