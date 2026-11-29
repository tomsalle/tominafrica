import { redirect } from '@/i18n/navigation';

/**
 * Ancienne page « Choisissez votre formule » de la précommande. Le livre est
 * désormais vendu seul (39 €) depuis la page du livre : on y renvoie les
 * anciens liens.
 */
export default async function BookFormulasPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/precommande-livre', locale });
}
