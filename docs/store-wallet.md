# Pavos de la tienda

Saldo interno ligado a `auth.users.id`. No es una recarga al saldo de Epic.

## Cliente

En `/cuenta`, pestaña **Mis pavos**, y en `/pavos` se consulta el saldo, se elige una recarga con barra y se adjunta su comprobante. Solo pueden usarse cuentas autenticadas. Las cantidades van de 100 a 50,000, en incrementos de 100.

Al confirmar objetos, se elige pago habitual o pavos; no se aceptan pagos combinados. El costo en pavos es el total de las líneas de la cotización, calculado en el servidor. No se añade comisión PayPal al gasto de saldo.

### Cómo se le explica al cliente

- **Portada** (sección `#pavos`, `HomeWalletSection`): "Recarga una vez. Compra al instante.", el precio real de la región y una calculadora. El botón "Quiero N pavos" lleva a `/pavos?cantidad=N#recargar`.
- **Menú:** "Pavos" en la navegación principal y en el acceso rápido móvil. El menú de cuenta lo muestra también a visitantes.
- **`/pavos`:**
  - Encabezado y calculadora: cuánto pagas, cuánto recibes, el regalo, el precio por 100, "alcanza para", escalones y "agrega X y recibe…".
  - "¿Qué pasa después de comprar?", con lo que hace el cliente y lo que hace la tienda.
  - Comparación del pago habitual contra los pavos, lo que necesitas y lo que nunca pedimos, y preguntas frecuentes.
  - Con sesión, el avance del cliente (elegir, pagar y subir el comprobante, revisión, comprar) y la recarga pendiente arriba, con la referencia y el formulario del comprobante.
- **Checkout:** al visitante se le invita a crear cuenta y tener saldo. Al cliente sin saldo, a recargar.

Los precios públicos salen de `getPublicWalletOffers()` (`wallet_offers(null)` y las tarifas activas). Si una región no tiene tarifa, no se anuncia ningún precio y la calculadora muestra "Precio por definir". "Alcanza para" usa 1 pavo de la tienda = 1 pavo del precio en Fortnite.


Si una región tiene **paquetes** (`wallet_packages`; hoy México: 800 / $80, 2,400 / $216, 4,500 / $373.50 y 12,500 / $937.50, es decir $10, $9, $8.30 y $7.50 por cada 100), la barra cobra esos precios exactos en esas cantidades. Entre paquetes se mantiene el precio por pavo del anterior (debajo de 800, el de 800), sin pasar nunca del precio del siguiente. No aplican los tramos ni las promociones; la tarifa por 100 solo habilita o apaga la región. Los precios se cambian en la tabla `wallet_packages`.

## Administración

El admin de pavos tiene tres vistas, una por trabajo, con pestañas entre ellas:

- **Recargas de pavos** (`/admin/pavos`, en Operación, con contador): comprobantes por liberar primero, entregas con pavos atoradas, la pausa y el resumen del día.
- **Clientes con pavos** (`/admin/pavos/clientes`, en Tienda): saldo, comprados, utilizados, devueltos, historial, ajustes y congelamiento. `?cliente=<id>` abre directo el historial; así enlaza «Ver cliente» desde una recarga.
- **Precios de pavos** (`/admin/pavos/configuracion`, en Tienda): tarifa, costo y margen por región, tramos y promociones. Las tarifas comienzan deshabilitadas y sin precio. No se puede cobrar una recarga hasta configurar su región.

Las recargas mexicanas muestran transferencia; las de USA muestran PayPal. Aprobar una recarga registra un crédito una sola vez. Rechazarla requiere un motivo y no aumenta el saldo. La acreditación y el movimiento se guardan en la misma transacción.

### Precio con pavos contra pago habitual

Política: 1 pavo de la tienda equivale a 1 pavo del precio de Fortnite. El pago habitual usa tramos por objeto (`price_rules`) y precios especiales (`offer_price_overrides`); los pavos usan la tarifa de recarga. Por eso, según el objeto, uno u otro puede salir más barato:

