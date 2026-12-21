import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PhotoGrid } from '@/components/gallery/PhotoGrid';
import { JourneyTimeline } from '@/components/journey/JourneyTimeline';
import { RoadTripScroll } from '@/components/journey/RoadTripScroll';
import { Container } from '@/components/ui/Container';
import { HANDWRITTEN_SERIES_SLUG, HandwrittenTitle } from '@/components/ui/HandwrittenTitle';
import { pageAlternates } from '@/i18n/alternates';
import { photoAbsoluteSrc } from '@/lib/images';
import { getAllSeriesSlugs, getSeriesBySlug } from '@/lib/queries/series';

// Rafraîchi au plus une fois par heure : voir la page d'accueil.
export const revalidate = 3600;

type PageProps = { params: Promise<{ slug: string; locale: string }> };

export async function generateStaticParams() {
  const slugs = await getAllSeriesSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const result = await getSeriesBySlug(slug);

  if (!result) {
    const t = await getTranslations({ locale, namespace: 'series' });
    return { title: t('notFoundTitle') };
  }

  const { series, photos } = result;
  const cover = photos[0];

  return {
    title: series.title,
    description: series.description ?? series.subtitle ?? undefined,
    alternates: pageAlternates(`/series/${series.slug}`, locale),
    openGraph: {
      title: series.title,
      description: series.description ?? undefined,
      images: cover ? [{ url: photoAbsoluteSrc(cover.image_path, cover.image_width) }] : undefined,
    },
  };
}

export default async function SeriesPage({ params }: PageProps) {
  const { slug } = await params;
  const t = await getTranslations('series');
  const result = await getSeriesBySlug(slug);

  if (!result) notFound();

  const { series, photos } = result;

  return (
    <div className="pt-32 pb-28 sm:pt-40">
      <RoadTripScroll />
      <Container width="wide">
        <header className="max-w-3xl">
          {series.location_label ? <p className="eyebrow">{series.location_label}</p> : null}

          {series.slug === HANDWRITTEN_SERIES_SLUG ? (
            <h1 className="mt-5">
              <HandwrittenTitle text={series.title} priority className="w-[min(86vw,22rem)] sm:w-[32rem]" />
            </h1>
          ) : (
            <h1 className="mt-5 font-display text-5xl leading-[0.95] font-light sm:text-7xl">{series.title}</h1>
          )}

          {series.description ? (
            <p className="mt-8 text-base leading-relaxed text-paper-dim sm:text-lg">
              {series.description}
            </p>
          ) : null}

          <div className="mt-10 max-w-xl">
            <JourneyTimeline allDates={photos.map((photo) => photo.taken_at)} highlightedDates={[]} />
          </div>

          <p className="mt-6 text-xs tracking-wide text-paper-faint">
            {t('photoCount', { count: photos.length })}
            {/* Sélection réduite temporairement (demande de Tom, 2026-08-23) :
                retirer cette mention quand le catalogue complet revient. */}
            <span className="ml-3 text-paper-dim">{t('comingSoon')}</span>
          </p>
        </header>

        <div className="mt-20">
          <PhotoGrid photos={photos} />
        </div>
      </Container>
    </div>
  );
}
