-- « Être prévenu de la prochaine exposition » : e-mails laissés sur la page
-- de l'exposition, une fois celle de Paris terminée (29 novembre 2026).
--
-- Écriture et lecture par la seule clé service role (route API) : RLS activée
-- sans aucune policy, personne ne peut lire ni écrire depuis le navigateur.
create table public.exhibition_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  first_name text,
  locale text not null default 'fr',
  created_at timestamptz not null default now()
);

create unique index exhibition_waitlist_email_key on public.exhibition_waitlist (lower(email));

comment on table public.exhibition_waitlist is
  'Personnes à prévenir de la prochaine exposition (page /notre-aventure/exposition).';

alter table public.exhibition_waitlist enable row level security;
