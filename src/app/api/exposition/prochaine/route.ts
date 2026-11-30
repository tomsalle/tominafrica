import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';

const schema = z.object({
  email: z.email().max(200),
  firstName: z.string().trim().max(120).optional(),
  locale: z.enum(['fr', 'en']).optional(),
  // Piège à robots, comme les autres formulaires : invisible pour un visiteur.
  honeypot: z.string().max(2000).optional(),
});

/**
 * « Être prévenu de la prochaine exposition » : enregistre l'e-mail (une
 * seule fois par adresse). Une adresse déjà inscrite répond aussi « ok ».
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const { email, firstName, locale, honeypot } = parsed.data;
  if (honeypot) return NextResponse.json({ ok: true });

  const { error } = await createAdminClient()
    .from('exhibition_waitlist')
    .insert({ email: email.trim(), first_name: firstName || null, locale: locale ?? 'fr' });

  // 23505 : adresse déjà inscrite — rien à faire, c'est un succès.
  if (error && error.code !== '23505') {
    console.error('[exposition/prochaine] enregistrement impossible', error);
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
