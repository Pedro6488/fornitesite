-- Paquetes de pavos a precio fijo. Si una región tiene paquetes activos, solo se venden esos, al
-- precio exacto del paquete: no aplican la tarifa por 100, los tramos ni las promociones.
-- La tarifa de wallet_rates sigue habilitando o apagando las recargas de la región.

create table public.wallet_packages (
  region text not null references public.wallet_rates(region),
  vbucks integer not null check (vbucks between 100 and 50000 and vbucks % 100 = 0),
  amount_cents integer not null check (amount_cents > 0),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (region, vbucks)
);
alter table public.wallet_packages enable row level security;
revoke all on public.wallet_packages from anon, authenticated;
grant all on public.wallet_packages to service_role;

insert into public.wallet_packages(region, vbucks, amount_cents) values
  ('mx', 800, 11500), ('mx', 2400, 28500), ('mx', 4500, 42000), ('mx', 12500, 100000);

create or replace function public.wallet_topup_quote(p_user uuid, p_region text, p_vbucks integer)
returns table(amount_cents integer, cents_per_100 integer, tier_id uuid, bonus_vbucks integer, bonus_rule_id uuid)
language plpgsql stable security definer set search_path='' as $$
declare r public.wallet_rates%rowtype; price record; bonus record; pack integer;
begin
  select * into r from public.wallet_rates where region = p_region;
  if r.region is null or not r.active or r.cents_per_100 is null then raise exception 'rate_disabled'; end if;
  if exists(select 1 from public.wallet_packages k where k.region = p_region and k.active) then
    select k.amount_cents into pack from public.wallet_packages k
      where k.region = p_region and k.vbucks = p_vbucks and k.active;
    if pack is null then raise exception 'package_required'; end if;
    return query select pack, round(pack::numeric * 100 / p_vbucks)::integer, null::uuid, 0, null::uuid;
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

create or replace function public.wallet_offers(p_user uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'packages', coalesce((select jsonb_agg(jsonb_build_object('region', k.region, 'vbucks', k.vbucks, 'amount_cents', k.amount_cents) order by k.region, k.vbucks)
      from public.wallet_packages k join public.wallet_rates r on r.region = k.region
      where k.active and r.active), '[]'::jsonb),
    'tiers', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'region', t.region, 'min_vbucks', t.min_vbucks, 'cents_per_100', t.cents_per_100) order by t.region, t.min_vbucks)
      from public.wallet_rate_tiers t join public.wallet_rates r on r.region = t.region
      where t.active and r.active and public.wallet_tier_valid(t.region, t.cents_per_100)
        and not exists(select 1 from public.wallet_packages k where k.region = t.region and k.active)), '[]'::jsonb),
    'bonuses', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'region', b.region, 'label', b.label, 'min_vbucks', b.min_vbucks, 'bonus_bp', b.bonus_bp,
        'bonus_cap', b.bonus_cap, 'first_topup_only', b.first_topup_only, 'ends_at', b.ends_at) order by b.region, b.min_vbucks)
      from public.wallet_bonus_rules b join public.wallet_rates r on r.region = b.region
      where b.active and r.active and b.starts_at <= now() and b.ends_at > now()
        and (not b.first_topup_only or p_user is null or not exists(select 1 from public.wallet_topups t where t.user_id = p_user and t.status = 'approved'))
        and public.wallet_bonus_valid(b.region, b.min_vbucks, b.bonus_bp)
        and not exists(select 1 from public.wallet_packages k where k.region = b.region and k.active)), '[]'::jsonb));
$$;
