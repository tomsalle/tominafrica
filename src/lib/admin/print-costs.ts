/**
 * Coût d'impression d'un tirage, par format, pour calculer ce que rapporte
 * réellement chaque vente (espace privé, tableau « Chiffre d'affaires »).
 *
 * Source : devis Processus (laboratoire photo, Paris 11e) n° 115299 du
 * 14/10/2026, « Tirage Jet d'Encre d'exposition », remise de 15 % comprise,
 * TVA 20 % comprise (ce que Tom paie réellement) :
 *   20 × 30 : 17,00 € HT − 15 % = 14,45 € HT → 17,34 € TTC
 *   40 × 60 : 42,00 € HT − 15 % = 35,70 € HT → 42,84 € TTC
 *   60 × 60 : 82,00 € HT − 15 % = 69,70 € HT → 83,64 € TTC
 *   60 × 80 : 82,00 € HT − 15 % = 69,70 € HT → 83,64 € TTC
 *   80 × 80 : 108,00 € HT − 15 % = 91,80 € HT → 110,16 € TTC
 *
 * Absents du devis : 40 × 40 et 60 × 90. À la demande de Tom (02/12/2026),
 * estimés d'après le prix du 80 × 80, au prorata de la surface
 * (110,16 € pour 6 400 cm², soit 1,72125 c/cm²) :
 *   40 × 40 (1 600 cm²) → 27,54 € TTC
 *   60 × 90 (5 400 cm²) → 92,95 € TTC
 * Le 60 × 90 n'est plus vendu depuis le 03/12/2026 (remplacé par le 60 × 80),
 * mais reste ici pour les ventes déjà faites dans ce format.
 * Le surcoût d'un encadrement reste inconnu.
 *
 * Clé : « petit côté × grand côté » (l'orientation ne change pas le prix).
 */
export const PRINT_COST_CENTS: Record<string, number> = {
  '20 × 30': 1734,
  '40 × 60': 4284,
  '60 × 60': 8364,
  '60 × 80': 8364,
  '80 × 80': 11016,
  // Estimations d'après le 80 × 80 (voir plus haut).
  '40 × 40': 2754,
  '60 × 90': 9295,
};

/** Coût TTC d'un tirage pour un libellé comme « 30 × 20 cm » ; null si inconnu (format absent du devis, ou encadré). */
export function printCostCents(optionLabel: string): number | null {
  if (/encadr/i.test(optionLabel)) return null;
  const match = optionLabel.match(/(\d+)\s*×\s*(\d+)/);
  if (!match) return null;
  const [small, large] = [Number(match[1]), Number(match[2])].sort((a, b) => a - b);
  return PRINT_COST_CENTS[`${small} × ${large}`] ?? null;
}
