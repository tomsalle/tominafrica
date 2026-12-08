-- Qui a encaissé une vente hors site (« Charlotte »), pour le partage 50/50
-- du bénéfice dans l'espace privé. Vide = encaissé par Tom (Stripe, espèces,
-- ventes directes) : c'est le cas de toutes les ventes sauf exception.
alter table public.orders add column collected_by text;
alter table public.book_preorder_pledges add column collected_by text;

comment on column public.orders.collected_by is
  'Personne qui a encaissé la vente hors site ; null = Tom.';
comment on column public.book_preorder_pledges.collected_by is
  'Personne qui a encaissé la vente hors site ; null = Tom.';

-- « Le foulard rouge » (1 000 €) : payé directement à Charlotte.
update public.orders set collected_by = 'Charlotte' where order_number = 'TIA-2026-0005';
