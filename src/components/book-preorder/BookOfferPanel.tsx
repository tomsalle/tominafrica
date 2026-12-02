import { useTranslations } from 'next-intl';
import { PreorderCountdown, PreorderGate } from '@/components/book-preorder/PreorderCountdown';
import { TierPledgeForm } from '@/components/book-preorder/TierPledgeForm';
import { CalendarIcon, GiftIcon } from '@/components/book-preorder/icons';
import { BOOK_PRINT_RUN, type PreorderPhase } from '@/lib/book-preorder/config';
import type { BookOffer } from '@/lib/book-preorder/page-data';
import { isExhibitionUpcoming } from '@/lib/exhibition/event';
import { formatPrice } from '@/lib/format';

/** Ancre du formulaire d'achat : les autres boutons de la page y ramènent. */
export const BUY_ANCHOR = 'acheter';

/**
 * L'article mis en avant dès l'arrivée : le livre, son prix, la quantité et
 * un seul bouton. Au clic, la proposition d'ajouter un don pour l'exposition,
 * puis le paiement Stripe.
 */
export function BookOfferPanel({
  offer,
  checkoutEnabled,
  closed,
  daysLeft,
  phase,
}: {
  offer: BookOffer | null;
  checkoutEnabled: boolean;
  closed: boolean;
  /** null : précommande sans date de fin. */
  daysLeft: number | null;
  phase: PreorderPhase;
}) {
  const t = useTranslations('bookPreorder');

  return (
    <div className="flex flex-col">
      <p className="eyebrow">{t('product.eyebrow')}</p>
      <h2 className="mt-2 font-display text-4xl font-light text-paper">{t('product.name')}</h2>
      <p className="mt-2 hidden text-sm leading-relaxed text-paper-dim sm:block">{t('product.tagline')}</p>

      {offer && !closed ? (
        <div className="mt-4 sm:mt-6">
          <p className="flex items-baseline gap-3">
            <span className="font-display text-5xl leading-none font-light text-paper tabular-nums">
              {formatPrice(offer.priceCents)}
            </span>
            {offer.compareAtCents ? (
              <span className="text-lg text-paper-faint tabular-nums line-through">{formatPrice(offer.compareAtCents)}</span>
            ) : null}
          </p>
          {offer.remaining !== null ? (
            <p translate="no" className="mt-3 inline-block bg-brand/25 px-2 py-1 text-xs font-medium text-paper">
              {t('product.earlyBirdLeft', { count: offer.remaining })}
            </p>
          ) : null}
        </div>
      ) : null}

      {closed ? (
        <div role="status" className="mt-5 border border-ink-line px-5 py-4">
          <p className="text-base text-paper">{t('closed.title')}</p>
          <p className="mt-1 text-sm leading-relaxed text-paper-dim">{t('closed.body')}</p>
        </div>
      ) : (
        <PreorderGate
          serverPhase={phase}
          fallback={
            <div className="mt-5">
              <PreorderCountdown serverPhase={phase} />
            </div>
          }
        >
          <>
            {offer ? (
              <div id={BUY_ANCHOR} className="mt-5 scroll-mt-40">
                <TierPledgeForm
                  tier={offer.tier}
                  checkoutEnabled={checkoutEnabled}
                  // Stock réel (limite fixée en base) : bouton « Épuisé » une fois tout vendu.
                  soldOut={offer.tier.stock_limit !== null && offer.tier.claimed_count >= offer.tier.stock_limit}
                  phase={phase}
                />
              </div>
            ) : null}
            <p className="mt-3 text-center text-xs text-paper-faint">{t('product.reassurance')}</p>
            {/* Le code -10 % est annoncé « valable à l'exposition » : plus mis en avant après. */}
            {isExhibitionUpcoming() ? (
              <p className="mt-4 flex items-center justify-center gap-2 text-sm text-paper">
                <GiftIcon className="size-4 shrink-0 text-brand-text" />
                {t('product.gift')}
              </p>
            ) : null}
          </>
        </PreorderGate>
      )}

      <div className="mt-8 border-t border-ink-line pt-6">
        <p className="flex items-center gap-2 text-sm text-paper-dim">
          <CalendarIcon className="size-5 text-paper-faint" />
          {closed
            ? t('deadline.ended')
            : daysLeft === null
              ? t('deadline.noEnd', { count: BOOK_PRINT_RUN })
              : `${t('deadline.daysLeft', { count: daysLeft })} · ${t('deadline.until')}`}
        </p>
      </div>
    </div>
  );
}
