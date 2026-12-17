import { ticketMoney } from "../application/ticket-money";
import type { TicketOrder, TicketOrderItem } from "./delivery-ticket-actions";

const WIDTH = 1080;
const HEIGHT = 1350;
/** Más de esto no cabe legible: la última tarjeta dice cuántos faltan. El PDF sí los lista todos. */
export const MAX_CARDS = 8;
const GRID = { x: 60, y: 380, width: 960, height: 760 };
const LILITA = "TicketLilita";
const BARLOW = "TicketBarlow";

export function ticketTotal(order: TicketOrder) {
  return order.payment_source === "wallet" ? `${(order.wallet_vbucks ?? 0).toLocaleString("es-MX")} pavos` : ticketMoney(order.currency, order.amount_mxn_cents, order.amount_usd_cents);
}

export function ticketLine(order: TicketOrder, item: TicketOrderItem) {
  return order.payment_source === "wallet" ? `${(item.vbucks_price * item.quantity).toLocaleString("es-MX")} pavos` : ticketMoney(order.currency, item.unit_amount_mxn_cents, item.unit_amount_usd_cents, item.quantity);
}

export function ticketVbucks(order: TicketOrder) {
  return order.order_items.reduce((sum, item) => sum + item.vbucks_price * item.quantity, 0);
}

/** Colores de rareza como en Fortnite: [centro, borde]. Lo desconocido usa el morado de la tienda. */
export function rarityColors(rarity: string | null | undefined): [string, string] {
  const value = (rarity ?? "").toLowerCase();
  // Las series van primero: "Serie de Gaming Legends" no es legendaria.
  if (/serie|series|marvel|\bdc\b|ícono|icono|icon|star wars|gaming|oscur|dark|sombr|shadow|lava|frozen|congel|slurp/.test(value)) return ["#7fe3ff", "#14627a"];
  if (/legend/.test(value)) return ["#ffb35c", "#c4581b"];
  if (/[ée]pic/.test(value)) return ["#d27bff", "#6522b5"];
  if (/m[íi]tic|mythic/.test(value)) return ["#ffe27a", "#b88a12"];
  if (/poco com|uncommon/.test(value)) return ["#8ff06a", "#2f8a22"];
  if (/^ra(ro|re)/.test(value)) return ["#62b8ff", "#2140b5"];
  return ["#b07bff", "#4a1a8c"];
}

/** Columnas, filas y tamaño de tarjeta según cuántos objetos hay, para llenar el espacio sin cortarlos. */
export function cardLayout(count: number) {
  const cells = Math.min(count, MAX_CARDS);
  const [columns, rows] = cells <= 1 ? [1, 1] : cells === 2 ? [2, 1] : cells === 3 ? [3, 1] : cells === 4 ? [2, 2] : cells <= 6 ? [3, 2] : [4, 2];
  const gap = cells <= 3 ? 24 : 18;
  let width = (GRID.width - gap * (columns - 1)) / columns;
  let height = Math.min((GRID.height - gap * (rows - 1)) / rows, width * 1.25);
  if (cells <= 1) width = height = 640;
  if (columns === 2 && rows === 2) width = height;
  const fontSize = cells <= 2 ? 40 : cells <= 4 ? 32 : 26;
  return { cells, columns, rows, gap, width, height, fontSize };
}

let fontsReady: Promise<void> | null = null;
function loadFonts() {
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts) return Promise.resolve();
  fontsReady ??= Promise.all([
    new FontFace(LILITA, "url(/fonts/lilita-one/LilitaOne-Regular.ttf)"),
    new FontFace(BARLOW, "url(/fonts/barlow-condensed/BarlowCondensed-ExtraBold.ttf)", { weight: "800" }),
    new FontFace(BARLOW, "url(/fonts/barlow-condensed/BarlowCondensed-SemiBold.ttf)", { weight: "600" }),
  ].map(async (face) => { document.fonts.add(await face.load()); })).then(() => undefined, () => { fontsReady = null; });
  return fontsReady;
}