- **Checkout:** muestra "Con pavos ahorras $Z" cuando conviene y "el pago habitual sale más barato" cuando no, comparando contra la tarifa de recarga actual (`compareWalletPrice`).
- **Precios especiales:** cada excepción puede marcarse **Bloquear pavos** (`wallet_allowed=false`). La cotización lo indica por línea, el checkout lo explica y la base rechaza la compra (`wallet_not_allowed`). En **Admin → Precios** se avisa cuando con pavos un objeto saldría más barato que su precio especial.
- **USA:** la recarga por PayPal no cobra los $2.30 del pedido habitual. El formulario de la tarifa muestra el neto por cada 100 pavos después de la comisión de PayPal (5.4% + $0.30, en `PAYPAL_PERCENT_BP` y `PAYPAL_FIXED_CENTS`), para que la tarifa la cubra.

### Incentivos: precio por volumen y promociones

Se configuran en **Admin → Precios de pavos**:

1. **Costo y margen** (por región, en el formulario de la tarifa): cuánto le cuesta a la tienda conseguir 100 pavos (no el precio al cliente) y el margen mínimo aceptado. **Sin costo capturado no se puede activar ningún tramo ni promoción**, y los que ya existan no se aplican. Con costo capturado, la tarifa base tampoco se puede activar debajo de `costo × (1 + margen)`: `POST /api/admin/wallet` la rechaza y dice el mínimo.
2. **Precio por volumen** (`wallet_rate_tiers`): "desde X pavos, $Y por 100". Se aplica el tramo más alto que alcanza la recarga; debajo del primero se cobra la tarifa base. El admin edita la escalera completa a la vez (4 filas, se pueden agregar más) y antes de guardar se revisa (`checkLadder`) que cada escalón cueste menos que la base y que el anterior, y que no baje del mínimo permitido. Los errores salen en la fila, y abajo hay una vista previa de lo que pagará el cliente por 1,000, 2,800, 5,000 y 13,500 pavos.
3. **Promociones** (`wallet_bonus_rules`): "+N % de pavos de regalo desde X", con inicio, fin, tope opcional y opción de solo primera recarga. Si coinciden varias, se aplica la mayor; no se suman.

Reglas que aplica la base:

- **Guardia de margen** (`wallet_tier_valid`, `wallet_bonus_valid`): un tramo es válido si su precio por 100 cubre `costo × (1 + margen)`. Una promoción es válida si, con el regalo completo, todos los niveles de precio alcanzables desde su mínimo cubren lo mismo. `save_wallet_tier` y `save_wallet_bonus` rechazan con `below_margin` o `cost_required`. Al cobrar y al mostrar las ofertas se ignora cualquier tramo o promoción que haya quedado inválida, por ejemplo tras cambiar el costo.
- **Lo que ve el cliente es lo que recibe**: `/pavos` calcula el total y el regalo con el mismo cálculo que la base (`domain/wallet-offers.ts` ↔ `wallet_topup_quote`). `create_wallet_topup` recibe el regalo esperado y rechaza con `promo_changed` si cambió.
- **El regalo se fija al crear la recarga** (`wallet_topups.bonus_vbucks`) y se acredita al aprobarla como movimiento `bonus` aparte, una sola vez. Si después hay un contracargo, el ajuste negativo debe incluir también el regalo de esa recarga.

Lo que ve el cliente:

- En la calculadora (portada y `/pavos`), bajo el botón: "Precios por tiempo limitado: pueden cambiar sin previo aviso. Al crear tu recarga, su precio queda fijo 48 horas para que la pagues."
- En `/pavos`: las promociones vigentes, la tabla de precio por volumen, "Recibes 5,000 + 250 de regalo", el precio efectivo por 100 y "Agrega 500 pavos y recibes +250 de regalo" con un botón para subir de escalón.
- En el checkout: la promoción vigente con un enlace a comprar pavos.

