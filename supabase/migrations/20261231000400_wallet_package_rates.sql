-- Tarifas por 100 pavos: $10 hasta antes de 2,400; $9 desde 2,400; $8.30 desde 4,500; $7.50 desde 12,500.
update public.wallet_packages k set amount_cents = v.cents, updated_at = now()
from (values (800, 8000), (2400, 21600), (4500, 37350), (12500, 93750)) as v(vbucks, cents)
where k.region = 'mx' and k.vbucks = v.vbucks;
