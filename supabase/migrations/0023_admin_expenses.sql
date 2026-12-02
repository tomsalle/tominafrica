-- Dépenses du livre et de l'exposition, saisies pour l'espace privé (calcul
-- du résultat : encaissé − dépenses). Les montants vivent en base, pas dans le
-- code : RLS activée sans policy, lecture par la seule clé service role.
create table public.admin_expenses (
  id uuid primary key default gen_random_uuid(),
  paid_by text not null,          -- « Tom », « Charlotte »…
  label text not null,
  amount_cents integer not null check (amount_cents >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.admin_expenses is
  'Dépenses du livre et de l''exposition (espace privé /admin/precommandes).';

alter table public.admin_expenses enable row level security;