**Difusión:** no hay correo. Cada promoción vigente tiene **Copiar mensaje** con el texto listo para una lista de difusión de WhatsApp Business.

Ejemplo:

- Configuración: base $7.50 por 100, costo $5.00 por 100, margen mínimo 15 % (nada puede quedar debajo de $5.75 efectivos), tramo desde 5,000 a $7.00 y promoción de +5 % desde 5,000.
- Una recarga de 5,000 cuesta $350 y acredita 5,250, es decir, $6.67 por 100.
- Una promoción de +40 % se rechaza, porque dejaría $5.00 por 100.

### Revisar una recarga

Cuando el cliente sube el comprobante, el equipo se entera de dos formas, igual que con el comprobante de un pedido habitual:

- Llega a Telegram **"🧾 Recarga de pavos por liberar"**, con la referencia, los pavos, el regalo, el monto, el correo del cliente y el botón al panel (`telegram.operations.alert`, una vez por recarga). Si Telegram falla, la cola lo reintenta; el comprobante queda guardado de todos modos.
- En el menú del admin, **Recargas de pavos** y la franja superior muestran cuántas recargas esperan revisión.

Cada recarga tiene una referencia `RECARGA-XXXXXXXX` (`wallet_topups.reference_code`) que el cliente escribe en el concepto de la transferencia o en la nota de PayPal. Antes de aprobar, el admin busca esa referencia y el importe en el banco o en PayPal. La imagen del comprobante no es prueba suficiente: se puede editar, y el checksum solo detecta archivos idénticos.

### Congelar cuentas y ajustar saldos

En el detalle del cliente (`/admin/pavos/clientes`):

- **Congelar cuenta** (`set_wallet_frozen`): bloquea las compras con pavos y conserva el saldo. Pide un motivo. Se usa ante un contracargo, una disputa de PayPal o la sospecha de una cuenta robada. El cliente ve que su saldo está en revisión y el checkout desactiva el pago con pavos. La base también rechaza la compra (`account_frozen`).
- **Ajustar saldo** (`adjust_wallet`): agrega o quita pavos con motivo obligatorio. Queda en el ledger como `adjustment`, con el admin que lo hizo, y en `audit_log`. El saldo nunca queda en negativo: si el cliente ya gastó los pavos, se congela la cuenta en lugar de dejar deuda.

## Entregas y devoluciones

La compra con saldo bloquea la cuenta, valida la propiedad de la sesión, cotización e ID, crea el pedido pagado, descuenta los pavos y encola `wallet.deliver` dentro de una sola transacción PostgreSQL. Un reintento con la misma clave no vuelve a cobrar.

El envío empieza inmediatamente sin aprobación de admin. Se conserva el identificador de cada objeto para evitar regalos repetidos. Si se interrumpe una ejecución, el trabajo se puede recuperar después de cinco minutos. Solo `claim_wallet_job` toma estos trabajos; el worker general los ignora. Tras 8 intentos el trabajo queda `failed` y se avisa al admin por Telegram.

### Falla de la cuenta emisora: devolución al instante y pausa

Los rechazos definitivos, del cliente o de la tienda, devuelven los pavos del objeto al instante. Cuando la falla es de la cuenta emisora o de FN Shop (sin paVos, sin cupo de regalos, sin requests del plan, FN Shop no disponible), además:

1. El pago con pavos se **pausa 30 minutos** (`wallet_settings.paused_until`). La base rechaza compras nuevas (`wallet_paused`), y el checkout y `/pavos` explican que se use el pago habitual.
2. Los objetos de ese pedido que nunca se intentaron se devuelven en ese momento (`refund_wallet_failures(order, true)`), sin esperar una pasada del cron por objeto.
3. Sale un aviso a Telegram. En `/admin/pavos` aparece la pausa con el botón **Reanudar ahora** (`resume_wallet_payments`, solo admin).

