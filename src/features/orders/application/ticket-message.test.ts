import { describe, expect, it } from "vitest";
import { ticketMessage } from "./ticket-message";

const order = { id: "ab12cd34-0000", status: "delivered" as const, order_items: [{}] };

describe("mensaje del ticket", () => {
  it("agradece y dice que el pedido ya se entregó", () => {
    expect(ticketMessage(order)).toContain("¡Muchas gracias por tu compra!");
    expect(ticketMessage(order)).toContain("Tu pedido #AB12CD34 ya fue entregado.");
  });

  it("no dice que se entregó si solo está pagado o si se devolvió algo", () => {
    expect(ticketMessage({ ...order, status: "paid" })).toContain("está confirmado y ya lo estamos preparando");
    expect(ticketMessage({ ...order, status: "paid" })).not.toContain("entregado");
    expect(ticketMessage({ ...order, order_items: [{}, { wallet_refunded: true }] })).not.toContain("entregado");
  });
});
