import { getTranslations } from 'next-intl/server';
import { NextResponse } from 'next/server';
import { isPreorderClosed } from '@/lib/book-preorder/config';
import { getPublishedTiers } from '@/lib/book-preorder/queries';
import { isExhibitionUpcoming } from '@/lib/exhibition/event';
import { isCheckoutEnabled, publicEnv } from '@/lib/env';
import { getStripe } from '@/lib/stripe/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Achat direct du livre (39 €) : ouvre tout de suite la page de paiement
 * Stripe, sans formulaire. Sert au bouton « Acheter le livre » de la page du
 * livre et au QR code imprimé (www.tominafrica.com/api/livre/acheter).
 *
 *   ?lang=en      → paiement et retour en anglais
 *   ?quantite=2   → plusieurs exemplaires (1 à 10)
 *
 * Mêmes métadonnées que /api/book-preorder/checkout : le webhook Stripe
 * enregistre l'achat comme les autres commandes du livre.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.searchParams.get('lang') === 'en' ? 'en' : 'fr';
  const localePath = locale === 'en' ? '/en' : '';
  const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL;
  const bookPage = `${siteUrl}${localePath}/precommande-livre`;
  const quantity = Math.min(10, Math.max(1, Math.floor(Number(url.searchParams.get('quantite')) || 1)));

  if (!isCheckoutEnabled() || isPreorderClosed()) {
    return NextResponse.redirect(bookPage, 303);
  }

  try {
    const tier = (await getPublishedTiers()).find((t) => t.slug === 'livre');
    if (!tier || (tier.stock_limit !== null && tier.claimed_count + quantity > tier.stock_limit)) {
      return NextResponse.redirect(bookPage, 303);
    }

    const t = await getTranslations({ locale, namespace: 'bookPreorderCheckout' });
    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity,
          price_data: {
            currency: 'eur',
            unit_amount: tier.price_cents,
            product_data: {
              name: tier.name,
              description: tier.description ?? undefined,
              metadata: { tier_slug: tier.slug },
            },
          },
        },
      ],
      locale,
      billing_address_collection: 'required',
      phone_number_collection: { enabled: true },
      custom_fields: [
        {
          key: 'livraison',
          label: { type: 'custom', custom: t('deliveryFieldLabel') },
          type: 'dropdown',
          dropdown: {
            options: [
              ...(isExhibitionUpcoming() ? [{ label: t('deliveryPickup'), value: 'retraitexposition' }] : []),
              { label: t('deliveryVinted'), value: 'envoivinted' },
            ],
          },
        },
      ],
      success_url: `${siteUrl}${localePath}/precommande-livre/succes?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: bookPage,
      metadata: {
        type: 'book_preorder',
        tierId: tier.id,
        tierSlug: tier.slug,
        quantity: String(quantity),
        isDonation: 'false',
      },
    });

    if (!session.url) throw new Error('Stripe n’a pas renvoyé d’URL de paiement.');
    return NextResponse.redirect(session.url, 303);
  } catch (error) {
    console.error('[livre/acheter] création de session impossible', error);
    return NextResponse.redirect(bookPage, 303);
  }
}