Los envíos dudosos (timeout, resultado desconocido) nunca se devuelven solos: se concilian.

### Avisos al cliente por WhatsApp

La tienda no tiene correo configurado, así que no se envían correos. Los avisos se muestran en el sitio: el estado de la recarga y los movimientos en `/pavos`, y los objetos devueltos en la página del pedido. Desde ahí el cliente puede escribirle a la tienda por WhatsApp con la referencia ya escrita.

El admin avisa al cliente con botones que abren WhatsApp con el mensaje redactado (`src/features/wallet/domain/wallet-whatsapp.ts`):

- Al aprobar o rechazar una recarga, con la referencia, el saldo o el motivo.
- En el detalle del cliente: entregas, devoluciones y recargas revisadas.
- En una cuenta congelada.

El teléfono sale del último pedido del cliente o, si no tiene, de su sesión (`wallet_customer_totals.whatsapp`). A un número de 10 dígitos se le agrega la lada del país: 52 para México, 1 para USA.

### Resumen del admin

En `/admin/pavos` (`wallet_admin_summary`) se ven:

- El **pasivo**: la suma de saldos, que son pavos ya cobrados por entregar.
- Lo gastado, acreditado y devuelto hoy (hora de Ciudad de México).
- Las recargas por revisar y las cuentas congeladas.
- Las entregas fallidas o con más de 3 intentos, con enlace a cada pedido.

Una recarga sin comprobante vence a las 48 horas (`expires_at`, estado `expired`). La base rechaza adjuntar un comprobante a una recarga vencida, y el cron de pavos marca las vencidas en cada llamada. Los objetos nunca intentados se reanudan; los resultados inciertos se concilian antes de cualquier nueva acción.

Los rechazos definitivos conocidos se devuelven por objeto una sola vez. Un objeto devuelto queda excluido de los siguientes envíos. Un timeout o la ausencia en el historial no prueban por sí solos que el regalo no se envió: esos casos conservan el saldo debitado y generan aviso operativo para su comprobación. No se marca un reembolso manual desde la ruta genérica de estados.

## Activación por ambiente

1. Aplicar `supabase/migrations/20261117000100_store_wallet.sql` y las migraciones `20261118…` de pavos antes de desplegar el código. Son aditivas: conservan los pedidos externos existentes.
2. Mantener `FULFILLMENT_MODE=fnshop` y un proveedor listo. En QA usar `FNSHOP_SIMULATE=true`; las protecciones existentes evitan llamadas reales fuera de producción.
3. Configurar `CRON_SECRET` y los secrets del workflow `.github/workflows/wallet-cron.yml`, que llama a `/api/internal/wallet` cada cinco minutos (ver «Cola de pavos» en `docs/deployment.md`). Vercel Hobby no admite esa frecuencia, por eso no está en `vercel.json`.
4. Desde Admin → Precios de pavos, definir las tarifas de MXN y USD y activar únicamente las regiones listas para cobrar.
5. Ejecutar completo el guion [docs/qa-pavos.md](qa-pavos.md) en QA, incluida la regresión del pedido habitual, y llenar su tabla de resultado. Sin esa tabla el cambio no cuenta como verificado.

Las tablas de saldo, recargas y movimientos no aceptan acceso directo desde roles `anon` o `authenticated`; las rutas autenticadas usan operaciones de servidor. Los comprobantes se guardan en un bucket privado y el admin recibe enlaces temporales.

## Validación local

`src/features/wallet/server/wallet-transactions.test.ts` aplica todas las migraciones sobre PostgreSQL embebido (PGlite), con Auth y Storage mínimos de prueba. Comprueba acreditación, idempotencia, propiedad, saldo insuficiente, recuperación de trabajos y devoluciones seguras sin tocar Supabase. PGlite es una dependencia exclusiva de desarrollo.