export async function loadTicketArtwork(url: string | null) {
  if (!url) return null;
  try {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) return null;
    const objectUrl = URL.createObjectURL(await response.blob());
    const image = document.createElement("img");
    try {
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("image_load_failed")); image.src = objectUrl; });
    } finally { URL.revokeObjectURL(objectUrl); }
    return image;
  } catch { return null; }
}

const font = (family: string, size: number, weight = 400) => `${weight} ${size}px ${family}, Arial, sans-serif`;

/** Achica la letra hasta que el texto quepa; si ni así, lo corta con "…". */
function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, family: string, weight = 400, minSize = size * 0.6) {
  let current = size;
  context.font = font(family, current, weight);
  while (current > minSize && context.measureText(text).width > maxWidth) context.font = font(family, --current, weight);
  let shown = text;
  while (shown.length > 1 && context.measureText(shown).width > maxWidth) shown = shown.slice(0, -2) + "…";
  return shown;
}

/** Parte un nombre en máximo dos líneas que quepan en la tarjeta. */
function wrapName(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (context.measureText(text).width <= maxWidth) return [text];
  const words = text.split(" ");
  for (let split = words.length - 1; split > 0; split--) {
    const first = words.slice(0, split).join(" ");
    if (context.measureText(first).width <= maxWidth) {
      let second = words.slice(split).join(" ");
      while (second.length > 1 && context.measureText(second).width > maxWidth) second = second.slice(0, -2) + "…";
      return [first, second];
    }
  }
  let only = text;
  while (only.length > 1 && context.measureText(only).width > maxWidth) only = only.slice(0, -2) + "…";
  return [only];
}

function drawImageContained(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight) || 1;
  const drawWidth = image.naturalWidth * scale, drawHeight = image.naturalHeight * scale;
  context.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawBackground(context: CanvasRenderingContext2D) {
  const background = context.createLinearGradient(0, 0, WIDTH * 0.55, HEIGHT);
  background.addColorStop(0, "#1b0f45"); background.addColorStop(0.45, "#4a1a8c"); background.addColorStop(1, "#0b0d1f");
  context.fillStyle = background; context.fillRect(0, 0, WIDTH, HEIGHT);
  const centerX = WIDTH / 2, centerY = HEIGHT * 0.38, radius = HEIGHT * 1.5;
  context.fillStyle = "rgba(255,255,255,0.05)";
  for (let angle = 0; angle < 360; angle += 18) {
    const from = (angle - 90) * Math.PI / 180, to = (angle - 84) * Math.PI / 180;
    context.beginPath(); context.moveTo(centerX, centerY); context.arc(centerX, centerY, radius, from, to); context.closePath(); context.fill();
  }
}

