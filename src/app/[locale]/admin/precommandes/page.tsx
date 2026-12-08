import type { Metadata } from 'next';
import { AdminLoginForm, AdminNav } from '@/components/admin/AdminLoginForm';
import { isAdmin, isAdminConfigured } from '@/lib/admin/auth';
import { printCostCents } from '@/lib/admin/print-costs';
import { getStripeSummary } from '@/lib/admin/stripe-summary';
import { BOOK_PREORDER_STEPS, BOOK_PRINT_RUN, BOOK_STOCK_COUNT } from '@/lib/book-preorder/config';
import { EXHIBITION_SLOTS, formatSlot, slotsForDay } from '@/lib/exhibition/event';
import { estimateGuests, extraNamedPeople } from '@/lib/exhibition/guests';
import { formatPrice } from '@/lib/format';
import { createAdminClient } from '@/lib/supabase/admin';

// Espace privé de Tom : toujours à jour, jamais mis en cache ni indexé.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Précommandes — espace privé',
  robots: { index: false, follow: false },
};

type Pledge = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  status: string;
  quantity: number;
  amount_cents: number;
  extra_donation_cents: number;
  tier_slug_snapshot: string;
  tier_name_snapshot: string;
  is_donation: boolean;
  notes: string | null;
  expo_promo_code: string | null;
  expo_promo_redeemed_at: string | null;
  public_name: string | null;
  public_message: string | null;
  stripe_checkout_session_id: string;
  collected_by: string | null;
  created_at: string;
};

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

// Commandes de tirages payées (y compris en cours d'impression ou expédiées).
const SOLD_STATUSES = ['paid', 'in_production', 'shipped', 'delivered'] as const;

/** « 30 × 20 cm encadré » et « 20 × 30 cm encadré » sont le même format. */
function printFormat(label: string): { key: string; label: string; area: number; framed: boolean } {
  const match = label.match(/(\d+)\s*×\s*(\d+)/);
  const framed = /encadr/i.test(label);
  if (!match) return { key: label, label, area: 0, framed };
  const [small = 0, large = 0] = [Number(match[1]), Number(match[2])].sort((a, b) => a - b);
  const size = `${small} × ${large} cm`;
  return { key: `${size}|${framed}`, label: framed ? `${size} encadré` : size, area: small * large, framed };
}

const isOffline = (p: Pledge) => p.stripe_checkout_session_id.startsWith('hors-site-');

function delivery(p: Pledge): string {
  if (p.is_donation) return '—';
  if (isOffline(p)) return 'Hors site';
  if (p.notes?.includes('retrait')) return 'Retrait à l’expo';
  if (p.notes?.includes('Vinted')) return 'Envoi Vinted';
  return 'Non précisée';
}

