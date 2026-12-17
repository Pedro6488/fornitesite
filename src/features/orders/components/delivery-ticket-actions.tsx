"use client";

import { useState } from "react";
import { ticketMessage } from "../application/ticket-message";
import type { OrderStatus } from "../domain/order";
import { createTicketCanvas, rarityColors, ticketLine, ticketTotal, ticketVbucks } from "./ticket-image";

export type TicketOrderItem = { wallet_refunded?: boolean; item_rarity?: string | null; item_name: string; item_image_url: string | null; vbucks_price: number; quantity: number; unit_amount_mxn_cents: number; unit_amount_usd_cents?: number | null };
export type TicketOrder = { payment_source?: string; wallet_vbucks?: number | null; id: string; created_at: string; epic_display_name: string; amount_mxn_cents: number; currency?: "MXN" | "USD"; amount_usd_cents?: number | null; status: OrderStatus; order_items: TicketOrderItem[] };
type Order = TicketOrder;

const paidTicketStatuses: readonly OrderStatus[] = ["paid", "ready_to_send", "validating_delivery", "delivering", "reconciling", "delivered"];

export function DeliveryTicketActions({ order }: { order: Order }) {
  const [creating, setCreating] = useState<"image" | "pdf" | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const ready = paidTicketStatuses.includes(order.status);

  async function downloadImage() {
    setCreating("image");
    setTicketError(null);
    setCopied(false);
    try {
      const canvas = await createTicketCanvas(order);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("No fue posible crear la imagen.")), "image/png"));
      const filename = `ticket-pedido-${order.id.slice(0, 8).toUpperCase()}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      // Algunas apps ignoran el texto cuando reciben una imagen: queda copiado para pegarlo.
      const text = ticketMessage(order);
      setCopied(await Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => true, () => false));
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text, title: `Ticket pedido #${order.id.slice(0, 8).toUpperCase()}` });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
          // Some mobile browsers report file sharing support but reject it
          // after generating the canvas. The link fallback still lets users
          // download it or open it and save it from the image viewer.
        }
      }
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = filename;
      link.href = objectUrl;
      link.target = "_blank";
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setTicketError("No fue posible compartir o descargar la imagen. Intenta nuevamente.");
    } finally { setCreating(null); }
  }

  function savePdf() {
    setCreating("pdf");
    try {
      const printWindow = window.open("", "_blank", "width=760,height=900");
      if (!printWindow) return;
      printWindow.opener = null;
      const document = ticketPrintDocument(order);
      printWindow.document.write(document);
      printWindow.document.close();
      printWindow.focus();
    } finally { window.setTimeout(() => setCreating(null), 300); }
  }

  return <section className="delivery-ticket-actions">
    <div><p className="eyebrow">TICKET PARA EL CLIENTE</p><h3>Comprobante de compra y entrega</h3><p>Incluye el pedido, el importe disponible en su moneda, receptor y todos los objetos que deben entregarse.</p></div>
    <div className="delivery-ticket-buttons"><button type="button" className="ticket-image" disabled={!ready || creating !== null} onClick={() => void downloadImage()}>{creating === "image" ? "Generando imagen…" : "Compartir o descargar imagen"}</button><button type="button" className="ticket-pdf" disabled={!ready || creating !== null} onClick={savePdf}>{creating === "pdf" ? "Abriendo PDF…" : "Guardar como PDF"}</button></div>
    {copied && <small role="status">El mensaje de agradecimiento quedó copiado. Si no aparece junto con la imagen, pégalo.</small>}
    {ticketError && <small className="notice error">{ticketError}</small>}
    {!ready && <small>El ticket queda disponible cuando el pago esté confirmado.</small>}
  </section>;
}

function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] ?? character); }

/** El mismo estilo de la imagen, pero con todos los objetos y en colores que se imprimen bien. */
function ticketPrintDocument(order: Order) {
  const id = order.id.slice(0, 8).toUpperCase();
  const delivered = order.status === "delivered";
  const many = order.order_items.length > 1;
  const title = delivered ? (many ? "¡Ya son tuyos!" : "¡Ya es tuyo!") : "¡Pago confirmado!";
  const lead = delivered ? (many ? `Tus ${order.order_items.length} regalos fueron entregados a` : "Tu regalo fue entregado a") : (many ? `Tus ${order.order_items.length} regalos van en camino a` : "Tu regalo va en camino a");
  const date = new Date(order.created_at).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });
  const origin = window.location.origin;
  const items = order.order_items.map((item) => {
    const [inner, outer] = rarityColors(item.item_rarity);
    const art = item.item_image_url ? `<img src="${escapeHtml(item.item_image_url)}" alt="">` : `<i>${escapeHtml(item.item_name.slice(0, 1).toUpperCase())}</i>`;
    const price = item.wallet_refunded ? "Pavos devueltos" : ticketLine(order, item);
    return `<li><div class="art" style="background:radial-gradient(circle,${inner},${outer} 75%)">${art}</div><b>${escapeHtml(item.item_name)}</b><small>${item.vbucks_price.toLocaleString("es-MX")} pavos</small>${price ? `<strong${item.wallet_refunded ? ' class="refund"' : ""}>${escapeHtml(price)}</strong>` : ""}</li>`;
  }).join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Ticket ${id}</title><style>
