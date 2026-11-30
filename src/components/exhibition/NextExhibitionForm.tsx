'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';

type Status = 'idle' | 'submitting' | 'success' | 'error';

const FIELD_CLASS =
  'mt-2 w-full border-b border-ink-line bg-transparent py-2.5 text-base text-paper placeholder:text-paper-faint transition-colors duration-300 focus:border-paper focus:outline-none sm:text-sm';

/** « Prévenez-moi de la prochaine exposition » : prénom (facultatif) et e-mail. */
export function NextExhibitionForm() {
  const t = useTranslations('expositionPage.next');
  const locale = useLocale();
  const [status, setStatus] = useState<Status>('idle');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus('submitting');
    try {
      const response = await fetch('/api/exposition/prochaine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: String(data.get('email') ?? ''),
          firstName: String(data.get('firstName') ?? '') || undefined,
          honeypot: String(data.get('entreprise') ?? '') || undefined,
          locale,
        }),
      });
      setStatus(response.ok ? 'success' : 'error');
    } catch {
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <div role="status" className="border border-ink-line px-6 py-8 text-center">
        <p className="font-display text-2xl font-light">{t('successTitle')}</p>
        <p className="mt-2 text-sm text-paper-dim">{t('successBody')}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate={false}>
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="prochaine-entreprise">Entreprise</label>
        <input id="prochaine-entreprise" name="entreprise" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-[1fr_1.4fr]">
        <div>
          <label htmlFor="prochaine-prenom" className="eyebrow">
            {t('firstName')}
          </label>
          <input id="prochaine-prenom" name="firstName" type="text" autoComplete="given-name" maxLength={120} className={FIELD_CLASS} />
        </div>
        <div>
          <label htmlFor="prochaine-email" className="eyebrow">
            {t('email')}
          </label>
          <input
            id="prochaine-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            maxLength={200}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      {status === 'error' ? (
        <p role="alert" className="mt-4 text-sm text-brand-text">
          {t('error')}
        </p>
      ) : null}

      <Button type="submit" variant="brand" className="mt-8 w-full sm:w-auto" disabled={status === 'submitting'}>
        {status === 'submitting' ? t('submitting') : t('submit')}
      </Button>
      <p className="mt-3 text-xs text-paper-faint">{t('privacy')}</p>
    </form>
  );
}