function drawCard(context: CanvasRenderingContext2D, order: TicketOrder, item: TicketOrderItem, image: HTMLImageElement | null, x: number, y: number, width: number, height: number, fontSize: number) {
  const [inner, outer] = rarityColors(item.item_rarity);
  context.save();
  context.shadowColor = "rgba(0,0,0,0.55)"; context.shadowBlur = 40; context.shadowOffsetY = 14;
  context.fillStyle = "#ffffff"; context.beginPath(); context.roundRect(x, y, width, height, 24); context.fill();
  context.restore();

  context.save();
  context.beginPath(); context.roundRect(x + 5, y + 5, width - 10, height - 10, 20); context.clip();
  const glow = context.createRadialGradient(x + width / 2, y + height / 2, 0, x + width / 2, y + height / 2, Math.max(width, height) * 0.62);
  glow.addColorStop(0, inner); glow.addColorStop(1, outer);
  context.fillStyle = glow; context.fillRect(x, y, width, height);
  if (image) drawImageContained(context, image, x + 5, y + 5, width - 10, height - 10);
  else {
    context.fillStyle = "rgba(255,255,255,0.85)"; context.font = font(LILITA, Math.min(width, height) * 0.4); context.textAlign = "center"; context.textBaseline = "middle";
    context.fillText(item.item_name.slice(0, 1).toUpperCase(), x + width / 2, y + height * 0.42);
  }
  const shade = context.createLinearGradient(0, y + height * 0.62, 0, y + height);
  shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,0.85)");
  context.fillStyle = shade; context.fillRect(x, y + height * 0.62, width, height * 0.38);
  context.restore();

  context.fillStyle = "#ffffff"; context.textAlign = "center"; context.textBaseline = "alphabetic"; context.font = font(LILITA, fontSize);
  const lines = wrapName(context, item.item_name, width - 30);
  lines.forEach((line, index) => context.fillText(line, x + width / 2, y + height - 22 - (lines.length - 1 - index) * fontSize * 1.05));

  const refunded = item.wallet_refunded;
  const tag = refunded ? "Pavos devueltos" : ticketLine(order, item).replace(/ (MXN|USD)$/, "");
  if (tag) {
    const tagSize = Math.round(fontSize * 0.75);
    context.font = font(BARLOW, tagSize, 800);
    const tagWidth = Math.min(context.measureText(tag).width + 24, width - 20);
    context.fillStyle = refunded ? "#ff6577" : "rgba(11,13,31,0.85)";
    context.beginPath(); context.roundRect(x + width - 10 - tagWidth, y + 10, tagWidth, tagSize + 14, 999); context.fill();
    context.fillStyle = refunded ? "#ffffff" : "#ffd51f"; context.textAlign = "right"; context.textBaseline = "middle";
    context.fillText(fitText(context, tag, tagWidth - 24, tagSize, BARLOW, 800), x + width - 22, y + 10 + (tagSize + 14) / 2 + 1);
  }
}

function drawMoreCard(context: CanvasRenderingContext2D, extra: number, x: number, y: number, width: number, height: number) {
  context.fillStyle = "#ffffff"; context.beginPath(); context.roundRect(x, y, width, height, 24); context.fill();
  context.fillStyle = "#100d27"; context.beginPath(); context.roundRect(x + 5, y + 5, width - 10, height - 10, 20); context.fill();
  context.textAlign = "center"; context.textBaseline = "alphabetic";
  context.fillStyle = "#d6ff45"; context.font = font(LILITA, 64); context.fillText(`+${extra}`, x + width / 2, y + height / 2 + 10);
  context.fillStyle = "#e9ddff"; context.font = font(BARLOW, 26, 600); context.fillText(extra === 1 ? "objeto más" : "objetos más", x + width / 2, y + height / 2 + 52);
}

function drawChip(context: CanvasRenderingContext2D, label: string, value: string, x: number, width: number, highlight: boolean) {
  const y = HEIGHT - 60 - 116;
  context.fillStyle = "rgba(11,13,31,0.8)"; context.strokeStyle = "rgba(255,255,255,0.13)"; context.lineWidth = 2;
  context.beginPath(); context.roundRect(x, y, width, 116, 22); context.fill(); context.stroke();
  context.textAlign = "left"; context.textBaseline = "alphabetic";
  context.fillStyle = "#aeb5d4"; context.font = font(BARLOW, 22, 600); context.letterSpacing = "2px"; context.fillText(label, x + 22, y + 44); context.letterSpacing = "0px";
  context.fillStyle = highlight ? "#ffd51f" : "#ffffff";
  context.fillText(fitText(context, value, width - 44, 36, BARLOW, 800, 22), x + 22, y + 90);
}

