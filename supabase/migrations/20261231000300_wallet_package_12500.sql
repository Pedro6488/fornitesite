-- Desde 12,500 pavos la recarga cuesta $7.50 por cada 100 (12,500 = $937.50).
update public.wallet_packages set amount_cents = 93750, updated_at = now() where region = 'mx' and vbucks = 12500;
