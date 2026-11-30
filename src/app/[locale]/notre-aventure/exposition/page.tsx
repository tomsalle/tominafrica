import type { Metadata } from 'next';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { NextExhibitionForm } from '@/components/exhibition/NextExhibitionForm';
import { Container } from '@/components/ui/Container';
import { pageAlternates } from '@/i18n/alternates';
import { Link } from '@/i18n/navigation';
import { BOOK_PRINT_RUN } from '@/lib/book-preorder/config';
import { getBookPreorderProgress, getPublishedTiers } from '@/lib/book-preorder/queries';
import { publicEnv } from '@/lib/env';
import { EXHIBITION, EXHIBITION_PATH, EXHIBITION_RECAP } from '@/lib/exhibition/event';
import { formatPrice } from '@/lib/format';
import { photoSrc } from '@/lib/images';
import { getJourneyPhotos } from '@/lib/queries/photos';

// Le nombre de livres vendus suit les ventes ; le reste est figé.
export const revalidate = 300;

const POSTER_SLUG = 'affiche-expo';
const GALLERY_PATH = '/series/1-mere-1-fils-1-reve';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'expositionPage' });
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
    alternates: pageAlternates(EXHIBITION_PATH, locale),
    openGraph: {
      title: t('metaTitle'),
      description: t('metaDescription'),
      images: [{ url: EXHIBITION.poster.src, width: EXHIBITION.poster.width, height: EXHIBITION.poster.height }],
    },
  };
}

/**
 * L'exposition de Paris est terminée (27 — 29 novembre 2026) : page de
 * remerciement. L'affiche à acheter en souvenir juste sous le merci, puis le
 * bilan en chiffres, quelques photos accrochées, et l'inscription pour la
 * prochaine exposition.
 */
