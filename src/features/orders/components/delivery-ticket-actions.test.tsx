import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeliveryTicketActions, type TicketOrder } from "./delivery-ticket-actions";

const order: TicketOrder = { id: "ab12cd34-0000", created_at: "2026-12-15T18:00:00Z", epic_display_name: "Cliente", amount_mxn_cents: 12000, status: "delivered", order_items: [{ item_name: "Rafael", item_image_url: null, vbucks_price: 1500, quantity: 1, unit_amount_mxn_cents: 12000 }] };
const share = vi.fn(), writeText = vi.fn();

describe("compartir el ticket", () => {
  beforeEach(() => {
    // Lienzo falso que acepta cualquier dibujo: degradados y medidas de texto devuelven algo usable.
    const fake: object = new Proxy({}, { get: (_, key) => key === "measureText" ? () => ({ width: 10 }) : () => fake, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fake as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["png"])));
    share.mockReset().mockResolvedValue(undefined);
    writeText.mockReset().mockResolvedValue(undefined);
    Object.assign(navigator, { share, canShare: () => true });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    for (const name of ["share", "canShare", "clipboard"]) Reflect.deleteProperty(navigator, name);
  });
  const press = () => fireEvent.click(screen.getByRole("button", { name: "Compartir o descargar imagen" }));

  it("manda la imagen con el mensaje de agradecimiento y lo deja copiado", async () => {
    render(<DeliveryTicketActions order={order} />);
    press();
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const sent = share.mock.calls[0][0];
    expect(sent.files[0].name).toBe("ticket-pedido-AB12CD34.png");
    expect(sent.text).toContain("¡Muchas gracias por tu compra!");
    expect(writeText).toHaveBeenCalledWith(sent.text);
    expect(await screen.findByText(/pégalo/)).toBeInTheDocument();
  });

  it("comparte aunque el navegador no permita copiar", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<DeliveryTicketActions order={order} />);
    press();
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/pégalo/)).not.toBeInTheDocument();
  });
});
