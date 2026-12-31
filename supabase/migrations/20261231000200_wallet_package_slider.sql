-- Los paquetes pasan a ser escalones de la barra: se puede recargar cualquier cantidad. Cada precio
-- por pavo se mantiene desde su paquete hasta el siguiente (debajo del primero, el del primero) y
-- nunca se cobra más que el siguiente paquete. En la cantidad de un paquete el precio es el exacto.

create or replace function public.wallet_topup_quote(p_user uuid, p_region text, p_vbucks integer)
returns table(amount_cents integer, cents_per_100 integer, tier_id uuid, bonus_vbucks integer, bonus_rule_id uuid)
language plpgsql stable security definer set search_path='' as $$
declare r public.wallet_rates%rowtype; price record; bonus record; step record; cap integer; total integer;
begin
  select * into r from public.wallet_rates where region = p_region;
  if r.region is null or not r.active or r.cents_per_100 is null then raise exception 'rate_disabled'; end if;
  select k.vbucks, k.amount_cents into step from public.wallet_packages k
    where k.region = p_region and k.active
    order by (k.vbucks <= p_vbucks) desc, case when k.vbucks <= p_vbucks then -k.vbucks else k.vbucks end
    limit 1;
  if step.vbucks is not null then
    select k.amount_cents into cap from public.wallet_packages k
      where k.region = p_region and k.active and k.vbucks > p_vbucks order by k.vbucks limit 1;
    total := least(round(step.amount_cents::numeric * p_vbucks / step.vbucks)::integer, coalesce(cap, 2147483647));
    return query select total, round(total::numeric * 100 / p_vbucks)::integer, null::uuid, 0, null::uuid;
    return;
  end if;
  select * into price from public.wallet_price_per_100(p_region, p_vbucks);
  select x.id, least(floor(p_vbucks::numeric * x.bonus_bp / 10000)::integer, coalesce(x.bonus_cap, 2147483647)) as amount into bonus
    from public.wallet_bonus_rules x
    where x.region = p_region and x.active and x.starts_at <= now() and x.ends_at > now() and x.min_vbucks <= p_vbucks
      and (not x.first_topup_only or not exists(select 1 from public.wallet_topups t where t.user_id = p_user and t.status = 'approved'))
      and public.wallet_bonus_valid(x.region, x.min_vbucks, x.bonus_bp)
    order by least(floor(p_vbucks::numeric * x.bonus_bp / 10000)::integer, coalesce(x.bonus_cap, 2147483647)) desc, x.id
    limit 1;
  return query select (p_vbucks / 100) * price.cents_per_100, price.cents_per_100, price.tier_id, coalesce(bonus.amount, 0), bonus.id;
end; $$;
