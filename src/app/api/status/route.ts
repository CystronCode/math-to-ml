import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { detectConfiguredProvider } from '@/lib/llmProvider';

export async function GET() {
  const requestId = crypto.randomUUID();
  const supabaseConfigured = isSupabaseConfigured();
  const det = detectConfiguredProvider();
  const aiConfigured = det.provider !== 'none';
  const googleOAuthEnabled =
    supabaseConfigured && process.env.NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH === 'true';
  const contactUrl = process.env.NEXT_PUBLIC_CONTACT_URL?.trim() || null;

  return NextResponse.json(
    {
      supabaseConfigured,
      aiConfigured,
      aiProvider: det.provider,
      aiDiagnostic: det.configWarning,
      googleOAuthEnabled,
      contactUrl,
      schemaVersion: 'v4',
      defaultModel: det.model,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'x-request-id': requestId,
      },
    }
  );
}
