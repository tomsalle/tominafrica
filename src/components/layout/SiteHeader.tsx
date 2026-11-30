'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { openCart, useCartHydrated, useCartItems } from '@/lib/cart/store';
import { cartCount } from '@/lib/cart/types';
import { isPreorderClosed } from '@/lib/book-preorder/config';
import { EXHIBITION_PATH, isExhibitionUpcoming } from '@/lib/exhibition/event';

export function SiteHeader() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const locale = useLocale();
  const items = useCartItems();
  const hydrated = useCartHydrated();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const count = cartCount(items);

  // Mis en avant (point rouge) : l'exposition jusqu'à sa date de fin, puis le
  // livre tant qu'il est en vente. Une fois passée, l'exposition reste dans le
  // menu (page de remerciement), sans mise en avant.
  const exhibitionUpcoming = isExhibitionUpcoming();
  const preorderOpen = !isPreorderClosed();
  const NAV: { href: string; label: string; highlight: boolean; badge?: string }[] = [
    { href: '/series/1-mere-1-fils-1-reve', label: t('gallery'), highlight: false },
    { href: '/notre-aventure', label: t('adventure'), highlight: false },
    {
      href: '/precommande-livre',
      label: t('book'),
      highlight: preorderOpen && !exhibitionUpcoming,
      badge: preorderOpen ? t('bookBadge') : undefined,
    },
    // Avant la fin : mise en avant avec ses dates. Après : la page de
    // remerciement reste dans le menu, sans point rouge.
    {
      href: EXHIBITION_PATH,
      label: t('exhibition'),
      highlight: exhibitionUpcoming,
      badge: exhibitionUpcoming ? t('exhibitionDates') : undefined,
    },
    { href: '/videos', label: t('videos'), highlight: false },
  ];

  // Le header est transparent sur les grandes images, puis se solidifie dès
  // qu'on quitte le haut de page — sans quoi il devient illisible. Observer
  // la sentinelle plutôt qu'écouter le scroll évite de recalculer l'état à
  // chaque frame.
  useEffect(() => {
    const sentinel = document.getElementById('scroll-sentinel');
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      // Sentinelle de 24 px en haut du document : dès qu'elle sort de
      // l'écran, l'en-tête se solidifie.
      (entries) => setScrolled(!entries[0]?.isIntersecting),
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
        scrolled || menuOpen
          ? 'bg-ink/92 backdrop-blur-md'
          : 'bg-linear-to-b from-black/45 to-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 w-full max-w-[110rem] items-center justify-between px-5 sm:h-20 sm:px-8">
        <Link
          href="/"
          className="font-display text-lg leading-none font-light tracking-[0.18em] uppercase sm:text-xl"
        >
          Tom in Africa
        </Link>

        {/* Bascule à lg plutôt que sm : avec cinq liens, la barre serait trop
            juste entre 640 et 1024px. Espacement resserré jusqu'à xl. */}
        <nav className="hidden items-center gap-5 lg:flex xl:gap-8" aria-label={t('navPrimary')}>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`eyebrow link-underline ${
                pathname === item.href || pathname.startsWith(`${item.href}/`) || item.highlight ? 'text-paper' : 'hover:text-paper'
              }`}
            >
              {item.highlight ? (
                <span aria-hidden className="mr-2 inline-block size-1.5 -translate-y-px rounded-full bg-brand-text" />
              ) : null}
              {item.label}
            </Link>
          ))}
          <LanguageSwitcher pathname={pathname} locale={locale} label={t('languageLabel')} />
          <CartButton
            count={count}
            hydrated={hydrated}
            onClick={openCart}
            label={t('cart')}
            ariaLabel={t('cartAria', { count })}
          />
        </nav>

        <div className="flex items-center gap-5 lg:hidden">
          <CartButton
            count={count}
            hydrated={hydrated}
            onClick={openCart}
            label={t('cart')}
            ariaLabel={t('cartAria', { count })}
          />
          <button
            type="button"
            className="eyebrow text-paper"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? t('close') : t('menu')}
          </button>
        </div>
      </div>

      {/* Toujours dans le DOM (plutôt qu'un rendu conditionnel) pour pouvoir
          animer la fermeture, pas seulement l'ouverture. `inert` retire les
          liens du parcours clavier/lecteur d'écran tant que le menu est
          refermé, même si sa hauteur n'est pas encore tout à fait à zéro. */}
      <nav
        className={`overflow-hidden border-t px-5 transition-[max-height,opacity,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          menuOpen
            ? 'max-h-[34rem] border-ink-line pb-6 opacity-100'
            : 'max-h-0 border-transparent pb-0 opacity-0'
        }`}
        aria-label={t('navMobile')}
        inert={!menuOpen}
      >
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            // Fermeture au clic plutôt que par un effet sur le pathname : la
            // navigation est l'événement, autant y réagir directement.
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-3 py-4 font-display text-2xl font-light"
          >
            {item.label}
            {item.badge ? (
              <span className="text-[0.6875rem] tracking-[0.14em] text-brand-text uppercase">{item.badge}</span>
            ) : null}
          </Link>
        ))}
        <div className="border-t border-ink-line py-4">
          <LanguageSwitcher pathname={pathname} locale={locale} label={t('languageLabel')} />
        </div>
      </nav>
    </header>
  );
}

function CartButton({
  count,
  hydrated,
  onClick,
  label,
  ariaLabel,
}: {
  count: number;
  hydrated: boolean;
  onClick: () => void;
  label: string;
  ariaLabel: string;
}) {
  return (
    <button type="button" onClick={onClick} className="eyebrow hover:text-paper" aria-label={ariaLabel}>
      {/* Tant que le localStorage n'est pas lu, on n'affiche pas de compteur :
          le serveur ne peut pas le connaître, l'afficher créerait un écart
          d'hydratation. */}
      {label}
      {hydrated && count > 0 ? ` (${count})` : ''}
    </button>
  );
}

/** Bascule FR/EN, reste sur la page courante en changeant de langue. */
function LanguageSwitcher({
  pathname,
  locale,
  label,
}: {
  pathname: string;
  locale: string;
  label: string;
}) {
  return (
    <div className="eyebrow flex items-center gap-2" aria-label={label}>
      {routing.locales.map((l, index) => (
        <span key={l} className="flex items-center gap-2">
          {index > 0 ? <span className="text-paper-faint">/</span> : null}
          <Link
            href={pathname}
            locale={l}
            className={l === locale ? 'text-paper' : 'text-paper-dim hover:text-paper'}
            aria-current={l === locale ? 'true' : undefined}
          >
            {l.toUpperCase()}
          </Link>
        </span>
      ))}
    </div>
  );
}
