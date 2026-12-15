import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OutOfHoursNotice, ServiceHoursBar } from "./service-hours";

const at = (time: string) => vi.setSystemTime(new Date(`2026-12-14T${time}-06:00`));

describe("avisos del horario", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("cambia solo al cerrar, sin recargar la página", () => {
    at("23:59:50");
    render(<><ServiceHoursBar /><OutOfHoursNotice /></>);
    expect(screen.getByText("Estamos en línea.")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(15_000); });
    expect(screen.getByText("Ahora estamos fuera de horario.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("en cuanto el administrador esté en línea");
  });

  it("el servidor solo manda el horario, sin decir si está abierto", () => {
    at("03:00:00");
    const html = renderToString(<><ServiceHoursBar /><OutOfHoursNotice /></>);
    expect(html).toContain("Atención todos los días");
    expect(html).not.toContain("fuera de horario");
    expect(html).not.toContain("Estamos en línea");
  });
});