export default async function AdminPreordersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await isAdmin())) {
    const { erreur } = await searchParams;
    return (
      <AdminLoginForm
        title="Précommandes du livre"
        next="/admin/precommandes"
        error={erreur === '1'}
        configured={isAdminConfigured()}
      />
    );
  }

  const supabase = createAdminClient();
  const [
    { data: pledgesData },
    { data: tiersData },
    { data: registrationsData },
    { data: ordersData },
    { data: itemsData },
    { count: waitlistCount },
    { data: expensesData },
  ] =
    await Promise.all([
    supabase
      .from('book_preorder_pledges')
      .select(
        'id,full_name,email,phone,status,quantity,amount_cents,extra_donation_cents,tier_slug_snapshot,tier_name_snapshot,is_donation,notes,expo_promo_code,expo_promo_redeemed_at,public_name,public_message,stripe_checkout_session_id,collected_by,created_at',
      )
      .order('created_at', { ascending: false }),
    supabase.from('book_preorder_tiers').select('slug,book_units,stock_limit,claimed_count,published,price_cents'),
    supabase.from('exhibition_registrations').select('first_name,email,message,visit_days,visit_slots'),
    supabase.from('orders').select('id,total_cents,shipping_cents,order_number,created_at,shipping_name,shipping_city,stripe_checkout_session_id,collected_by').in('status', [...SOLD_STATUSES]),
    supabase.from('order_items').select('order_id,photo_title,option_label,quantity,total_cents'),
    supabase.from('exhibition_waitlist').select('id', { count: 'exact', head: true }),
    supabase.from('admin_expenses').select('paid_by,label,amount_cents').order('position'),
  ]);

  const pledges = (pledgesData ?? []) as Pledge[];
  const tiers = tiersData ?? [];
  const unitsBySlug = new Map(tiers.map((t) => [t.slug, t.book_units]));
  const paid = pledges.filter((p) => p.status === 'paid');
  const orders = paid.filter((p) => !p.is_donation);
  const online = orders.filter((p) => !isOffline(p));
  const books = orders.reduce((sum, p) => sum + p.quantity * (unitsBySlug.get(p.tier_slug_snapshot) ?? 1), 0);
  const step = BOOK_PREORDER_STEPS.find((s) => books < s) ?? BOOK_PREORDER_STEPS.at(-1)!;
  const cashedOnline = paid.filter((p) => !isOffline(p)).reduce((sum, p) => sum + p.amount_cents, 0);
  const donations = paid.filter((p) => p.is_donation || p.extra_donation_cents > 0);
  const donationTotal = donations.reduce((sum, p) => sum + (p.is_donation ? p.amount_cents : p.extra_donation_cents), 0);
  const pickups = online.filter((p) => delivery(p) === 'Retrait à l’expo').length;
  const vinted = online.filter((p) => delivery(p) === 'Envoi Vinted').length;
  const earlyBird = tiers.find((t) => t.slug === 'early-bird');

  // Exposition : une inscription en double (même e-mail, même prénom) ne compte qu'une fois.
  const registrations = [
    ...new Map(
      (registrationsData ?? []).map((r) => [`${r.email.trim().toLowerCase()}|${r.first_name.trim().toLowerCase()}`, r]),
    ).values(),
  ];
  const registered = registrations.reduce((sum, r) => sum + 1 + extraNamedPeople(r.first_name), 0);
  const guests = registrations.reduce((sum, r) => sum + estimateGuests(r.message), 0);
  const byDay = (day: string) => registrations.filter((r) => r.visit_days?.includes(day)).length;
  const withoutDay = registrations.filter((r) => !r.visit_days?.length).length;

  // Sur téléphone, « Total attendu » et « Jours choisis » prennent toute la largeur.
  const expoStats = [
    { label: 'Total attendu', value: String(registered + guests), detail: 'inscrits et invités', wide: true },
    { label: 'Inscrits à l’expo', value: String(registered), detail: `${registrations.length} formulaires` },
    { label: 'Invités en plus', value: `+${guests}`, detail: 'annoncés dans les messages (estimation basse)' },
    {
      label: 'Jours choisis',
      value: `${byDay('2026-11-27')} · ${byDay('2026-11-28')} · ${byDay('2026-11-29')}`,
      detail: `ven. · sam. · dim. — ${withoutDay} inscrits sans jour (avant le 10/10)`,
      wide: true,
    },
  ];

  // Créneaux du week-end : inscriptions et personnes (accompagnants compris).
  const people = (r: (typeof registrations)[number]) => 1 + extraNamedPeople(r.first_name) + estimateGuests(r.message);
  const slotDays = [...new Set(EXHIBITION_SLOTS.map((slot) => slot.day))];
  const slotTable = slotDays.map((day) => {
    const onDay = registrations.filter((r) => r.visit_days?.includes(day));
    const rows = slotsForDay(day).map((slot) => {
      const inSlot = onDay.filter((r) => r.visit_slots?.includes(slot.id));
      return { label: formatSlot(slot, 'fr'), forms: inSlot.length, people: inSlot.reduce((sum, r) => sum + people(r), 0) };
    });
    const without = onDay.filter((r) => !r.visit_slots?.some((id) => id.startsWith(day)));
    return {
      day,
      title: day === '2026-11-28' ? 'Samedi 28' : 'Dimanche 29',
      rows,
      without: { forms: without.length, people: without.reduce((sum, r) => sum + people(r), 0) },
    };
  });

  // Tirages vendus : par format (orientation ignorée) et par photo.
  const soldOrders = ordersData ?? [];
  const soldIds = new Set(soldOrders.map((o) => o.id));
  const soldItems = (itemsData ?? []).filter((item) => soldIds.has(item.order_id));
  const printsSold = soldItems.reduce((sum, item) => sum + item.quantity, 0);
  const printsCashed = soldOrders.reduce((sum, o) => sum + o.total_cents, 0);
  const formatRows = [
    ...soldItems
      .reduce((map, item) => {
        const format = printFormat(item.option_label);
        const row = map.get(format.key) ?? { ...format, quantity: 0, cents: 0 };
        row.quantity += item.quantity;
        row.cents += item.total_cents ?? 0;
        return map.set(format.key, row);
      }, new Map<string, ReturnType<typeof printFormat> & { quantity: number; cents: number }>())
      .values(),
  ].sort((a, b) => a.area - b.area || Number(a.framed) - Number(b.framed));
  // Une ligne par tirage commandé : la photo et son format exact (orientation
  // comprise), de quoi passer la commande chez l'imprimeur.
  const ordersById = new Map(soldOrders.map((o) => [o.id, o]));
  const toOrderRows = soldItems
    .map((item) => ({ item, order: ordersById.get(item.order_id)! }))
    .sort((a, b) => b.order.created_at.localeCompare(a.order.created_at));
  // Tirages : en ligne (Stripe) ou vendus de la main à la main (commande « hors-site-… »).
  const offlineOrderIds = new Set(
    soldOrders.filter((o) => o.stripe_checkout_session_id?.startsWith('hors-site-')).map((o) => o.id),
  );
  const printStats = [
    { label: 'Tirages vendus', value: String(printsSold), detail: `${formatRows.length} format${formatRows.length > 1 ? 's' : ''} différent${formatRows.length > 1 ? 's' : ''}` },
    {
      label: 'Commandes',
      value: String(soldOrders.length),
      detail: offlineOrderIds.size ? `dont ${offlineOrderIds.size} hors site` : 'payées sur le site',
    },
    { label: 'Encaissé', value: formatPrice(printsCashed), detail: 'livraison comprise' },
  ];

  // Chiffre d'affaires : tout ce qui a été encaissé, article par article. Le
  // coût d'impression n'est connu que pour les tirages (devis Processus) : on
  // en déduit ce qu'ils rapportent réellement. Frais Stripe non déduits.
  const unitsOf = (p: Pledge) => p.quantity * (unitsBySlug.get(p.tier_slug_snapshot) ?? 1);
  const bookSales = orders.filter((p) => (unitsBySlug.get(p.tier_slug_snapshot) ?? 1) > 0);
  const net = (p: Pledge) => p.amount_cents - p.extra_donation_cents;
  const sumOf = (list: Pledge[]) => ({
    quantity: list.reduce((sum, p) => sum + unitsOf(p), 0),
    cents: list.reduce((sum, p) => sum + net(p), 0),
  });
  const booksOnline = sumOf(bookSales.filter((p) => !isOffline(p)));
  const booksCash = sumOf(bookSales.filter(isOffline));
  // Stock : compté à la main, puis diminué des livres vendus depuis le comptage.
  const soldSinceCount = bookSales
    .filter((p) => new Date(p.created_at) > new Date(BOOK_STOCK_COUNT.countedAt))
    .reduce((sum, p) => sum + unitsOf(p), 0);
  const stockNow = BOOK_STOCK_COUNT.remaining - soldSinceCount;
  const vintedBooks = bookSales
    .filter((p) => !isOffline(p) && delivery(p) === 'Envoi Vinted')
    .reduce((sum, p) => sum + unitsOf(p), 0);
  const posterSales = orders.filter((p) => p.tier_slug_snapshot === 'affiche-expo');
  const posters = {
    quantity: posterSales.reduce((sum, p) => sum + p.quantity, 0),
    cents: posterSales.reduce((sum, p) => sum + net(p), 0),
  };
  const printSummary = (items: typeof soldItems) => {
    const missing = new Set<string>();
    const cost = items.reduce((sum, item) => {
      const unit = printCostCents(item.option_label);
      if (unit === null) {
        missing.add(printFormat(item.option_label).label);
        return sum;
      }
      return sum + unit * item.quantity;
    }, 0);
    return {
      quantity: items.reduce((sum, item) => sum + item.quantity, 0),
      cents: items.reduce((sum, item) => sum + (item.total_cents ?? 0), 0),
      cost,
      missing: missing.size ? [...missing].join(', ') : undefined,
    };
  };
  const printsOnline = printSummary(soldItems.filter((item) => !offlineOrderIds.has(item.order_id)));
  const printsOffline = printSummary(soldItems.filter((item) => offlineOrderIds.has(item.order_id)));
  const shippingRevenue = soldOrders.reduce((sum, o) => sum + (o.shipping_cents ?? 0), 0);
  const revenueRows: { label: string; detail: string; quantity: number | null; cents: number; cost?: number; missing?: string }[] = [
    { label: 'Livres vendus en ligne', detail: 'payés par carte sur le site', ...booksOnline },
    { label: 'Livres vendus hors site', detail: 'de la main à la main (espèces à l’expo, ventes directes)', ...booksCash },
    { label: 'Affiches de l’exposition', detail: 'payées en ligne', ...posters },
    { label: 'Tirages photo vendus en ligne', detail: 'prix des tirages, hors frais de port', ...printsOnline },
    ...(printsOffline.quantity
      ? [{ label: 'Tirages photo hors site', detail: 'vendus de la main à la main', ...printsOffline }]
      : []),
    { label: 'Frais de port des tirages', detail: 'payés par les clients', quantity: null, cents: shippingRevenue },
    { label: 'Dons', detail: 'ajoutés au paiement, ou dons seuls', quantity: null, cents: donationTotal },
  ];
  const revenueTotal = revenueRows.reduce((sum, row) => sum + row.cents, 0);
  const stripeSummary = await getStripeSummary();

  // Résultat : encaissé, moins frais Stripe, impression des tirages vendus et
  // dépenses du livre et de l'expo (saisies en base, table admin_expenses).
  const expenses = expensesData ?? [];
  const expensesByPerson = [
    ...expenses
      .reduce((map, e) => map.set(e.paid_by, [...(map.get(e.paid_by) ?? []), e]), new Map<string, typeof expenses>())
      .entries(),
  ];
  const expensesTotal = expenses.reduce((sum, e) => sum + e.amount_cents, 0);
  const printCostsTotal = printsOnline.cost + printsOffline.cost;
  const stripeFees = stripeSummary?.feesCents ?? 0;
  const result = revenueTotal - stripeFees - printCostsTotal - expensesTotal;

  // Partage Charlotte / Tom (décidé le 08/12/2026) : chacun récupère ses
  // dépenses, puis le bénéfice est coupé en deux. Tom encaisse tout (Stripe,
  // espèces, ventes directes) sauf les ventes marquées collected_by =
  // 'Charlotte', et paie l'impression des tirages. Les frais Stripe sont
  // prélevés avant le virement sur son compte.
  const PARTNER = 'Charlotte';
  const partnerPledges = paid.filter((p) => p.collected_by === PARTNER);
  const partnerOrders = soldOrders.filter((o) => o.collected_by === PARTNER);
  const partnerSales = [
    ...partnerOrders.flatMap((o) =>
      soldItems.filter((item) => item.order_id === o.id).map((item) => `« ${item.photo_title} »`),
    ),
    ...partnerPledges.map((p) => `${unitsOf(p) || p.quantity} × ${p.tier_name_snapshot}`),
  ];
  const partnerCollected =
    partnerPledges.reduce((sum, p) => sum + p.amount_cents, 0) + partnerOrders.reduce((sum, o) => sum + o.total_cents, 0);
  const partnerExpenses = expenses.filter((e) => e.paid_by === PARTNER).reduce((sum, e) => sum + e.amount_cents, 0);
  const tomExpenses = expensesTotal - partnerExpenses;
  const tomCollected = revenueTotal - partnerCollected - stripeFees;
  const partnerShare = Math.round(result / 2);
  // > 0 : Tom vire à Charlotte ; < 0 : Charlotte vire à Tom.
  const transfer = partnerExpenses + partnerShare - partnerCollected;
  const tomShare = tomCollected - tomExpenses - printCostsTotal - transfer;
  const signed = (cents: number) => `${cents < 0 ? '− ' : '+ '}${formatPrice(Math.abs(cents))}`;
  const shareTables = [
    {
      person: PARTNER,
      rows: [
        { label: 'A encaissé', detail: partnerSales.join(', ') || 'aucune vente', cents: partnerCollected },
        { label: 'Dépenses qu’elle a payées', cents: -partnerExpenses },
        { label: transfer >= 0 ? 'Virement reçu de Tom' : 'Virement à Tom', cents: transfer },
      ],
      share: partnerShare,
    },
    {
      person: 'Tom',
      rows: [
        { label: 'A encaissé', detail: 'tout le reste, frais Stripe déduits', cents: tomCollected },
        { label: 'Dépenses qu’il a payées', cents: -tomExpenses },
        { label: 'Impression des tirages vendus', cents: -printCostsTotal },
        { label: transfer >= 0 ? `Virement à ${PARTNER}` : `Virement reçu de ${PARTNER}`, cents: -transfer },
      ],
      share: tomShare,
    },
  ];
  const bookPrice = tiers.find((t) => t.slug === 'livre')?.price_cents ?? 0;

  const stats = [
    { label: 'Livres précommandés', value: String(books), detail: `objectif en cours : ${step}` },
    { label: 'Commandes', value: String(orders.length), detail: `${online.length} en ligne · ${orders.length - online.length} hors site` },
    { label: 'Encaissé en ligne', value: formatPrice(cashedOnline), detail: 'via Stripe, dons compris' },
    { label: 'Dons', value: formatPrice(donationTotal), detail: `${donations.length} don${donations.length > 1 ? 's' : ''}` },
    {
      label: 'Early bird',
      value: earlyBird?.stock_limit ? `${earlyBird.claimed_count} / ${earlyBird.stock_limit}` : '—',
      detail: earlyBird?.stock_limit && earlyBird.claimed_count >= earlyBird.stock_limit ? 'épuisé' : 'vendus',
    },
    { label: 'Livraison (en ligne)', value: `${pickups} · ${vinted}`, detail: 'retraits à l’expo · envois Vinted' },
  ];

  return (
    <div className="pt-28 pb-28 sm:pt-36">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <AdminNav current="precommandes" />
            <h1 className="mt-3 font-display text-4xl font-light sm:text-5xl">Précommandes du livre</h1>
          </div>
          <form action="/api/admin/logout" method="post">
            <button type="submit" className="min-h-11 text-xs text-paper-dim underline underline-offset-4 hover:text-paper">
              Se déconnecter
            </button>
          </form>
        </div>

        <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden border border-ink-line bg-ink-line lg:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="bg-ink-soft p-5">
              <dt className="text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">{s.label}</dt>
              <dd className="mt-2 font-display text-3xl font-light tabular-nums sm:text-4xl">{s.value}</dd>
              <dd className="mt-1 text-xs text-paper-dim">{s.detail}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Chiffre d’affaires</h2>
          <p className="mt-2 text-sm text-paper-dim">Tout ce qui a été encaissé, TTC, puis le total une fois les frais Stripe déduits.</p>
          <div className="mt-6 overflow-x-auto border border-ink-line">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-ink-line bg-ink-soft text-[0.6875rem] tracking-[0.12em] text-paper-faint uppercase">
                  <th scope="col" className="px-4 py-3 text-left font-normal">Vente</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Quantité</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Encaissé</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Coût d’impression</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal">Gagné</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-line tabular-nums">
                {revenueRows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-4 py-3 text-left font-normal">
                      <span className="block text-paper">{row.label}</span>
                      <span className="block text-xs text-paper-faint">{row.detail}</span>
                    </th>
                    <td className="px-4 py-3 text-right text-paper">{row.quantity ?? '—'}</td>
                    <td className="px-4 py-3 text-right text-paper">{formatPrice(row.cents)}</td>
                    <td className="px-4 py-3 text-right text-paper-dim">
                      {row.cost === undefined ? '—' : `− ${formatPrice(row.cost)}`}
                      {row.missing ? <span className="block text-xs text-brand-text">prix manquant : {row.missing}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-paper">
                      {row.cost === undefined ? '—' : formatPrice(row.cents - row.cost)}
                      {row.missing ? <span className="block text-xs font-normal text-brand-text">provisoire</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-paper-faint bg-ink-soft">
                  <th scope="row" className="px-4 py-4 text-left font-medium text-paper">Total encaissé</th>
                  <td />
                  <td className="px-4 py-4 text-right font-display text-2xl font-light text-paper tabular-nums">
                    {formatPrice(revenueTotal)}
                  </td>
                  <td colSpan={2} />
                </tr>
                {stripeSummary ? (
                  <>
                    <tr className="border-t border-ink-line">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="block text-paper">Frais Stripe</span>
                        <span className="block text-xs text-paper-faint">prélevés sur les paiements par carte</span>
                      </th>
                      <td />
                      <td className="px-4 py-3 text-right text-paper tabular-nums">− {formatPrice(stripeSummary.feesCents)}</td>
                      <td colSpan={2} />
                    </tr>
                    <tr className="border-t-2 border-paper-faint bg-ink-soft">
                      <th scope="row" className="px-4 py-4 text-left font-medium text-paper">Total après frais Stripe</th>
                      <td />
                      <td className="px-4 py-4 text-right font-display text-2xl font-light text-paper tabular-nums">
                        {formatPrice(revenueTotal - stripeSummary.feesCents)}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </>
                ) : null}
              </tfoot>
            </table>
          </div>
          {stripeSummary ? (
            <p className="mt-4 text-sm text-paper-dim">
              Stripe : <span className="text-paper tabular-nums">{formatPrice(stripeSummary.paidOutCents)}</span> déjà virés
              sur ton compte bancaire, <span className="text-paper tabular-nums">{formatPrice(stripeSummary.balanceCents)}</span>{' '}
              encore sur Stripe (à venir).
            </p>
          ) : (
            <p className="mt-4 text-sm text-paper-dim">Frais Stripe indisponibles pour le moment (Stripe ne répond pas).</p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-paper-faint">
            Coût d’un tirage : devis Processus n° 115299 du 14/10/2026, remise de 15 % et TVA comprises (20 × 30 : 17,34 € ·
            40 × 60 : 42,84 € · 60 × 60 : 83,64 € · 80 × 80 : 110,16 €). Absents du devis, estimés d’après le 80 × 80 au
            prorata de la surface : 40 × 40 : 27,54 € · 60 × 90 : 92,95 €.
          </p>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Dépenses et résultat</h2>
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="space-y-6">
              {expensesByPerson.map(([person, list]) => (
                <table key={person} className="w-full text-sm">
                  <caption className="pb-2 text-left text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">
                    Payé par {person}
                  </caption>
                  <tbody className="divide-y divide-ink-line tabular-nums">
                    {list.map((e, index) => (
                      <tr key={`${e.label}-${index}`}>
                        <th scope="row" className="py-2 text-left font-normal text-paper-dim">{e.label}</th>
                        <td className="py-2 text-right text-paper">{formatPrice(e.amount_cents)}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-paper-faint">
                      <th scope="row" className="py-2 text-left font-medium text-paper">Total {person}</th>
                      <td className="py-2 text-right font-medium text-paper">
                        {formatPrice(list.reduce((sum, e) => sum + e.amount_cents, 0))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ))}
            </div>

            <div>
              <table className="w-full text-sm">
                <caption className="pb-2 text-left text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">
                  Le compte
                </caption>
                <tbody className="divide-y divide-ink-line tabular-nums">
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-normal text-paper-dim">Total encaissé</th>
                    <td className="py-2.5 text-right text-paper">{formatPrice(revenueTotal)}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-normal text-paper-dim">Frais Stripe</th>
                    <td className="py-2.5 text-right text-paper">{stripeSummary ? `− ${formatPrice(stripeFees)}` : 'indisponibles'}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-normal text-paper-dim">Impression des tirages vendus</th>
                    <td className="py-2.5 text-right text-paper">− {formatPrice(printCostsTotal)}</td>
                  </tr>
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-normal text-paper-dim">Dépenses du livre et de l’expo</th>
                    <td className="py-2.5 text-right text-paper">− {formatPrice(expensesTotal)}</td>
                  </tr>
                  <tr className="border-t-2 border-paper-faint">
                    <th scope="row" className="py-3 text-left font-medium text-paper">Résultat aujourd’hui</th>
                    <td className={`py-3 text-right font-display text-3xl font-light ${result < 0 ? 'text-brand-text' : 'text-paper'}`}>
                      {result < 0 ? '− ' : ''}
                      {formatPrice(Math.abs(result))}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-4 border border-ink-line bg-ink-soft px-4 py-3 text-sm leading-relaxed text-paper-dim">
                Il reste <span className="text-paper tabular-nums">{stockNow}</span> livres en stock, soit{' '}
                <span className="text-paper tabular-nums">{formatPrice(stockNow * bookPrice)}</span> de ventes possibles à{' '}
                {formatPrice(bookPrice)}.
                {result < 0 && stockNow * bookPrice > -result ? (
                  <>
                    {' '}Il suffit d’en vendre environ{' '}
                    <span className="text-paper tabular-nums">{Math.ceil(-result / bookPrice)}</span> pour rentrer dans les frais.
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Partage {PARTNER} / Tom</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-paper-dim">
            Chacun récupère d’abord ses dépenses, puis le bénéfice est partagé à parts égales. Tom encaisse les ventes
            (Stripe, espèces, ventes directes) sauf celles encaissées par {PARTNER}, et paie l’impression des tirages.
          </p>

          <div className="mt-6 border border-ink-line bg-ink-soft p-5 sm:p-6">
            <p className="text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">À virer aujourd’hui</p>
            <p className="mt-2 font-display text-4xl font-light tabular-nums sm:text-5xl">{formatPrice(Math.abs(transfer))}</p>
            <p className="mt-2 text-sm text-paper-dim">
              {transfer === 0
                ? 'Rien à virer : les comptes sont équilibrés.'
                : transfer > 0
                  ? `De Tom à ${PARTNER}.`
                  : `De ${PARTNER} à Tom.`}
              {stripeSummary ? null : ' Provisoire : frais Stripe indisponibles, non déduits.'}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
            {shareTables.map((t) => (
              <table key={t.person} className="w-full text-sm">
                <caption className="pb-2 text-left text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">
                  {t.person}
                </caption>
                <tbody className="divide-y divide-ink-line tabular-nums">
                  {t.rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row" className="py-2.5 pr-4 text-left font-normal text-paper-dim">
                        {row.label}
                        {'detail' in row && row.detail ? (
                          <span className="block text-xs text-paper-faint">{row.detail}</span>
                        ) : null}
                      </th>
                      <td className="py-2.5 text-right align-top whitespace-nowrap text-paper">{signed(row.cents)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-paper-faint">
                    <th scope="row" className="py-3 text-left font-medium text-paper">Sa moitié du bénéfice</th>
                    <td className="py-3 text-right font-display text-2xl font-light whitespace-nowrap text-paper">
                      {t.share < 0 ? '− ' : ''}
                      {formatPrice(Math.abs(t.share))}
                    </td>
                  </tr>
                </tbody>
              </table>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-paper-faint">
            Une vente encaissée par {PARTNER} se marque en base (colonne « collected_by » de la commande). Les ventes
            pas encore payées (devis, livres en stock) ne comptent qu’une fois encaissées.
          </p>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Stock de livres</h2>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-ink-line bg-ink-line lg:grid-cols-4">
            {[
              { label: 'Imprimés', value: String(BOOK_PRINT_RUN), detail: 'tirage total' },
              {
                label: `Comptés le ${new Date(BOOK_STOCK_COUNT.countedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}`,
                value: String(BOOK_STOCK_COUNT.remaining),
                detail: 'livres restants, comptés à la main',
              },
              { label: 'Vendus depuis', value: String(soldSinceCount), detail: 'en ligne ou en espèces' },
              { label: 'Stock actuel', value: String(stockNow), detail: `dont ${vintedBooks} commandés en envoi Vinted` },
            ].map((s) => (
              <div key={s.label} className="bg-ink-soft p-5">
                <dt className="text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">{s.label}</dt>
                <dd className="mt-2 font-display text-3xl font-light tabular-nums sm:text-4xl">{s.value}</dd>
                <dd className="mt-1 text-xs text-paper-dim">{s.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Tirages vendus</h2>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-ink-line bg-ink-line lg:grid-cols-3">
            {printStats.map((s, i) => (
              <div key={s.label} className={`bg-ink-soft p-5 ${i === 0 ? 'col-span-2 lg:col-span-1' : ''}`}>
                <dt className="text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">{s.label}</dt>
                <dd className="mt-2 font-display text-3xl font-light tabular-nums sm:text-4xl">{s.value}</dd>
                <dd className="mt-1 text-xs text-paper-dim">{s.detail}</dd>
              </div>
            ))}
          </dl>
          {printsSold === 0 ? (
            <p className="mt-4 text-sm text-paper-dim">Aucun tirage vendu pour l’instant.</p>
          ) : (
            <div className="mt-8 space-y-10">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[36rem] text-sm">
                  <caption className="pb-3 text-left font-display text-xl font-light">À commander</caption>
                  <thead>
                    <tr className="border-b border-ink-line text-[0.6875rem] tracking-[0.12em] text-paper-faint uppercase">
                      <th scope="col" className="py-2 pr-4 text-left font-normal">Photo</th>
                      <th scope="col" className="py-2 pr-4 text-left font-normal">Dimensions</th>
                      <th scope="col" className="py-2 pr-4 text-right font-normal">Qté</th>
                      <th scope="col" className="py-2 pr-4 text-left font-normal">Client</th>
                      <th scope="col" className="py-2 text-left font-normal">Commande</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-line">
                    {toOrderRows.map(({ item, order }, index) => (
                      <tr key={`${order.id}-${index}`}>
                        <th scope="row" className="py-2.5 pr-4 text-left font-medium text-paper">{item.photo_title}</th>
                        <td className="py-2.5 pr-4 whitespace-nowrap text-paper tabular-nums">{item.option_label}</td>
                        <td className="py-2.5 pr-4 text-right text-paper tabular-nums">{item.quantity}</td>
                        <td className="py-2.5 pr-4 text-paper-dim">
                          {[order.shipping_name, order.shipping_city].filter(Boolean).join(', ') || '—'}
                        </td>
                        <td className="py-2.5 whitespace-nowrap text-paper-dim tabular-nums">
                          {order.order_number} · {new Date(order.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <table className="w-full max-w-md text-sm">
                <caption className="pb-3 text-left font-display text-xl font-light">Par format</caption>
                <thead>
                  <tr className="border-b border-ink-line text-[0.6875rem] tracking-[0.12em] text-paper-faint uppercase">
                    <th scope="col" className="py-2 text-left font-normal">Format</th>
                    <th scope="col" className="py-2 text-right font-normal">Tirages</th>
                    <th scope="col" className="py-2 text-right font-normal">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-line tabular-nums">
                  {formatRows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row" className="py-2.5 text-left font-normal text-paper">{row.label}</th>
                      <td className="py-2.5 text-right text-paper">{row.quantity}</td>
                      <td className="py-2.5 text-right text-paper-dim">{formatPrice(row.cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

            </div>
          )}
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Exposition</h2>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-ink-line bg-ink-line lg:grid-cols-4">
            {expoStats.map((s) => (
              <div key={s.label} className={`bg-ink-soft p-5 ${s.wide ? 'col-span-2 lg:col-span-1' : ''}`}>
                <dt className="text-[0.6875rem] tracking-[0.14em] text-paper-faint uppercase">{s.label}</dt>
                <dd className="mt-2 font-display text-3xl font-light tabular-nums sm:text-4xl">{s.value}</dd>
                <dd className="mt-1 text-xs text-paper-dim">{s.detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-paper-dim">
            Prochaine exposition :{' '}
            <span className="text-paper tabular-nums">{waitlistCount ?? 0}</span>{' '}
            {(waitlistCount ?? 0) > 1 ? 'personnes à prévenir' : 'personne à prévenir'} (laissé leur e-mail sur la page de l’exposition).
          </p>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Créneaux du week-end</h2>
          <p className="mt-2 text-xs text-paper-dim">Personnes = inscrits + accompagnants annoncés (estimation basse).</p>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">
            {slotTable.map((day) => (
              <table key={day.day} className="w-full text-sm">
                <caption className="pb-3 text-left font-display text-xl font-light">{day.title}</caption>
                <thead>
                  <tr className="border-b border-ink-line text-[0.6875rem] tracking-[0.12em] text-paper-faint uppercase">
                    <th scope="col" className="py-2 text-left font-normal">Créneau</th>
                    <th scope="col" className="py-2 text-right font-normal">Inscriptions</th>
                    <th scope="col" className="py-2 text-right font-normal">Personnes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-line tabular-nums">
                  {day.rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row" className="py-2.5 text-left font-normal text-paper">{row.label}</th>
                      <td className="py-2.5 text-right text-paper-dim">{row.forms}</td>
                      <td className="py-2.5 text-right text-paper">{row.people}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="py-2.5 text-left font-normal text-paper-dim italic">Pas encore de créneau</th>
                    <td className="py-2.5 text-right text-paper-dim">{day.without.forms}</td>
                    <td className="py-2.5 text-right text-paper-dim">{day.without.people}</td>
                  </tr>
                </tbody>
              </table>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Commandes ({orders.length})</h2>
          <div className="mt-6 hidden grid-cols-[6.5rem_1.6fr_1.2fr_6rem_7.5rem_7rem] gap-4 border-b border-ink-line pb-3 text-[0.6875rem] tracking-[0.12em] text-paper-faint uppercase lg:grid">
            <span>Date</span>
            <span>Client</span>
            <span>Formule</span>
            <span className="text-right">Montant</span>
            <span>Livraison</span>
            <span>Code expo</span>
          </div>
          <ul className="divide-y divide-ink-line border-y border-ink-line lg:border-t-0">
            {pledges
              .filter((p) => !p.is_donation)
              .map((p) => (
                <li
                  key={p.id}
                  className="grid grid-cols-2 gap-x-4 gap-y-2 py-4 text-sm lg:grid-cols-[6.5rem_1.6fr_1.2fr_6rem_7.5rem_7rem] lg:items-start"
                >
                  <span className="text-paper-dim tabular-nums">{dateFormat.format(new Date(p.created_at))}</span>
                  <span className="order-first col-span-2 min-w-0 lg:order-none lg:col-span-1">
                    <span className="block truncate text-paper">{isOffline(p) ? 'Précommande hors site' : p.full_name || '—'}</span>
                    {isOffline(p) ? null : (
                      <span className="block truncate text-xs text-paper-dim">
                        <a href={`mailto:${p.email}`} className="hover:text-paper hover:underline">
                          {p.email}
                        </a>
                        {p.phone ? (
                          <>
                            {' · '}
                            <a href={`tel:${p.phone}`} className="hover:text-paper hover:underline">
                              {p.phone}
                            </a>
                          </>
                        ) : null}
                      </span>
                    )}
                    {p.public_message ? (
                      <span className="mt-1 block text-xs text-paper-faint italic">« {p.public_message} »</span>
                    ) : null}
                  </span>
                  <span translate="no" className="text-paper">
                    {p.tier_name_snapshot}
                    {p.quantity > 1 ? ` × ${p.quantity}` : ''}
                    {p.status !== 'paid' ? (
                      <span className="ml-2 bg-brand/25 px-1.5 py-0.5 text-[0.625rem] text-paper uppercase">{p.status}</span>
                    ) : null}
                  </span>
                  <span className="text-right text-paper tabular-nums lg:text-right">
                    {formatPrice(p.amount_cents)}
                    {p.extra_donation_cents > 0 ? (
                      <span className="block text-xs text-brand-text">dont don {formatPrice(p.extra_donation_cents)}</span>
                    ) : null}
                  </span>
                  <span className="text-paper-dim">{delivery(p)}</span>
                  <span className="text-xs text-paper-dim tabular-nums">
                    {p.expo_promo_code ?? '—'}
                    {p.expo_promo_redeemed_at ? <span className="block text-paper-faint">utilisé</span> : null}
                  </span>
                </li>
              ))}
          </ul>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-light sm:text-3xl">Dons ({donations.length})</h2>
          {donations.length === 0 ? (
            <p className="mt-4 text-sm text-paper-dim">Aucun don pour l’instant.</p>
          ) : (
            <ul className="mt-6 divide-y divide-ink-line border-y border-ink-line">
              {donations.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-sm">
                  <span className="min-w-0">
                    <span className="text-paper">{p.full_name || p.public_name || 'Anonyme'}</span>
                    <span className="ml-2 text-xs text-paper-dim">
                      {p.is_donation ? 'don seul' : `avec « ${p.tier_name_snapshot} »`} · {dateFormat.format(new Date(p.created_at))}
                    </span>
                  </span>
                  <span className="font-display text-xl tabular-nums">
                    {formatPrice(p.is_donation ? p.amount_cents : p.extra_donation_cents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