export async function createTicketCanvas(order: TicketOrder) {
  const delivered = order.status === "delivered";
  const items = order.order_items;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No fue posible crear el ticket.");

  const layout = cardLayout(items.length);
  const shown = items.length > MAX_CARDS ? items.slice(0, MAX_CARDS - 1) : items;
  const [logo, artwork] = await Promise.all([loadTicketArtwork("/games/logofin.png"), Promise.all(shown.map((item) => loadTicketArtwork(item.item_image_url))), loadFonts()]);

  drawBackground(context);

  if (logo) {
    context.save(); context.beginPath(); context.arc(60 + 48, 44 + 48, 48, 0, Math.PI * 2); context.clip();
    context.drawImage(logo, 60, 44, 96, 96); context.restore();
  }
  const date = new Date(order.created_at).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }).replace(".", "").toUpperCase();
  context.textAlign = "left"; context.textBaseline = "alphabetic";
  context.fillStyle = "#ffffff"; context.font = font(LILITA, 38); context.fillText("Sigfriedlootbox", 176, 92);
  context.fillStyle = "#cbb8ff"; context.font = font(BARLOW, 24, 600); context.letterSpacing = "2px";
  context.fillText(`PEDIDO #${order.id.slice(0, 8).toUpperCase()} · ${date}`, 176, 126); context.letterSpacing = "0px";

  const many = items.length > 1;
  const title = delivered ? (many ? "¡YA SON TUYOS!" : "¡YA ES TUYO!") : "¡PAGO CONFIRMADO!";
  context.textAlign = "center";
  const titleText = fitText(context, title, WIDTH - 120, 96, LILITA);
  context.save();
  context.shadowColor = "rgba(214,255,69,0.4)"; context.shadowBlur = 40;
  context.fillStyle = "#2b0f66"; context.fillText(titleText, WIDTH / 2, 280 + 6);
  context.restore();
  context.fillStyle = "#d6ff45"; context.fillText(titleText, WIDTH / 2, 280);

  const lead = delivered
    ? (many ? `Tus ${items.length} regalos fueron entregados a ` : "Tu regalo fue entregado a ")
    : (many ? `Tus ${items.length} regalos van en camino a ` : "Tu regalo va en camino a ");
  context.font = font(BARLOW, 34, 600);
  const name = fitText(context, order.epic_display_name, WIDTH - 120 - context.measureText(lead).width, 34, BARLOW, 800);
  context.font = font(BARLOW, 34, 800); const nameWidth = context.measureText(name).width;
  context.font = font(BARLOW, 34, 600); const leadWidth = context.measureText(lead).width;
  const start = (WIDTH - leadWidth - nameWidth) / 2;
  context.textAlign = "left"; context.fillStyle = "#e9ddff"; context.fillText(lead, start, 338);
  context.font = font(BARLOW, 34, 800); context.fillStyle = "#ffffff"; context.fillText(name, start + leadWidth, 338);

  const { columns, rows, gap, width, height, fontSize, cells } = layout;
  const gridHeight = rows * height + (rows - 1) * gap;
  const top = GRID.y + (GRID.height - gridHeight) / 2;
  for (let index = 0; index < cells; index++) {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, cells - row * columns);
    const rowWidth = inRow * width + (inRow - 1) * gap;
    const x = GRID.x + (GRID.width - rowWidth) / 2 + (index % columns) * (width + gap);
    const y = top + row * (height + gap);
    if (index < shown.length) drawCard(context, order, shown[index], artwork[index], x, y, width, height, fontSize);
    else drawMoreCard(context, items.length - shown.length, x, y, width, height);
  }

  const chipWidth = (WIDTH - 120 - 32) / 3;
  drawChip(context, "RECEPTOR", order.epic_display_name, 60, chipWidth, false);
  drawChip(context, "VALOR", `${ticketVbucks(order).toLocaleString("es-MX")} pavos`, 60 + chipWidth + 16, chipWidth, false);
  drawChip(context, "PAGASTE", ticketTotal(order) || "—", 60 + (chipWidth + 16) * 2, chipWidth, true);

  context.textAlign = "center"; context.fillStyle = "#aeb5d4"; context.font = font(BARLOW, 22, 600);
  context.fillText("Guarda esta imagen como comprobante de tu compra · sigfriedlootbox.com", WIDTH / 2, HEIGHT - 22);
  return canvas;
}
