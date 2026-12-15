import type { OrderStatus } from "../domain/order";

type TicketMessageOrder = Readonly<{ id: string; status: OrderStatus; order_items: readonly { wallet_refunded?: boolean }[] }>;

/** Mensaje para el cliente que acompaña la imagen del ticket. */
export function ticketMessage(order: TicketMessageOrder): string {
  const number = `#${order.id.slice(0, 8).toUpperCase()}`;
  return [
    "¡Muchas gracias por tu compra! 😊",
    detail(order, number),
    "Agradecemos mucho tu preferencia. ¡Te esperamos pronto! 💜\nsigfriedlootbox.com",
  ].join("\n\n");
}

function detail(order: TicketMessageOrder, number: string): string {
  // Con algo devuelto no se puede decir que todo llegó: el ticket trae el detalle.
  if (order.order_items.some((item) => item.wallet_refunded)) return `Aquí tienes el ticket de tu pedido ${number} con el detalle.`;
  if (order.status === "delivered") return `Tu pedido ${number} ya fue entregado. ¡Entra a Fortnite y disfrútalo! 🎮\nTe compartimos tu ticket.`;
  return `Tu pago del pedido ${number} está confirmado y ya lo estamos preparando. 🎮\nTe compartimos tu ticket.`;
}
