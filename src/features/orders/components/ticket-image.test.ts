import { describe, expect, it } from "vitest";
import { cardLayout, MAX_CARDS, rarityColors, ticketLine, ticketVbucks } from "./ticket-image";
import type { TicketOrder } from "./delivery-ticket-actions";

const order: TicketOrder = {
  id: "ab12cd34-0000", created_at: "2026-12-15T18:00:00Z", epic_display_name: "Cliente", amount_mxn_cents: 21600, currency: "MXN", status: "delivered",
  order_items: [
    { item_name: "Usada Pekora", item_image_url: null, vbucks_price: 1500, quantity: 1, unit_amount_mxn_cents: 12000 },
    { item_name: "Banano", item_image_url: null, vbucks_price: 1200, quantity: 1, unit_amount_mxn_cents: 9600 },
  ],
};

describe("ticket con diseño ¡Ya es tuyo!", () => {
  it("acomoda las tarjetas según cuántos objetos hay", () => {
    expect(cardLayout(1)).toMatchObject({ columns: 1, rows: 1, width: 640, height: 640 });
    expect(cardLayout(2)).toMatchObject({ columns: 2, rows: 1 });
    expect(cardLayout(3)).toMatchObject({ columns: 3, rows: 1 });
    expect(cardLayout(4)).toMatchObject({ columns: 2, rows: 2 });
    expect(cardLayout(6)).toMatchObject({ columns: 3, rows: 2 });
    expect(cardLayout(8)).toMatchObject({ columns: 4, rows: 2, cells: 8 });
    expect(cardLayout(15)).toMatchObject({ cells: MAX_CARDS });
  });

  it("las tarjetas siempre caben en el espacio de la imagen", () => {
    for (let count = 1; count <= 12; count++) {
      const { columns, rows, gap, width, height } = cardLayout(count);
      expect(columns * width + (columns - 1) * gap).toBeLessThanOrEqual(960);
      expect(rows * height + (rows - 1) * gap).toBeLessThanOrEqual(760);
    }
  });

  it("usa los colores de rareza de Fortnite y el morado de la tienda si no la conoce", () => {
    expect(rarityColors("Legendario")[1]).toBe("#c4581b");
    expect(rarityColors("Épico")[1]).toBe("#6522b5");
    expect(rarityColors("Raro")[1]).toBe("#2140b5");
    expect(rarityColors("Poco común")[1]).toBe("#2f8a22");
    expect(rarityColors("Serie de Ícono")[1]).toBe("#14627a");
    expect(rarityColors("Serie de Gaming Legends")[1]).toBe("#14627a");
    expect(rarityColors(null)).toEqual(rarityColors("algo nuevo"));
  });

  it("suma los pavos y muestra el precio de cada objeto", () => {
    expect(ticketVbucks(order)).toBe(2700);
    expect(ticketLine(order, order.order_items[0])).toBe("$120.00 MXN");
    expect(ticketLine({ ...order, payment_source: "wallet" }, order.order_items[0])).toBe("1,500 pavos");
  });
});
