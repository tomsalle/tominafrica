-- Les ventes saisies à la main (espèces, hors site : session « hors-site-… »)
-- n'ont ni nom ni message : on ne les affiche pas dans la liste publique
-- « Vos messages » de la page du livre. Elles restent comptées partout ailleurs.
create or replace function public.get_book_preorder_contributions(p_limit integer default 50)
 returns table(public_name text, public_message text, tier_slug text, is_donation boolean, created_at timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select p.public_name, p.public_message, p.tier_slug_snapshot, p.is_donation, p.created_at
    from public.book_preorder_pledges p
   where p.status in ('paid', 'in_production', 'shipped', 'delivered')
     and p.stripe_checkout_session_id not like 'hors-site-%'
   order by p.created_at desc
   limit least(greatest(p_limit, 1), 100);
$function$;