export default async function ExpositionPage() {
  const t = await getTranslations('expositionPage');
  const locale = await getLocale();

  const [progress, tiers, photos] = await Promise.all([
    getBookPreorderProgress(),
    getPublishedTiers(),
    getJourneyPhotos(),
  ]);
  const poster = tiers.find((tier) => tier.slug === POSTER_SLUG) ?? null;
  const posterHref = `/api/livre/acheter?article=${POSTER_SLUG}${locale === 'en' ? '&lang=en' : ''}`;
  const featured = EXHIBITION_RECAP.featuredSlugs
    .map((slug) => photos.find((photo) => photo.slug === slug))
    .filter((photo) => photo !== undefined);

  const stats = [
    { value: EXHIBITION_RECAP.registrations, label: t('stats.registrations'), detail: t('stats.registrationsDetail') },
    { value: EXHIBITION_RECAP.photographs, label: t('stats.photographs'), detail: t('stats.photographsDetail') },
    { value: progress.bookUnitsTotal, label: t('stats.books'), detail: t('stats.booksDetail', { count: BOOK_PRINT_RUN }) },
    { value: EXHIBITION_RECAP.countries, label: t('stats.countries'), detail: t('stats.countriesDetail') },
  ];

  // Données structurées : l'événement reste décrit, avec ses dates passées.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ExhibitionEvent',
    name: t('eventName'),
    startDate: EXHIBITION.start,
    endDate: EXHIBITION.end,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    image: `${publicEnv.NEXT_PUBLIC_SITE_URL}${EXHIBITION.poster.src}`,
    description: t('metaDescription'),
    location: {
      '@type': 'Place',
      name: EXHIBITION.venue,
      address: {
        '@type': 'PostalAddress',
        streetAddress: EXHIBITION.street,
        postalCode: EXHIBITION.postalCode,
        addressLocality: EXHIBITION.city,
        addressCountry: 'FR',
      },
    },
    organizer: { '@type': 'Organization', name: 'Tom in Africa', url: publicEnv.NEXT_PUBLIC_SITE_URL },
  };

  return (
    <div className="pt-28 pb-28 sm:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <Container width="wide">
        {/* 1. Merci. */}
        <header className="max-w-[46rem]">
          <Link href="/notre-aventure" className="eyebrow link-underline">
            {t('backLink')}
          </Link>
          <p className="eyebrow mt-10 text-brand-text">{t('eyebrow')}</p>
          <h1 className="mt-4 font-display text-6xl leading-none font-light sm:text-8xl">{t('title')}</h1>
          <div className="mt-8 space-y-5 text-base leading-relaxed text-paper-dim sm:text-lg">
            <p>{t('lead')}</p>
            <p>{t('lead2')}</p>
          </div>
          <p className="mt-6 font-display text-2xl font-light text-paper italic">{t('signature')}</p>
        </header>

        {/* 2. L'affiche, en souvenir : juste sous le merci. */}
        {poster ? (
          <section
            aria-labelledby="affiche-titre"
            className="mt-16 grid grid-cols-1 items-center gap-10 border border-ink-line bg-ink-soft p-6 sm:p-10 lg:grid-cols-[18rem_1fr] lg:gap-16"
          >
            <div
              className="relative mx-auto w-full max-w-[16rem] overflow-hidden lg:max-w-none"
              style={{ aspectRatio: EXHIBITION.poster.width / EXHIBITION.poster.height }}
            >
              <Image
                src={EXHIBITION.poster.src}
                alt={t('posterAlt')}
                fill
                sizes="(min-width: 1024px) 18rem, 16rem"
                className="object-contain"
              />
            </div>
            <div className="max-w-xl">
              <p className="eyebrow">{t('poster.eyebrow')}</p>
              <h2 id="affiche-titre" className="mt-3 font-display text-3xl font-light sm:text-4xl">
                {t('poster.title')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-paper-dim">{t('poster.body')}</p>
              <p className="mt-6 font-display text-4xl font-light text-paper tabular-nums">{formatPrice(poster.price_cents)}</p>
              <a
                href={posterHref}
                className="mt-6 inline-flex min-h-12 w-full items-center justify-center bg-brand px-8 text-xs font-medium tracking-[0.24em] text-paper uppercase transition-[background-color,transform] duration-200 hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper active:scale-[0.98] sm:w-auto"
              >
                {t('poster.cta')}
              </a>
              <p className="mt-3 text-xs text-paper-faint">{t('poster.note')}</p>
            </div>
          </section>
        ) : null}

        {/* 3. Le bilan en chiffres. */}
        <section aria-labelledby="bilan-titre" className="mt-20">
          <h2 id="bilan-titre" className="sr-only">
            {t('stats.title')}
          </h2>
          <dl className="grid grid-cols-2 gap-px overflow-hidden border border-ink-line bg-ink-line lg:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="bg-ink-soft p-5 sm:p-7">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="font-display text-5xl leading-none font-light text-paper tabular-nums sm:text-6xl">
                  {new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR').format(stat.value)}
                </dd>
                <dd aria-hidden="true" className="mt-3 text-sm text-paper">
                  {stat.label}
                </dd>
                <dd className="mt-1 text-xs leading-relaxed text-paper-faint">{stat.detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* 4. Quelques photos accrochées, toujours en vente en tirage d'art. */}
        {featured.length > 0 ? (
          <section aria-labelledby="photos-titre" className="mt-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="photos-titre" className="font-display text-3xl font-light sm:text-4xl">
                  {t('photos.title')}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-paper-dim">{t('photos.body')}</p>
              </div>
              <Link href={GALLERY_PATH} className="eyebrow link-underline shrink-0 text-paper">
                {t('photos.link')}
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {featured.map((photo) => (
                <li key={photo.slug}>
                  <Link href={`/photo/${photo.slug}`} className="group block">
                    <div className="relative aspect-[3/4] overflow-hidden bg-ink-soft">
                      <Image
                        src={photoSrc(photo.image_path, photo.image_width)}
                        alt={photo.title}
                        fill
                        sizes="(min-width: 640px) 25vw, 50vw"
                        className="object-cover"
                        {...(photo.blur_data_url
                          ? { placeholder: 'blur' as const, blurDataURL: photo.blur_data_url }
                          : {})}
                      />
                    </div>
                    <p className="mt-2 text-sm text-paper-dim transition-colors duration-200 group-hover:text-paper">
                      {photo.title}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* 5. La prochaine. */}
        <section aria-labelledby="prochaine-titre" className="mt-24 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div>
            <h2 id="prochaine-titre" className="font-display text-4xl font-light sm:text-5xl">
              {t('next.title')}
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-paper-dim">{t('next.body')}</p>
          </div>
          <div className="lg:pt-3">
            <NextExhibitionForm />
          </div>
        </section>

        <p className="mt-20 border-t border-ink-line pt-8 text-sm text-paper-dim">
          {t('bookLine')}{' '}
          <Link href="/precommande-livre" className="link-underline text-paper">
            {t('bookLink')}
          </Link>
        </p>
      </Container>
    </div>
  );
}