@font-face{font-family:Lilita;src:url(${origin}/fonts/lilita-one/LilitaOne-Regular.ttf)}
@font-face{font-family:Barlow;font-weight:800;src:url(${origin}/fonts/barlow-condensed/BarlowCondensed-ExtraBold.ttf)}
@font-face{font-family:Barlow;font-weight:600;src:url(${origin}/fonts/barlow-condensed/BarlowCondensed-SemiBold.ttf)}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
body{background:#fff;color:#14172b;font-family:Barlow,Arial,sans-serif;font-weight:600;margin:0}
.ticket{margin:24px auto;max-width:680px;border-radius:24px;overflow:hidden;border:1px solid #ddd6f3}
.top{background:linear-gradient(135deg,#4a1a8c,#1b0f45);color:#fff;padding:24px 28px;text-align:center}
.brand{align-items:center;display:flex;gap:12px;text-align:left}.brand img{border-radius:50%;height:56px;width:56px}
.brand b{display:block;font-family:Lilita,Arial,sans-serif;font-size:24px;font-weight:400}.brand small{color:#cbb8ff;font-size:14px;letter-spacing:1px}
h1{color:#d6ff45;font-family:Lilita,Arial,sans-serif;font-size:46px;font-weight:400;margin:18px 0 4px;text-shadow:0 3px 0 #2b0f66}
.top p{color:#e9ddff;font-size:19px;margin:0}.top p b{color:#fff;font-weight:800}
ul{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));list-style:none;margin:0;padding:22px 28px}
li{align-content:start;display:grid;gap:2px;text-align:center;break-inside:avoid}
.art{align-items:center;aspect-ratio:1;border:3px solid #fff;border-radius:14px;box-shadow:0 2px 8px #0003;display:flex;justify-content:center;margin-bottom:6px;overflow:hidden}
.art img{height:100%;object-fit:contain;width:100%}.art i{color:#fff;font-family:Lilita,Arial,sans-serif;font-size:48px;font-style:normal}
li b{font-family:Lilita,Arial,sans-serif;font-size:17px;font-weight:400}li small{color:#6b7090;font-size:13px}li strong{color:#b07800;font-size:16px;font-weight:800}li strong.refund{color:#d23b4e}
.chips{display:grid;gap:10px;grid-template-columns:repeat(3,1fr);padding:0 28px 18px}
.chip{background:#f4f0ff;border-radius:14px;padding:12px 14px}.chip small{color:#6b7090;display:block;font-size:12px;letter-spacing:1.5px}.chip b{display:block;font-size:20px;font-weight:800;overflow-wrap:anywhere}.chip.pay b{color:#b07800}
footer{border-top:1px dashed #ddd6f3;color:#6b7090;font-size:13px;padding:14px 28px;text-align:center}
@media print{.ticket{margin:0 auto}}
</style></head><body><main class="ticket"><section class="top"><div class="brand"><img src="${origin}/games/logofin.png" alt=""><div><b>Sigfriedlootbox</b><small>PEDIDO #${id} · ${escapeHtml(date)}</small></div></div><h1>${title}</h1><p>${lead} <b>${escapeHtml(order.epic_display_name)}</b></p></section><ul>${items}</ul><section class="chips"><div class="chip"><small>RECEPTOR</small><b>${escapeHtml(order.epic_display_name)}</b></div><div class="chip"><small>VALOR</small><b>${ticketVbucks(order).toLocaleString("es-MX")} pavos</b></div><div class="chip pay"><small>PAGASTE</small><b>${escapeHtml(ticketTotal(order) || "—")}</b></div></section><footer>${delivered ? "Productos entregados." : "Pago confirmado."} Guarda este ticket como comprobante de tu compra · sigfriedlootbox.com</footer><script>window.addEventListener('load',function(){setTimeout(function(){window.print()},400)})<\/script></main></body></html>`;
}
