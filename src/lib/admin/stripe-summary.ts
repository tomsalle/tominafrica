import 'server-only';

import { isCheckoutEnabled } from '@/lib/env';
import { getStripe } from '@/lib/stripe/server';

export type StripeSummary = {
  /** Frais Stripe prélevés : frais sur chaque paiement + frais additionnels. */
  feesCents: number;
  /** Encore sur le compte Stripe (disponible + en attente), pas encore viré à la banque. */
  balanceCents: number;
  /** Déjà viré sur le compte bancaire. */
  paidOutCents: number;
};

/**
 * Résumé du compte Stripe pour l'espace privé, lu en direct depuis l'API
 * (mêmes chiffres que le « Rapport de solde » du tableau de bord Stripe).
 * null si Stripe n'est pas configuré ou ne répond pas : la page s'affiche
 * quand même.
 */
export async function getStripeSummary(): Promise<StripeSummary | null> {
  if (!isCheckoutEnabled()) return null;
  try {
    const stripe = getStripe();
    let feesCents = 0;
    let paidOutCents = 0;
    for await (const transaction of stripe.balanceTransactions.list({ limit: 100 })) {
      if (transaction.type === 'payout') {
        paidOutCents += -transaction.amount;
        continue;
      }
      feesCents += transaction.fee;
      // « Additional Stripe fees » : prélevés à part, montant négatif.
      if (transaction.type === 'stripe_fee') feesCents += -transaction.amount;
    }
    const balance = await stripe.balance.retrieve();
    const balanceCents = [...balance.available, ...balance.pending]
      .filter((entry) => entry.currency === 'eur')
      .reduce((sum, entry) => sum + entry.amount, 0);
    return { feesCents, balanceCents, paidOutCents };
  } catch (error) {
    console.error('[admin] résumé Stripe impossible', error);
    return null;
  }
}
